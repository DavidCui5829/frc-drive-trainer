// Fuel hits a robot's parts where they are drawn (2026-12-22). The contact shapes are posed again only when a value in one list changes; the list
// lacked the Blocker's wall (drawn up to 57 cm above the one fuel hit), and after a reset the hood of a dumper kept its old place (4-5 cm off).
// Here every part is posed afresh after each mechanism tick, through intake, shooting, retract and reset, and must be where its contact shape is.
// Also: a wall raised under the trench stops at its roof, one raised beside it keeps the robot out, and it is in the row a replay or spectator gets.
//   node tests/partpose.mjs <dist> [robots, comma separated]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), list = (process.argv[3] || 'blocker,kitbot,5829,tall,9995,twinturret').split(',');
const one = async robot => { const page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(robot => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', autoMode: 'off', askedName: true, quality: 'low', robot })); }, robot);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
  const r = await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; let ap = { lx: 0, ly: 0, rx: 0 }, f = {}; window.__ap = () => { RS.want = !!f.want; RS.shoot = !!f.shoot; RS.retract = !!f.retract; RS.eject = false; return ap; };
    const worst = {}, m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Vector3(); let ticks = 0, most = 0;
    const check = when => { if (!RS.cadContacts) return; ticks++; most = Math.max(most, RS.block || 0); animateMechanisms(playerMesh); for (const c of RS.cadContacts) { if (!c.node) continue; RobotCoordinates.localMatrix(playerMesh, c.node, m); m.multiply(c.rest.clone().invert()); const B = c.F.bounds; let d = 0;
      for (let k = 0; k < 8; k++) { v.set(B[k & 1 ? 3 : 0], B[k & 2 ? 4 : 1], B[k & 4 ? 5 : 2]); q.copy(v).applyMatrix4(c.pose); v.applyMatrix4(m); d = Math.max(d, v.distanceTo(q)); } if (d > (worst[c.F.name]?.cm || 0.05) / 100) worst[c.F.name] = { cm: +(d * 100).toFixed(2), when }; } };
    const run = (s, n) => { for (let i = 0; i < s * 4000; i++) { __sim.step(); if (n && i % 160 === 159) check(n); } };
    run(0.3, 'start'); f = { want: 1 }; ap = { lx: 0, ly: -0.5, rx: 0.2 }; run(1.6, 'intake'); f = { want: 1, shoot: 1 }; run(1.6, 'shooting'); f = { retract: 1 }; run(1.2, 'retract'); f = {}; run(0.9, 'let go'); f = { shoot: 1 }; run(0.8, 'shooting again'); resetAll(); f = {}; run(0.6, 'after a reset');
    const out = { parts: RS.cadContacts?.length, ticks, worst, most }; if (!(RP.mechs && RP.mechs.some(m => m.drive === 'block'))) return out;
    /* the wall and the trench: the bar's x along the blue lane, then raise under it, and drive at it raised */
    piecesOn = false; spawnBalls(); let bar = null; for (let x = 3.9; x < 5.4 && bar === null; x += 0.005) if (fieldTop(x, 0.66) > 0 && fieldLow(x, 0.66) >= 0.45 && fieldLow(x, 0.66) <= 0.7) bar = x;
    const put = (x, y) => { Object.assign(player, { x, y, th: 0, vx: 0, vy: 0, w: 0 }); ap = { lx: 0, ly: 0, rx: 0 }; f = {}; resetMech(); run(0.1); }, top = () => { let z = 0; for (const c of RS.cadContacts) if (/^mech_/.test(c.F.name)) { const P = intakeSurface(c.F), e = c.pose.elements; for (let i = 0; i < P.length; i += 3) z = Math.max(z, e[1] * P[i] + e[5] * P[i + 1] + e[9] * P[i + 2] + e[13]); } return z; };
    let wallX = 0, n = 0; put(2, 4); f = { retract: 1 }; run(0.8); for (const p of intakeHiPts() || []) { wallX += p[0]; n++; } wallX /= n || 1; const row = snapBuild().base.rb[0], rowUp = Math.max(...row.slice(34, 34 + 1)), free = { block: RS.block, top: top(), pts: n };
    put(bar + 0.09 - wallX, 0.66); const x0 = player.x; f = { retract: 1 }; run(1); const under = { block: RS.block, top: top(), moved: Math.hypot(player.x - x0, player.y - 0.66) }; f = {}; run(0.7); const down = RS.block;
    put(bar - 1.1, 0.66); f = { retract: 1 }; run(0.8); player.th = 0; ap = { lx: 0, ly: -0.7, rx: 0 }; let far = -9; for (let k = 0; k < 40; k++) { run(0.05); far = Math.max(far, player.x + wallX); } const upDrive = far; f = {}; run(1.6); const downDrive = player.x + wallX;
    return { ...out, bar, clear: FL.trenchClear, rowUp, free, under, down, upDrive, downDrive }; });
  console.log(robot, JSON.stringify(r)); for (const [k, w] of Object.entries(r.worst)) ck.push(robot + ' ' + k + ' is drawn ' + w.cm + ' cm from where fuel hits it (' + w.when + ')'); ok(r.parts > 0 && r.ticks > 100, robot + ': its parts were not checked');
  if (r.free) { ok(r.most > 0.99 && r.free.block === 1 && r.free.top > r.clear + 0.4, 'the wall does not go up: ' + JSON.stringify(r.free)); ok(r.rowUp === 1, 'the raised wall is not in the snapshot row: ' + r.rowUp); ok(r.under.top < r.clear + 0.012 && r.under.moved < 0.03 && r.down === 0, 'raised under the trench it goes through the roof: ' + JSON.stringify(r.under));
    ok(r.upDrive < r.bar + 0.03, 'a raised wall is driven through the trench bar: at ' + r.upDrive.toFixed(2) + ', bar at ' + r.bar.toFixed(2)); ok(r.downDrive > r.bar + 0.3, 'let down, it still does not fit: ' + r.downDrive.toFixed(2)); }
  await page.close(); };
for (let i = 0; i < list.length; i += 2) await Promise.all(list.slice(i, i + 2).map(one));
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: every part is where fuel hits it'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); if (errs.length || ck.length) process.exit(1);
