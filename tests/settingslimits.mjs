// Every driving setting at its limits (2026-12-22): the robot keeps to the speed it is limited to, a light one is quicker than a heavy one,
// and nothing becomes a non-number. Also: changing the mass, team number or alliance builds the robot's model again. With the intake moving
// at that moment, a robot whose intake is measured from its own parts (Twin Turret) stopped the whole simulation: its contact list
// still pointed into the old model ("Geometry node is outside its robot" on every step from then on).
//   node tests/settingslimits.mjs <dist> [robots, comma separated]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), list = (process.argv[3] || 'twinturret,5829,kitbot,9995').split(',');
const one = async robot => { const page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(robot => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', autoMode: 'off', askedName: true, quality: 'low', robot })); }, robot);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done, null, { timeout: 150000 });
  const r = await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; piecesOn = false; spawnBalls(); let ap = { lx: 0, ly: 0, rx: 0 }, want = false, shoot = false, back = false; window.__ap = () => { RS.want = want; RS.shoot = shoot; RS.retract = back; return ap; };
    const set = o => { for (const k in o) setVal(SCHEMA.find(f => f.k === k), o[k]); }, run = s => { for (let i = 0; i < s * 4000; i++) __sim.step(); }, bad = [], P0 = () => player, usual = { mass: 55, speedLimit: 100, rotCap: 'drive', maxRot: 0.75, deadband: 10, alliance: 'blue' };
    const fine = n => { const p = player, v = p.x + p.y + p.th + p.vx + p.vy + p.w + battery.V + (p.tz || 0); if (!Number.isFinite(v)) bad.push(n + ': not a number'); else if (p.x < 0 || p.x > L || p.y < 0 || p.y > W) bad.push(n + ': outside the field'); };
    /* the model is built again while the intake (and the hood, turret, hopper) moves */
    let moved = 0; for (const [n, o] of [['mass', { mass: 40 }], ['team', { team: '1234' }], ['mass back', { mass: 55 }], ['red', { alliance: 'red' }], ['blue', { alliance: 'blue' }]]) for (const w of [true, false]) { want = w; back = !w; if (w) resetMech(); const at = () => [RS.deploy, RS.push || 0, RS.slide || 0].join(), d = at(); try { run(0.12); if (at() !== d) moved++; set(o); run(0.12); set({ mass: S.mass === 55 ? 54.5 : S.mass }); run(1.2); } catch (e) { bad.push(n + ' changed with the intake ' + (w ? 'going out' : 'coming in') + ': ' + e.message); } fine(n);
      if ((RS.cadContacts || []).some(c => { let q = c.node; while (q && q !== playerMesh) q = q.parent; return c.node && !q; })) bad.push(n + ': the contact list points into the old model'); }
    want = back = false; try { set(usual); run(1); } catch (e) { bad.push('after that: ' + e.message); return { bad, moved }; }
    /* top speed across the middle of the field and turning on the spot, at each limit */
    const tank = !!dtOf(player).tank, put = () => { const p = P0(); Object.assign(p, { x: L / 2, y: 0.8, th: tank ? Math.PI / 2 : 0, vx: 0, vy: 0, w: 0 }); for (const m of p.mods) m.w = 0; ap = { lx: 0, ly: 0, rx: 0 }; run(0.2); }, out = {};
    for (const [n, o] of [['usual', {}], ['light', { mass: 25 }], ['heavy', { mass: 70 }], ['slow', { speedLimit: 30 }], ['turn', { rotCap: 'custom', maxRot: 0.25 }], ['turnmax', { rotCap: 'custom', maxRot: 2.5 }], ['dead0', { deadband: 0 }], ['dead20', { deadband: 20 }]]) { set({ ...usual, ...o }); put(); ap = tank ? { lx: 0, ly: -1, rx: 0 } : { lx: -1, ly: 0, rx: 0 }; let top = 0, half = null; const V = vMax(player);
      for (let k = 0; k < 9000 && player.y < W - 1; k++) { __sim.step(); const v = Math.hypot(player.vx, player.vy); if (v > top) top = v; if (half === null && v > V * S.speedLimit / 200) half = k / 4000; }
      put(); player.y = W / 2; ap = { lx: 0, ly: 0, rx: 1 }; run(1.2); out[n] = { V, top, half, w: Math.abs(player.w), ask: maxAngRate(player) }; ap = { lx: 0, ly: 0, rx: 0 }; fine(n); }
    set(usual); piecesOn = true; spawnBalls(); let s = 5; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    set({ mass: 25, rotCap: 'custom', maxRot: 2.5, deadband: 0 }); for (let q = 0; q < 6; q++) { ap = { lx: rnd() * 2 - 1, ly: rnd() * 2 - 1, rx: rnd() * 2 - 1 }; want = q % 2 === 0; shoot = q > 2; run(0.5); fine('driving about, light, unlimited turning'); }
    return { bad, out, tank, moved, turning: Math.abs(out.turnmax.w) }; });
  if (!r.out) { for (const m of r.bad) ck.push(robot + ' ' + m); await page.close(); return; } ok(r.moved >= 5, robot + ' intake moved in only ' + r.moved + ' of 10 tries');
  const o = r.out; console.log(robot, 'model rebuilt while moving', r.moved, '·', Object.entries(o).map(([k, v]) => k + ' ' + v.top.toFixed(2) + ' m/s ' + v.w.toFixed(1) + ' rad/s').join(', ')); for (const m of r.bad) ck.push(robot + ' ' + m);
  ok(o.usual.top > 0.93 * o.usual.V, robot + ' does not reach its top speed: ' + o.usual.top.toFixed(2)); ok(Math.abs(o.slow.top / (0.3 * o.slow.V) - 1) < 0.08, robot + ' at 30%: ' + o.slow.top.toFixed(2) + ' m/s of ' + (0.3 * o.slow.V).toFixed(2));
  ok(o.light.half < o.usual.half && o.usual.half < o.heavy.half, robot + ' time to half speed, light/usual/heavy: ' + [o.light.half, o.usual.half, o.heavy.half].join(' ')); if (!r.tank) { ok(Math.abs(o.turn.w / o.turn.ask - 1) < 0.1, robot + ' turning at 0.25 rot/s: ' + o.turn.w.toFixed(2) + ' rad/s'); ok(o.turnmax.w > 0.75 * o.usual.ask, robot + ' turns too slowly: ' + o.turnmax.w.toFixed(1)); }
  await page.close(); };
for (let i = 0; i < list.length; i += 2) await Promise.all(list.slice(i, i + 2).map(one));
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (!errs.length && !ck.length) console.log('PASS: every limit is kept, and the model can be rebuilt while its parts move'); console.log('ERRORS', JSON.stringify([...errs, ...ck])); await b.close(); if (errs.length || ck.length) process.exit(1);
