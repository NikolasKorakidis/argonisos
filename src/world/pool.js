// A small pool of world workers shared by terrain, vegetation, grass and the map: post a job, get a promise back.
// Jobs wait in one shared queue and go to a worker only when it is free, most urgent first (then oldest first), so a
// small urgent job (the grass under your feet, a near terrain patch) never waits behind a long line of distant
// vegetation blocks already handed to a worker. The order only changes when a job runs, never what it returns.
// A job that fails in the worker (it threw, or the worker itself died) is tried again, up to RETRIES times, and then its
// promise is rejected: before, a job that threw never answered, its worker stayed busy with it for good, and whatever
// waited on it (the terrain's patches in flight, the grass's next texture, the loading screen) waited for ever. A worker
// that dies is made again (at most REVIVE times in all, so one that can't even load doesn't spin).
// A job may say how to tell it is no longer wanted (post's stale: a function); one that is when its turn comes is
// dropped unsent, its promise rejected with an error marked stale. After a teleport or a respawn the far blocks asked for
// round the old place no longer hold up the new place's.
export const PRIORITY = { background: 0, normal: 1, near: 2, urgent: 3 };
const RETRIES = 2, REVIVE = 8;
const failure = (why, stale = false) => Object.assign(new Error(why), { stale });
export class WorkerPool {
  constructor(n) {
    this.queue = []; this.seq = 0; this.revived = 0; this.failed = 0; this.dropped = 0;   // (failed, dropped: counted for the tests and the performance overlay)
    this.workers = Array.from({ length: n }, () => this.spawn());
  }
  spawn() {
    const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
    // (a worker has one job at a time, so its reply is that job's: ids can repeat, as when a terrain patch is asked for again)
    w.onmessage = (e) => { const job = w.job; w.job = null; if (e.data?.error !== undefined) this.fail(job, e.data.error); else job?.resolve(e.data); this.pump(); };
    w.onmessageerror = () => { const job = w.job; w.job = null; this.fail(job, 'the reply could not be read'); this.pump(); };
    // (an error that escaped the worker's own try, or one loading it: the worker is put down and made again)
    w.onerror = (e) => { e.preventDefault?.(); this.revive(w, e.message || 'the worker failed'); };
    w.job = null; return w;
  }
  revive(w, why) {
    const i = this.workers.indexOf(w); if (i < 0) return;
    const job = w.job; w.job = null; w.onmessage = w.onerror = w.onmessageerror = null; w.terminate();
    if (this.revived < REVIVE) { this.revived++; this.workers[i] = this.spawn(); } else this.workers.splice(i, 1);
    console.warn(`Argonisos: a world worker failed (${why})${this.workers.length ? '' : ': none left'}`);
    this.fail(job, why);
    if (!this.workers.length) for (const j of this.queue.splice(0)) j.reject(failure('no world workers left'));
    this.pump();
  }
  // a failed job goes back in the queue at its own priority, ahead of the rest of its kind, until it has used its tries
  fail(job, why) {
    if (!job) return; this.failed++;
    if (job.tries++ < RETRIES && this.workers.length) { console.warn(`Argonisos: a world job failed (${job.msg.type}), trying again: ${why}`); this.enqueue(job, true); return; }
    console.warn(`Argonisos: a world job failed for good (${job.msg.type}): ${why}`); job.reject(failure(String(why)));
  }
  enqueue(job, first = false) {
    let i = this.queue.length; while (i > 0 && (first ? this.queue[i - 1].priority <= job.priority : this.queue[i - 1].priority < job.priority)) i--;
    this.queue.splice(i, 0, job);   // (behind every job at least as urgent; a retried one ahead of those as urgent as it)
  }
  post(msg, priority = PRIORITY.normal, stale = null) {
    const id = msg.id ?? 'j' + this.seq++;
    return new Promise((resolve, reject) => {
      this.enqueue({ id, msg: { ...msg, id }, resolve, reject, priority, stale, tries: 0, order: this.seq++ }); this.pump();
    });
  }
  pump() {
    for (const w of this.workers) {
      if (w.job) continue;
      let job = this.queue.shift();
      while (job?.stale?.()) { this.dropped++; job.reject(failure('no longer wanted', true)); job = this.queue.shift(); }
      if (!job) return;
      w.job = job; w.postMessage(job.msg);
    }
  }
  get busy() { return this.workers.filter((w) => w.job).length + this.queue.length; }
  // how many jobs at least this urgent are waiting or running (the title's start waits for the near ones: main.js)
  busyAt(priority) { return this.workers.filter((w) => w.job && w.job.priority >= priority).length + this.queue.filter((j) => j.priority >= priority && !j.stale?.()).length; }
}
