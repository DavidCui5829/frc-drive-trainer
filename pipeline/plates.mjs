// Flat plates in CAD, rebuilt from their outlines (2026-12-23). A plate is seen by its outline and its openings, and an ordinary simplifier spends its error on exactly those: at the 20 mm of
// the field's ordinary parts the oval openings in the clear panels beside the driver stations had become crooked four-sided holes, and other plates had lost openings and corners. Here the edges
// of a plate's face are followed, straightened to within `tolerance`, and the plate is made again from them: the true shape, in fewer triangles than a simplified mesh of it.
//   plateNormal(positions, index)                          the direction a flat part faces, or null if it is no plate
//   rebuildPlate(positions, index, normal, options)        { positions, index }, or null if it is no plain plate (bent, ribbed, recessed): simplify it as before
// Bolt holes (`boltHole` or narrower) are closed: the bolts in them are too small to be drawn, and the holes cost more triangles than all the outlines.
import fs from 'node:fs';
import vm from 'node:vm';

const box = { console };
box.window = box.self = box.globalThis = box;
vm.runInContext(fs.readFileSync(new URL('../tests/vendor/three.min.js', import.meta.url), 'utf8'), vm.createContext(box));
const { ShapeUtils, Vector2 } = box.THREE;

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FLAT = 0.985, SAME = 1e-5;   // SAME: corners this close are one corner

function corners(positions, index) {
  const count = index ? index.length : positions.length / 3, list = new Array(count);
  for (let i = 0; i < count; i++) { const k = 3 * (index ? index[i] : i); list[i] = [positions[k], positions[k + 1], positions[k + 2]]; }
  return list;
}

function axes(n) {
  let u = cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n);
  const length = Math.hypot(...u);
  u = u.map(value => value / length);
  return [u, cross(n, u)];
}

export function plateNormal(positions, index, { thick = 0.016, span = 0.12 } = {}) {
  const P = corners(positions, index), facing = new Map();
  for (let i = 0; i < P.length; i += 3) {
    let n = cross(minus(P[i + 1], P[i]), minus(P[i + 2], P[i]));
    const area = Math.hypot(...n);
    if (area < 1e-10) continue;
    n = n.map(value => value / area);
    if (n[0] + n[1] * 0.01 + n[2] * 0.0001 < 0) n = n.map(value => -value);
    const key = n.map(value => Math.round(value * 50)).join(), entry = facing.get(key) || { area: 0, n };
    entry.area += area;
    facing.set(key, entry);
  }
  if (!facing.size) return null;
  // the direction of the whole face, not of one small triangle in it: a hundredth of a radian is 6 mm over a leaning plate
  const about = [...facing.values()].sort((a, b) => b.area - a.area)[0].n;
  let n = [0, 0, 0];
  for (let i = 0; i < P.length; i += 3) {
    const m = cross(minus(P[i + 1], P[i]), minus(P[i + 2], P[i])), c = dot(m, about);
    if (Math.abs(c) > FLAT * Math.hypot(...m)) n = n.map((value, k) => value + Math.sign(c) * m[k]);
  }
  n = n.map((value, k, all) => value / Math.hypot(...all));
  const size = [n, ...axes(n)].map(axis => {
    let lo = Infinity, hi = -Infinity;
    for (const p of P) { const d = dot(p, axis); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return hi - lo;
  });
  return size[0] < thick && Math.min(size[1], size[2]) > span ? n : null;
}

const area2 = loop => loop.reduce((sum, p, i) => { const q = loop[(i + 1) % loop.length]; return sum + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0);
const width = loop => Math.max(...[0, 1].map(k => Math.max(...loop.map(p => p[k])) - Math.min(...loop.map(p => p[k]))));

// The loop with every corner left out that lies within `tolerance` of the straight line between its neighbours that stay (Douglas-Peucker, closed).
function straighten(loop, tolerance) {
  let a = 0, b = 0, far = -1;
  loop.forEach((p, i) => { const d = Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]); if (d > far) { far = d; b = i; } });
  far = -1;
  loop.forEach((p, i) => { const d = Math.hypot(p[0] - loop[b][0], p[1] - loop[b][1]); if (d > far) { far = d; a = i; } });
  const n = loop.length, run = (from, to) => {
    const p = loop[from % n], q = loop[to % n], length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9;
    let worst = tolerance, at = -1;
    for (let i = from + 1; i < to; i++) { const r = loop[i % n], d = Math.abs((q[0] - p[0]) * (p[1] - r[1]) - (p[0] - r[0]) * (q[1] - p[1])) / length; if (d > worst) { worst = d; at = i; } }
    return at < 0 ? [p] : [...run(from, at), ...run(at, to)];
  };
  if (b < a) [a, b] = [b, a];
  return [...run(a, b), ...run(b, a + n)];
}

