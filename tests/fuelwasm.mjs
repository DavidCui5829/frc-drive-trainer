// The WebAssembly fuel contacts against the JavaScript they stand in for (2026-12-21). Rollback rooms and replays need every
// computer to get the same bits, and a browser without SIMD runs the JavaScript, so "close" is not enough: from one saved
// state each scene runs with both and the whole simulation state must be identical at every checkpoint. Also measures both.
import * as playwright from 'playwright';   // ENGINE=webkit or firefox: the same comparison there (Safari's and Firefox's WebAssembly)
import path from 'node:path';
const V = new URL('./vendor', import.meta.url).pathname, dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname), errs = [];
const engine = process.env.ENGINE || 'chromium', b = await playwright[engine].launch(engine === 'chromium' ? { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] } : {}), page = await b.newPage({ viewport: { width: 600, height: 400 } }); page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: V + '/' + f, contentType: 'application/javascript' }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', field: 'rebuilt', _v: 3, _set3: 1, net: true, quality: 'low', askedName: true })); });
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 120000 });
await page.evaluate(() => { startFromMenu('free'); closeMenu(); CDOWN.t = 0; paused = true; }); await page.waitForTimeout(2500);
const R = await page.evaluate(() => {
  if (!FC) return { missing: true };
  let s = 99; const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 0) / 4294967296, floor = () => balls.filter(o => o.st === 'floor'), start = simSave();
  const push = v => { for (const o of floor()) { const a = rnd() * 6.283, k = v * rnd(); o.vx = k * Math.cos(a); o.vy = k * Math.sin(a); o.sl = 0; } };
  const place = (x, y, th) => { Object.assign(player, { x, y, th, vx: 0, vy: 0, w: 0 }); hopClear(); };
  const rows = (x0, y0, wide, gap, layers) => floor().forEach((o, i) => { const l = layers > 1 ? i % layers : 0, j = layers > 1 ? i / layers | 0 : i; o.x = x0 + (j % wide) * gap + (rnd() - .5) * .004 + l * .05; o.y = y0 + (j / wide | 0) * gap + (rnd() - .5) * .004 + l * .04; o.z = BALL_R + l * .12; o.vx = o.vy = o.vz = 0; o.sl = 0; });
  const drive = i => [{ lx: .35, ly: -.6, rx: .2 }, { lx: 0, ly: -1, rx: 0 }, { lx: -.8, ly: .4, rx: 1 }, { lx: .2, ly: 1, rx: -.5 }][(i / 1500 | 0) % 4];
  const scenes = {
    calm: () => place(6.5, 2.6, 0), storm: () => { place(6.5, 2.6, 0); push(4); },
    'driven pile': () => { place(6.2, 3.4, 0); rows(7.2, 2, 16, .152, 1); }, 'packed stacks': () => { place(6.2, 3.4, 0); rows(7, 2.4, 14, .149, 3); },
    'same spot': () => { place(6.2, 3.4, 0); rows(7, 2.4, 14, .16, 1); const f = floor(); for (let i = 0; i + 1 < f.length; i += 2) { f[i].x = f[i + 1].x; f[i].y = f[i + 1].y; if (i % 4) push(.5); } },
    'field edge': () => { place(8, 1.2, -Math.PI / 2); rows(6.6, .08, 20, .151, 1); }, 'intake on': () => { place(6.4, 4, 0); rows(7.2, 3.2, 12, .16, 1); RS.want = true; },
    // the robot full, under the trench bar and shooting on the move: stored, fed and flying fuel meet the same grid
    'full under trench': () => { place(2.6, .66, Math.PI); fill(); act = () => { RS.want = false; return { lx: 0, ly: -1, rx: 0 }; }; },
    'shooting': () => { place(3.3, 1.3, 0); fill(); act = () => { RS.want = false; RS.shoot = true; return { lx: -.3, ly: 0, rx: 0 }; }; } };
  let act = null; const fill = () => { spawnBalls(); hopClear(); resetMech(); window.__ap = () => { RS.want = true; RS.shoot = false; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 4000; i++) __sim.step(); for (let k = 0; k < 400 && RS.held < RP.cap; k++) { const o = { x: 0, y: 0, z: -5, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'floor' }; balls.push(o); if (!hopAdd(o, (rnd() - .5) * .5)) balls.pop(); for (let i = 0; i < 120; i++) __sim.step(); } };   // preloadFuel stops at the 8 a match allows
  // the first part of two saved states that differs ('' when every number, list, map and object is the same, bit for bit)
  let seen = 0;
  const diff = (a, b, at, done) => { if (Object.is(a, b)) { seen++; return ''; } if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return at + ': ' + a + ' / ' + b;
    if (done.has(a)) return done.get(a) === b ? '' : at + ': other object'; done.set(a, b);
    if (a instanceof Map) { a = [...a]; b = [...b]; } const ka = Object.keys(a), kb = Object.keys(b); if (ka.length !== kb.length) return at + ': ' + ka.length + ' / ' + kb.length + ' entries';
    for (const k of ka) { if (!(k in b)) return at + '.' + k + ' missing'; const d = diff(a[k], b[k], at + '.' + k, done); if (d) return d; } return ''; };
  const out = {}, steps = 6000, sum = { js: 0, wasm: 0 };
  for (const [name, make] of Object.entries(scenes)) {
    simLoad(start); act = null; RS.want = RS.shoot = false; make(); const fired0 = GAME.shotsFired, held0 = RS.held; const from = simSave(), states = {}, time = { js: 0, wasm: 0 };
    for (const kind of ['js', 'wasm', 'wasm', 'js']) {
      FC.on = kind === 'wasm'; simLoad(from); const got = []; let i = 0; window.__ap = () => act ? act() : drive(i);
      const t = performance.now(); let pause = 0;
      for (; i < steps; i++) { if (name === 'storm' && i % 2000 === 1999) { s = 7 + i; push(4); } __sim.step(); if (i % 500 === 499) { const p = performance.now(); got.push(simSave()); pause += performance.now() - p; } }
      time[kind] += performance.now() - t - pause; if (!states[kind]) states[kind] = got;
    }
    let bad = ''; for (let k = 0; k < states.js.length && !bad; k++) { const d = diff(states.js[k], states.wasm[k], 's', new Map()); if (d) bad = 'step ' + (k + 1) * 500 + ' ' + d; }
    sum.js += time.js; sum.wasm += time.wasm; out[name] = { same: !bad, bad, ...(act ? { held: held0, shots: GAME.shotsFired - fired0 } : {}), jsMs: +(time.js / 2 / steps * 320).toFixed(2), wasmMs: +(time.wasm / 2 / steps * 320).toFixed(2) };
  }
  FC.on = true; return { seen, scenes: out, faster: +(1 - sum.wasm / sum.js).toFixed(3) };
});
for (const [k, v] of Object.entries(R.scenes || {})) console.log(k.padEnd(14), JSON.stringify(v)); console.log('all physics, share of time saved', R.faster, '(ms are CPU time per 80 ms of game)');
const full = R.scenes?.['full under trench']; if (full && full.held < 40) errs.push('the full hopper holds only ' + full.held);
const bad = R.missing ? ['the WebAssembly contacts did not start'] : Object.entries(R.scenes).filter(([, v]) => !v.same).map(([k, v]) => k + ' differs at ' + v.bad);
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(bad.length || errs.length ? 'FAIL ' + bad.join('; ') : 'PASS fuel contacts: WebAssembly and JavaScript give the same bits in ' + Object.keys(R.scenes).length + ' scenes (' + R.seen + ' values compared)'); process.exit(bad.length || errs.length ? 1 : 0);
