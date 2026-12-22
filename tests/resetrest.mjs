// A reset leaves nothing of the drive behind (2026-12-22). Reset while the robot was flying off the bump, it began at its start tilted and
// 12 cm up, falling, with its last command and weight shift still acting. Here a robot that spun over the bump with everything running is
// reset in the air; it must stand on the floor at once, and 0.1 s later be in the same state as one reset after standing still: every value of the
// robot, its wheels, its mechanisms and the battery, but for clocks and the wheels' drawn angle.
//   node tests/resetrest.mjs <dist> [robots, comma separated]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), list = (process.argv[3] || '5829,9995,kitbot,mk5n').split(',');
const one = async robot => { const page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(robot => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', autoMode: 'off', askedName: true, quality: 'low', robot })); }, robot);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done, null, { timeout: 150000 });
  const r = await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; piecesOn = false; spawnBalls(); let ap = { lx: 0, ly: 0, rx: 0 }, on = false; window.__ap = () => { RS.want = RS.shoot = on; return ap; };
    const CLOCK = /^(player\.(hi|fieldT|tzT|tiltT|contact|lastHit|bellyT|suppT|sdfSafe|mods\.\d\.spin|hr)|RS\.(cool|ejCool|feedCool|aimHoldT|laneC)|battery\.(ah|V|Isum))/;
    const flat = o => { const out = {}, walk = (v, k, d) => { if (v === null || v === undefined || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') { if (!CLOCK.test(k) && !/\._/.test(k.replace(/^player\._(pvx|pvy|fx|fy|cax|cay)$/, ''))) out[k] = v; } else if (d > 0 && !v.isObject3D && !v.isMatrix4 && !ArrayBuffer.isView(v)) for (const q in v) walk(v[q], k + '.' + q, d - 1); }; for (const n in o) walk(o[n], n, 3); return out; };
    const run = s => { for (let i = 0; i < s * 4000; i++) __sim.step(); }, state = () => flat({ player, RS, battery });
    run(0.5); resetAll(); run(0.1); resetAll(); run(0.1); const A = state(); let up = 0, tries = 0; const tank = !!dtOf(player).tank;
    /* spin over the bump until it is well off the floor */
    for (; tries < 8 && !up; tries++) { on = false; resetAll(); Object.assign(player, { x: 3.0, y: 5.5, th: tank ? 0 : 0.3 + tries * 0.5 }); on = true; ap = { lx: tank ? 0 : 0.1, ly: -1, rx: tank ? 0 : 0.5 }; for (let k = 0; k < 9000; k++) { __sim.step(); if (player.air && player.tz > 0.08) { up = player.tz; break; } } }
    const was = { tz: player.tz, tvz: player.tvz, pitch: player.pitch, roll: player.roll, v: Math.hypot(player.vx, player.vy) }; ap = { lx: 0, ly: 0, rx: 0 }; on = false; resetAll(); const at = { tz: player.tz || 0, tvz: player.tvz || 0, pitch: player.pitch || 0, roll: player.roll || 0, air: player.air || 0 }; run(0.1); const B = state(), left = [];
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[k] !== B[k] && !(Math.abs(A[k] - B[k]) < 2e-3) && !(!A[k] && !B[k])) left.push(k + ' ' + (typeof B[k] === 'number' ? +B[k].toFixed(4) : B[k]) + ', not ' + (typeof A[k] === 'number' ? +A[k].toFixed(4) : A[k]));
    return { up, was, at, left, n: Object.keys(A).length }; });
  console.log(robot, JSON.stringify({ ...r, left: r.left.length })); ok(r.up > 0.05 && r.was.v > 1, robot + ': never got into the air'); ok(Object.values(r.at).every(v => v === 0), robot + ' starts off the floor: ' + JSON.stringify(r.at)); ok(r.n > 100, robot + ': too little compared');
  ok(!r.left.length, robot + ' keeps after a reset: ' + r.left.slice(0, 6).join('; ')); await page.close(); };
for (let i = 0; i < list.length; i += 2) await Promise.all(list.slice(i, i + 2).map(one));
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: a reset starts from rest'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); if (errs.length || ck.length) process.exit(1);