const inside = (p, loop) => {
  let is = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) is = !is;
  }
  return is;
};

export function rebuildPlate(positions, index, n, { tolerance = 0.001, boltHole = 0.026 } = {}) {
  const P = corners(positions, index), [u, v] = axes(n);
  let lo = Infinity, hi = -Infinity;
  for (const p of P) { const d = dot(p, n); lo = Math.min(lo, d); hi = Math.max(hi, d); }
  // how much of it is face, back, wall, and anything else (recesses, bends): only a plain plate is made again
  const face = [];
  let front = 0, back = 0, other = 0;
  for (let i = 0; i < P.length; i += 3) {
    const m = cross(minus(P[i + 1], P[i]), minus(P[i + 2], P[i])), size = Math.hypot(...m);
    if (size < 1e-14) continue;
    const c = dot(m, n) / size, d = [0, 1, 2].map(k => dot(P[i + k], n));
    if (c > FLAT && Math.min(...d) > hi - 0.0012) { front += size / 2; face.push(i); }
    else if (c < -FLAT && Math.max(...d) < lo + 0.0012) back += size / 2;
    else if (Math.abs(c) > 0.2) other += size / 2;
  }
  if (!face.length || Math.abs(front - back) > 0.05 * front || other > 0.04 * front) return null;

  // the edges of its face: those that only one triangle of it has
  const id = new Map(), points = [], name = p => {
    const key = p.map(value => Math.round(value / SAME)).join();
    if (!id.has(key)) { id.set(key, points.length); points.push([dot(p, u), dot(p, v)]); }
    return id.get(key);
  };
  const edges = new Set();
  for (const i of face) { const t = [0, 1, 2].map(k => name(P[i + k])); for (let k = 0; k < 3; k++) if (t[k] !== t[(k + 1) % 3]) edges.add(t[k] + '>' + t[(k + 1) % 3]); }
  const next = new Map();
  for (const edge of edges) {
    const [a, b] = edge.split('>').map(Number);
    if (edges.has(b + '>' + a)) continue;
    if (!next.has(a)) next.set(a, []);
    next.get(a).push(b);
  }
  // round each opening. Where two of them touch, on along the same piece of plate: the way out that is first, clockwise, from the way in
  const loops = [], angle = (a, b) => Math.atan2(points[b][1] - points[a][1], points[b][0] - points[a][0]);
  for (const [start, ways] of next) while (ways.length) {
    const loop = [];
    let from = -1, i = start;
    do {
      const out = next.get(i);
      if (!out || !out.length) return null;
      const turn = b => (((angle(i, from) - angle(i, b)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
      const b = from < 0 || out.length === 1 ? out[0] : out.reduce((p, q) => turn(q) < turn(p) ? q : p);
      out.splice(out.indexOf(b), 1);
      loop.push(points[i]);
      from = i;
      i = b;
    } while (i !== start);
    if (loop.length > 2) loops.push(loop);
  }
  let filled = 0;
  const keep = loops.filter(loop => { const a = area2(loop); if (a < 0 && width(loop) <= boltHole) { filled -= a; return false; } return Math.abs(a) > 1e-6; });
  const simple = keep.map(loop => straighten(loop, tolerance)).filter(loop => loop.length > 2);
  const outers = simple.filter(loop => area2(loop) > 0), holes = simple.filter(loop => area2(loop) < 0);
  const made = outers.reduce((sum, loop) => sum + area2(loop), 0) + holes.reduce((sum, loop) => sum + area2(loop), 0);
  // One outline only: a face the CAD has cut into pieces (the bumps' skins) would get a gap and a wall along every seam.
  if (outers.length !== 1 || Math.abs(made - front - filled) > 0.015 * front) return null;

  const outPositions = [], outIndex = [];
  const add = ([x, y], depth) => { for (let k = 0; k < 3; k++) outPositions.push(u[k] * x + v[k] * y + n[k] * depth); return outPositions.length / 3 - 1; };
  for (const outer of outers) {
    const mine = holes.filter(hole => inside(hole[0], outer)), rings = [outer, ...mine], flat = rings.flat();
    const F = flat.map(p => add(p, hi)), B = flat.map(p => add(p, lo));
    for (const t of ShapeUtils.triangulateShape(outer.map(p => new Vector2(...p)), mine.map(hole => hole.map(p => new Vector2(...p))))) {
      const [a, b, c] = area2(t.map(i => flat[i])) > 0 ? t : [t[0], t[2], t[1]];
      outIndex.push(F[a], F[b], F[c], B[a], B[c], B[b]);
    }
    let from = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) { const p = from + i, q = from + (i + 1) % ring.length; outIndex.push(F[p], B[p], F[q], F[q], B[p], B[q]); }
      from += ring.length;
    }
  }
  return { positions: new Float32Array(outPositions), index: new Uint32Array(outIndex) };
}
