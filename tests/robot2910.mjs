// Robot editor with 2910's two exports (assets/, Onshape; an 'Origin Cube' modelling aid in every sub-assembly, 5 cm
// below the wheels; a closed hopper; chassis-aimed). Both files picked at once:
// - the origin cubes are not robot: it stands on its wheels, 0.556 m tall (under the 0.565 m trench)
// - moving parts paired by their place in the assembly (the moved file has 6 more meshes): the hopper slide and the intake
// - its modules where its wheels are (±0.276 / ±0.283 m; with the cubes it measured 0.025 m: the wheels had almost no
//   leverage to turn it, so it turned as if it had an enormous rotational inertia)
// - roof coverage uses actual triangles; choose Closed to test the enclosed-hopper configuration
// - saved and driven: no net, the hopper under its own top, it drives under a trench, it spins like the built-in robots
// Skipped when the files are not in assets/.                                  node tests/robot2910.mjs <dist>
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const FA = path.join(HERE, '..', 'assets', '2910 stowed (1).glb'), FB = path.join(HERE, '..', 'assets', '2910 moved (1).glb');
if (!fs.existsSync(FA) || !fs.existsSync(FB)) { console.log('skipped: 2910 files not in assets/'); console.log('ERRORS []'); process.exit(0); }
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6144'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; window.__noDraw = 1; nav('robots'); $('rImport').click(); });
await page.setInputFiles('#riFileIn', [FA, FB]);
// progress every 30 s (where it is, what the editor says)
const tick = setInterval(async () => { try { console.log('PROGRESS', JSON.stringify(await page.evaluate(() => ({ step: RI_EDITOR.step, busy: RI_EDITOR.busy, pose: !!RI_EDITOR.pose, mechs: RI_EDITOR.mechs.length, yaw: RI_EDITOR.orient && RI_EDITOR.orient.yaw, status: (document.getElementById('riStatus') || {}).textContent }))).slice(0, 400)); } catch (e) {} }, 30000);
await page.waitForFunction(() => RI_EDITOR.pose && !RI_EDITOR.busy && RI_EDITOR.mechs.some(m => m.pose), null, { timeout: 900000 });
await page.waitForTimeout(2000); await page.waitForFunction(() => !RI_EDITOR.busy, null, { timeout: 600000 });
const R = {};
R.import = await page.evaluate(() => { const E = RI_EDITOR, M = E.M, f = v => +(+v).toFixed(3);
  return { height: f(M.heightCAD), modX: f(M.modX), modY: f(M.modY), notes: M.notes, mechs: E.mechs.filter(m => m.pose).map(m => ({ type: m.type, travel: m.travel })), cover: f(E.topCover), yaw: E.orient.yaw }; });
R.vals = await page.evaluate(() => { __ri.go(2); const b = document.querySelector('#riKind [data-kind="dumper"]'); if (b) b.click(); __ri.go(3); RI_EDITOR.vals = null; __ri.go(3);document.querySelector('[data-top="closed"]').click(); const v = RI_EDITOR.vals; Object.assign(v, { team: '2910', name: '2910 test',cap:55 }); return { closed: v.closed }; });
R.preview=await page.evaluate(()=>{window.__noDraw=false;__ri.view3d();const calls=PV.r.info.render.calls,geometries=PV.r.info.memory.geometries;RI_EDITOR.view.yaw+=.01;__ri.view3d();window.__noDraw=true;return {calls,parts:RI_EDITOR.meshes.length,geometries,after:PV.r.info.memory.geometries};});
assert.ok(R.preview.calls<500,'CAD primitives must share preview draw calls');assert.equal(R.preview.geometries,R.preview.after,'orbiting must reuse GPU geometry');
R.build=await page.evaluate(async()=>{let frames=0,maxGap=0,last=performance.now();const tick=setInterval(()=>{const now=performance.now();maxGap=Math.max(maxGap,now-last);last=now;frames++;},20),start=performance.now();
  const ok=await __ri.saveDraft(),ms=performance.now()-start;await new Promise(ok=>setTimeout(ok,40));clearInterval(tick);if(ok)__ri.go(4);
  return {ok,ms,frames,maxGap,tris:RI_EDITOR.draft?.tris,size:RI_EDITOR.draft?.size,status:$('riStatus').textContent};});
