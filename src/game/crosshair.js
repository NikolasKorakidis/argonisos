// What the crosshair is on (the tester, 22 Dec: E goes by what you aim at, "100%", and not by what else is near). One ray a
// frame, from the camera through the middle of the picture; each kind of thing E can be used on (game.js target) asks how far
// along it the ray meets that thing, and the nearest met is the one: not in front of the hero, nor through a wall. The shapes
// are the things' own, only never thinner than MIN, or a feather in the grass could not be aimed at at all.
import * as THREE from 'three';

const MIN = 0.24, o = new THREE.Vector3(), d = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3(), box = new THREE.Box3();
let from = 0;
export const crosshair = {
  // the frame's ray: camera and where the hero stands (nothing between the two counts)
  set(camera, at) { camera.getWorldPosition(o); camera.getWorldDirection(d); ray.set(o, d); from = Math.max(0.1, (at.x - o.x) * d.x + (at.y + 1 - o.y) * d.y + (at.z - o.z) * d.z - 0.7); return this; },
  origin: o, dir: d,
  // how far along the ray it passes within r of the upright line from (x, y, z) h metres up; null if it doesn't
  post(x, y, z, r, h = 0) {
    r = Math.max(MIN, r); const wx = o.x - x, wy = o.y - y, wz = o.z - z, b = d.y, dw = d.x * wx + d.y * wy + d.z * wz, den = 1 - b * b;
    let s = den > 1e-4 ? (wy - b * dw) / den : 0; s = Math.min(h, Math.max(0, s)); const t = Math.max(from, b * s - dw);   // (the place on the line nearest the ray, then the place on the ray nearest that)
    const qx = o.x + d.x * t - x, qz = o.z + d.z * t - z, qy = o.y + d.y * t - y, s2 = Math.min(h, Math.max(0, qy));
    return qx * qx + qz * qz + (qy - s2) ** 2 <= r * r ? t : null;
  },
  // and where it goes into a box of the world's, g metres larger all round
  box(b, g = 0.05) { box.copy(b).expandByScalar(g); if (box.containsPoint(o)) return null; const p = ray.intersectBox(box, hit); if (!p) return null; const t = p.distanceTo(o); return t >= from - 0.5 ? t : null; },
};
