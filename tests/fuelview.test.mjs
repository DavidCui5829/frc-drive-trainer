// Snapshot rounding must not make resting fuel shimmer. Moving fuel, releases and replay seeks retain their poses.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const source = await fs.readFile(new URL('../src/sim_src.html', import.meta.url), 'utf8');
const start = source.indexOf('function netFuelPose('), end = source.indexOf('function netDraw(', start);
const context = vm.createContext({ Math, Number, clamp: (x, a, b) => Math.max(a, Math.min(b, x)) });
vm.runInContext(source.slice(start, end), context);
const pose = context.netFuelPose, o = {}, raw = [], shown = [];
for (let frame = 0; frame < 360; frame++) {
  const t = frame / 120, x = 1 + (Math.floor(t * 30) % 2 ? 0.005 : -0.005);
  pose(o, x, 2, 0.08, 0, 0.3, 1 / 120, t);
  if (frame > 120) { raw.push(x); shown.push(o.x); }
}
const span = xs => Math.max(...xs) - Math.min(...xs);
assert.ok(span(shown) < span(raw) * 0.35, 'rounding jitter must fall by at least 65%');
for (let frame = 0; frame < 240; frame++) {
  const t = 3 + frame / 120, x = 1 + (t - 3) * 0.2;
  pose(o, Math.round(x * 100) / 100, 2, 0.08, 0, 0.3, 1 / 120, t);
  assert.ok(Math.abs(o.x - x) < 0.02, 'slow fuel must keep moving without accumulating lag');
}
for (const owner of [0,2]) { const p={};for(let frame=0;frame<240;frame++){const t=10+frame/120,x=.4*frame/120;pose(p,x,0,.08,owner,.4,1/120,t);assert.ok(Math.abs((owner?p.hx:p.x)-x)<=.01000001,'slow pushed or held fuel cannot lag more than a centimetre');}}
pose(o, 0.1, 0.2, 0.4, 2, 0, 1 / 120, 5);
assert.equal(o.hx, 0.1, 'a catch resets to the robot coordinate frame');
pose(o, 1.5, 2.5, 1, 0, 8, 1 / 120, 5.01);
assert.equal(o.x, 1.5, 'a shot leaves immediately');
pose(o, 1.52, 2.5, 1, 0, 8, 1 / 120, 5.02);
assert.equal(o.x, 1.52, 'fast flight has no added filtering delay');
pose(o, 1.6, 2.5, 0.08, 0, 0, 1 / 120, 2);
assert.equal(o.x, 1.6, 'seeking backward in a replay resets the filter');
console.log(JSON.stringify({ rawJitterMm: span(raw) * 1000, shownJitterMm: span(shown) * 1000 }));
console.log('PASS fuel snapshot jitter, slow rolling, catches, shots and replay seeks ERRORS []');