assert.ok(R.build.ok,R.build.status);assert.ok(R.build.tris<=350000&&R.build.size<=7000000,'2910 fits the existing geometry and upload limits');assert.ok(R.build.frames>20&&R.build.maxGap<3000,'building must keep the UI event loop available: '+JSON.stringify(R.build));
await page.evaluate(() => $('riTest').click()); await page.waitForFunction(() => RI_EDITOR.testing && RP.key === RI_EDITOR.draft.key, null, { timeout: 120000 });
R.drive = await page.evaluate(() => { const P = player, f = v => +(+v).toFixed(3), run = (s, inp, fn) => { window.__ap = () => inp; for (let i = 0; i < 4000 * s; i++) { __sim.step(); if (fn) fn(); } };
  const o = { noNet: !!RP.noNet, netTop: f(netTop()), body: f(bodyHeight()), hopTop: f(RP.hop.top), modX: f(RP.modX), modY: f(RP.modY) };
  // under the blue trench lane (y 0.64): drive from x 2 to x 7 along it
  P.x = 2.0; P.y = 0.64; P.th = 0; P.vx = P.vy = P.w = 0; resetMech(); run(1, { lx: 0, ly: 0, rx: 0 }); run(3.5, { lx: 0, ly: -0.6, rx: 0 }); o.trenchX = f(P.x);
  // spin: full turn stick for 1 s from rest in the open; how far it turned
  P.x = 8; P.y = 4; P.th = 0; P.vx = P.vy = P.w = 0; run(0.5, { lx: 0, ly: 0, rx: 0 }); const th0 = P.th; run(1, { lx: 0, ly: 0, rx: 1 }); o.spin1s = f(Math.abs(P.th - th0));
  return o; });
R.capacity=await page.evaluate(()=>{hopClear();balls=[];RS.deploy=1;RS.slide=0;RS.rollersOn=false;RS.feeding=false;RS.nearBar=false;
  for(let i=0;i<800&&RS.held<55;i++){const o={st:'floor',q:new THREE.Quaternion()};if(hopAdd(o,(i%7-3)*.08))balls.push(o);for(let k=0;k<25;k++)stepHopper(.002);}
  // the floor is the hopper's own (hopFloor: its CAD floor along its length); in the shooter's ball path foam fuel squeezes 1 cm
  // into the feeder rollers' gap (hopperCADContact), so fuel resting there sits up to ~1.5 cm lower
  return {held:RS.held,inside:RS.hb.every(o=>o.hz<=RP.hop.top-BALL_R+.005&&o.hz>=hopFloor(o.hx)+BALL_R-(inShooterPath(o.hy,o.hz)?.02:.005)),low:RS.hb.filter(o=>o.hz<hopFloor(o.hx)+BALL_R-.005).map(o=>[+o.hx.toFixed(3),+o.hy.toFixed(3),+o.hz.toFixed(3),inShooterPath(o.hy,o.hz)]),bounds:RP.hop};});
assert.equal(R.capacity.held,55,'the measured closed 2910 hopper must hold its configured 55 fuel');assert.ok(R.capacity.inside,'fuel must fit inside the measured CAD floor and roof: '+JSON.stringify(R.capacity.low));
clearInterval(tick);console.log(JSON.stringify(R));
const I = R.import, D = R.drive, T = t => I.mechs.filter(m => m.type === t);
// Automatic front detection turns the intake toward +X (yaw 1), swapping the wheel axes from the raw export.
const ok = Math.abs(I.height - 0.556) < 0.004 && I.yaw===1 && Math.abs(I.modX - 0.283) < 0.003 && Math.abs(I.modY - 0.276) < 0.003 && I.mechs.length === 2 && T('slap').length === 1 && T('hopper').length === 1 && Math.abs(T('hopper')[0].travel - 0.298) < 0.003 &&
  R.vals.closed === true && D.noNet && D.netTop === 0 && D.body < 0.5652 && D.hopTop <= D.body && D.trenchX > 6 && Math.abs(D.modX - 0.283) < 0.003 && D.spin1s > 4 && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
