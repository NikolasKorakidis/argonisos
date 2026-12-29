// Makes a fresh copy of the project ready to work on: npm run setup (as often as you like; it only adds what is missing).
// The public repo holds the code alone. This fetches the rest: the packages, the browser the tests drive, the licensed
// models, sounds and films from the team's private repo (what backup.mjs puts there, by the same .assets-git), and, where
// the private folder has been carried over by hand, Claude's notes. docs/handover.md says what can't be fetched.
//   npm run setup               everything
//   npm run setup -- --packs    only the pack files (after somebody else has backed up new ones)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, '.assets-git'), WIN = process.platform === 'win32';
const REMOTE = process.env.ASSETS_REMOTE || 'https://github.com/NikolasKorakidis/argonisos-assets.git';
const say = (s) => console.log('\n' + s), left = [];
const has = (cmd, ...a) => { try { execFileSync(cmd, a, { stdio: 'ignore', shell: WIN }); return true; } catch { return false; } };
const run = (cmd, ...a) => execFileSync(cmd, a, { cwd: ROOT, stdio: 'inherit', shell: WIN });   // (npm and npx are .cmd files on Windows, which only a shell runs)
const git = (...a) => execFileSync('git', ['--git-dir', DIR, '--work-tree', ROOT, '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...a], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 << 20 }).trim();

if (Number(process.versions.node.split('.')[0]) < 22) { console.error(`Node 22 or newer is needed (this is ${process.version}): https://nodejs.org`); process.exit(1); }

if (!process.argv.includes('--packs')) {
  say('Packages'); if (fs.existsSync(path.join(ROOT, 'node_modules/playwright'))) console.log('there already'); else run('npm', 'ci');
  say('The browser for the tests'); run('npx', 'playwright', 'install', 'chromium');
}

say('Models, sounds and films (the private repo, some 210 MB)');
if (!has('gh', 'auth', 'status')) left.push('Sign in to GitHub with the account that can read the private assets repo (gh auth login), then run npm run setup again. Until then the game runs with its carved stand-ins, and has no animals or bosses.');
else {
  const fresh = !fs.existsSync(DIR), packed = fs.existsSync(path.join(ROOT, 'assets/models/pack/hero.glb'));
  if (fresh) { execFileSync('git', ['init', '-q', '--bare', '-b', 'main', DIR]); git('config', 'core.bare', 'false'); git('config', 'core.autocrlf', 'false'); git('remote', 'add', 'origin', REMOTE); }
  let got = true; try { git('fetch', '-q', 'origin', 'main'); } catch { got = false; if (fresh) fs.rmSync(DIR, { recursive: true, force: true }); left.push('The private assets repo could not be read: is this the right GitHub account (gh auth status)?'); }
  if (got && fresh && packed) { git('reset', '-q', 'origin/main'); console.log('pack files were here already: kept as they are'); }   // (its history joined to them; what differs shows in the next backup)
  else if (got && fresh) { git('reset', '-q', '--hard', 'origin/main'); git('branch', '-q', '--set-upstream-to=origin/main'); console.log('fetched:', git('log', '--oneline', '-1')); }
  // (an update never overwrites work that isn't backed up yet: git refuses, and says which files)
  else if (got) try { git('merge', '-q', '--ff-only', 'origin/main'); console.log('up to date:', git('log', '--oneline', '-1')); } catch { left.push('The pack files here and in the private repo have both changed. Nothing was touched: look at them before running tools/assets/backup.mjs.'); }
}

// Claude Code keeps what it has learned about a project outside the project, on one computer. The private folder carries a
// copy; it goes in only where there is none yet. (The folder's name is the project's path with everything but letters and
// digits as dashes.)
say("Claude's notes");
const notes = path.join(ROOT, 'concept/handover/notes'), home = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects', ROOT.replace(/[^a-zA-Z0-9]/g, '-'), 'memory');
if (!fs.existsSync(notes)) left.push('The private folder, concept/, is not here. It is never on GitHub: copy it by hand from the computer that has it into the project, then run npm run setup again.');
else if (fs.existsSync(path.join(home, 'MEMORY.md'))) console.log('there already');
else { fs.mkdirSync(home, { recursive: true }); fs.cpSync(notes, home, { recursive: true }); console.log('put in', home); }

if (left.length) say('Still to do:\n' + left.map((s) => '  - ' + s).join('\n')); else say('Ready. npm run dev, then http://localhost:8000');
