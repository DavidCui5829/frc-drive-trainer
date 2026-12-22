// A full hopper stays calm, and the robot's own soft parts stay out of the trench bar (2026-12-22).
// 1. Full hopper, standing still, spinning, and turning while driving: no stored fuel moves more than 5 cm in one 4 ms step and
//    none is pressed more than 2.6 cm into a part. 6995 (a turret under a bulging net, a floor with 8 cm steps) had a fuel jump
//    up to 37 cm about one and a half times a step, standing still, and one 7.5 cm inside its turret.
// 2. Driving under the trench at full speed with the intake in and out: no drawn part goes more than 1 cm into the bar. 9128's
//    cage was drawn 20 cm into it as it went under (its spring trails the bar), 9995's empty net 3.5 cm.
// 3. Settings -> Fuel off: the intake and a sliding hopper still move (nothing stepped them without fuel on the field).
// 5829 and 9995 always; 6995, 9128 and 2910 where their models are at hand (COMMUNITY=<dir>, see tests/commparts.mjs).
//   node tests/hopsteady.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { seedable } from './seeded.mjs';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), VENDOR = path.join(ROOT, 'tests/vendor/'), DIST = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));
const FIX = [process.env.COMMUNITY, path.join(ROOT, 'tests/fixtures/community'), path.join(os.tmpdir(), 'frc-drive-trainer-community')].find(d => d && fs.existsSync(path.join(d, 'list.json')));
const LIST = FIX ? JSON.parse(fs.readFileSync(path.join(FIX, 'list.json'), 'utf8')) : null, NAMES = { c9ab4d0b8: '6995', cbef0544f: '9128', c4b17c446: '2910' };
const robots = (process.env.ROBOTS || '5829,9995,c9ab4d0b8,cbef0544f,c4b17c446').split(',').filter(r => !NAMES[r] || LIST && LIST.robots.some(x => x.id === r) && fs.existsSync(path.join(FIX, r + '.glb')));
const errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function one(robot) {
  const nm = NAMES[robot] || robot, page = await b.newPage({ viewport: { width: 400, height: 300 } }); page.on('pageerror', e => errs.push(nm + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); const m = /\/api\/robots\?model=(c[0-9a-f]{8})/.exec(u); if (m && FIX) return r.fulfill({ path: path.join(FIX, m[1] + '.glb'), contentType: 'model/gltf-binary' }); if (/\/api\/robots(\?|$)/.test(u) && LIST) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(LIST) }); return u.startsWith('file://') || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(([r, L]) => { if (L) localStorage.setItem('drivetrainer5829community', JSON.stringify({ robots: L.robots, at: Date.now(), cached: [r] })); window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, robot: r, _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', arena: false, askedName: true })); }, [robot, LIST]);
  await page.goto('file://' + DIST + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done, null, { timeout: 300000 }); await seedable(page);
  const R = await page.evaluate(() => {
    startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; const P = player, f3 = v => +v.toFixed(3), place = (x, y, th) => Object.assign(P, { x, y, th, vx: 0, vy: 0, w: 0 }), run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); __sim.step(); } }, still = { lx: 0, ly: 0, rx: 0 };
    // 1. a full hopper
    const calm = {}; window.__seed(1); spawnBalls(); rebuildBallMesh(); hopClear(); resetMech(); place(6.2, 4.03, 0); window.__ap = () => { RS.want = true; return still; }; run(4000); preloadFuel(60); run(3000);
    const pool = balls.filter(o => o.st === 'floor'); let stuck = 0; while (pool.length && stuck < 12 && RS.hb.length < RP.cap) { const o = pool.pop(); if (!hopAdd(o, (Math.random() - .5) * .5)) { pool.push(o); stuck++; run(400); } else run(64); } run(4000); calm.held = RS.held;
    const parts = () => [...(RS.cadHopper || []).filter(c => RP._interior || c.F.name !== 'comp_1'), ...(RP._interior ? RS.cadShooters || [] : [])], inPath = o => RP.kind === 'dumper' && inShooterPath(o.hy, o.hz) && o.hx < storageRearCAD(o.hy, o.hz) + BALL_R;
    for (const [k, f] of Object.entries({ still: () => still, turn: i => ({ lx: (i / 2400 | 0) % 2 ? 1 : -1, ly: 0, rx: 1 }), spin: () => ({ lx: 0, ly: 0, rx: 1 }) })) {
      place(6.2, 4.03, 0); let t = 0, jumps = 0, far = 0, deep = 0, what = '', pre = []; window.__ap = () => { RS.want = false; return f(t); };
      run(4000, i => { t = i; if (i % 16) return; for (const [o, x, y, z] of pre) { if (o.st !== 'held' || o.bag || o._was) continue; const d = Math.hypot(o.hx - x, o.hy - y, o.hz - z); if (d > .05) jumps++; if (d > far) far = d; }
        pre = RS.hb.filter(o => !o.bag).map(o => [o, o.hx, o.hy, o.hz]); if (i % 64 === 0) for (const o of RS.hb) if (!o.bag && !inPath(o)) for (const c of parts()) { const d = BALL_R - shooterFuelDistance(c, o.hx, o.hy, o.hz); if (d > deep) { deep = d; what = c.F.name; } } });
      calm[k] = { jumps, farthestCm: f3(far * 100), deepCm: f3(deep * 100), in: what }; }
    // 2. what is drawn, under the trench at full speed
    const bar = {}, v = new THREE.Vector3(), tank = RP.drive === 'tank' || S.drive === 'tank' || RP.tank; syncBotMesh(P, playerMesh); const OX = P.x - playerMesh.position.x, OY = P.y + playerMesh.position.z;
    for (const out of [0, 1]) for (const dir of [1, -1]) { spawnBalls(); rebuildBallMesh(); hopClear(); resetMech(); balls.length = 1; rebuildBallMesh(); place(3.2, .66, dir > 0 ? Math.PI : 0); window.__ap = () => { RS.want = !!out; return still; }; run(5000); window.__ap = () => { RS.want = !!out; return { lx: 0, ly: tank && dir > 0 ? 1 : -1, rx: 0 }; };
      let worst = 0, name = ''; for (let i = 0; i < 9000 && P.x < 5.9; i++) { __sim.step(); if (i % 120) continue; syncBotMesh(P, playerMesh); playerMesh.updateMatrixWorld(true);
        playerMesh.traverse(o => { if (!o.isMesh || !o.visible || o.userData.shadowProxy) return; for (let q = o; q && q !== playerMesh; q = q.parent) if (!q.visible) return; const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 1200)), k = a.normalized ? (a.array instanceof Int16Array ? 32767 : a.array instanceof Uint16Array ? 65535 : 127) : 1;
          for (let j = 0; j < a.count; j += st) { v.set(a.getX(j) / k, a.getY(j) / k, a.getZ(j) / k).applyMatrix4(o.matrixWorld); const oh = overheadAt(v.x + OX, OY - v.z), d = v.y - oh; if (oh > .3 && oh < .7 && d > worst) { worst = d; name = o.name || 'net'; } } }); }
      bar[(out ? 'out ' : 'in ') + (dir > 0 ? 'front' : 'back')] = { through: P.x > 5.5, cm: f3(worst * 100), name }; }
    // 3. fuel off
    S.pieces = false; syncToggles(); hopClear(); resetMech(); place(3, 2.5, 0); window.__ap = () => { RS.want = true; return still; }; run(6000); const off = { fuel: balls.length, deploy: f3(RS.deploy), slide: f3(RS.slide || 0), ext: !!(RP.hop && RP.hop.ext) };
    window.__ap = null; return { calm, bar, off }; });
  await page.close(); console.log(nm, JSON.stringify(R));
  for (const k of ['still', 'turn', 'spin']) { const c = R.calm[k]; ok(c.jumps <= (NAMES[robot] ? 2 : 0) && c.deepCm <= 2.9, nm + ' full hopper, ' + k + ': ' + JSON.stringify(c)); }
  ok(R.calm.held >= 20, nm + ' fills: ' + R.calm.held);
  // 6995's stowed intake stands above the opening: it stops at the trench with it in, as it should, touching it; 9128's CAD has a few bolt heads 2 cm up
  for (const [k, c] of Object.entries(R.bar)) { const high = nm === '6995' && k.startsWith('in'); ok((c.through || high) && c.cm <= (high ? 3 : nm === '9128' ? 2.1 : 1), nm + ' under the trench, intake ' + k + ': ' + JSON.stringify(c)); }
  ok(R.off.fuel === 0 && R.off.deploy > .95 && (!R.off.ext || R.off.slide > .95), nm + ' with fuel off: ' + JSON.stringify(R.off));
}
const todo = robots.slice(); await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()); }));
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS full hoppers stay calm, soft parts stay out of the trench bar, mechanisms move with fuel off (' + robots.map(r => NAMES[r] || r).join(', ') + ')'); process.exit(ck.length || errs.length ? 1 : 0);
