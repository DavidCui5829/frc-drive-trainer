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

// The first moving ball wakes its two neighbours during replay. The same pile at rest has no active pairs.
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
vm.runInContext(section('const FUEL_E=','const GCELL=')+section('function circleVsBot(','function collideBots('),context);
const path=[0,20].map(t=>({t,x:5,y:4,th:0,vx:0,vy:0,w:0})),row=Array(34).fill(0);row[31]=1;
const snapshot={s:{st:0,rb:[row]},B:new Int16Array([560,400,8,574,400,8,588,400,8,800,600,8]),
  V:new Int16Array(8),H:new Uint8Array(4)};
Object.assign(context,{BALL_R:.075,BALL_M:.215,FUEL_PILE_UP:.1,FUEL_WALL_GIVE:.03,window:{},FMAP:{sdfB:null},
  ONL:{snaps:[snapshot],me:0,rate:1,inT:new Map([[1,0]]),ph:path},SPLIT:{c:[{}]},balls:Array(4),
  bumpAt:x=>{assert.ok(x<8,'distant snapshot fuel has no local terrain query');return 0;},floorWalls:()=>false,wrapPi:x=>x});
const body={hx:.4,hy:.4},rest=context.netFuelRollback(body);
assert.deepEqual([...rest.values()].map(q=>q.x),[5.6,5.74,5.88]);
snapshot.V[0]=12;
context.ONL.snaps=[{...snapshot}];
const pushed=[...context.netFuelRollback(body).values()];
const expected=[5.590699054566471,5.740699054566471,5.890709524642413];
assert.ok(pushed.every((q,i)=>Math.abs(q.x-expected[i])<1e-10&&q.vx>0),'the moving row resolves all three contacts');
console.log('PASS snapshot fuel prediction preserves resting and moving piles and skips distant terrain ERRORS []');
