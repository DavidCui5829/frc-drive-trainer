// Alternating A/B of the rollback history copy (NetSnapshot.clone in src/net_snapshot.js: every simulated frame is saved
// with it) against a baseline commit's copy, in one browser and the same six-driver full-field room.
// Timing is reported, never a pass threshold. What must hold:
//   - the same saved state from both copies: the same graph (prototypes, keys in the same order, values bit for bit, the
//     same sharing between objects), for a fresh capture, a capture into a reused arena, and every state left in the
//     re-run history (checksums alone are not enough: they sort keys and leave fuel orientation out)
//   - every re-run with late controls ends at the same state, with rewinds
//   node tests/snapshotclone-bench.mjs [dist] [baseline commit]
//   CLONE_VARIANTS=name=path/to/net_snapshot.js,... also times and checks other copies (each loaded like the baseline)
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const dir = path.resolve(process.argv[2] || 'dist'), vendor = path.resolve('tests/vendor'), baseline = process.argv[3] || '2dfa2d2';
const tail = "})(typeof globalThis==='object'?globalThis:this);";
const old = execFileSync('git', ['show', baseline + ':src/net_snapshot.js'], { encoding: 'utf8' });
assert.ok(old.includes(tail), 'baseline net_snapshot.js ends with its usual wrapper');
const oldSource = old.replace(tail, '})(__root);');
const extra = (process.env.CLONE_VARIANTS || '').split(',').filter(Boolean).map(e => { const [name, file] = e.split('='); const src = fs.readFileSync(file, 'utf8'); assert.ok(src.includes(tail), file); return [name, src.replace(tail, '})(__root);')]; });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => {
    const u = r.request().url();
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(vendor, f), contentType: 'application/javascript' });
    if (/\/api\//.test(u)) return r.fulfill({ contentType: 'application/json', body: '{"rooms":[],"robots":[],"iceServers":[]}' });
    return /^(file|data|blob):/.test(u) ? r.continue() : r.abort();
  });
  await page.addInitScript(() => { window.__noDraw = 1; localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, robot: '5829', field: 'rebuilt', askedName: true, quality: 'low', autoMode: 'off', alliance: 'blue', station: 2 })); });
  await page.goto('file://' + dir + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && LD.done, null, { timeout: 180000 });
  const result = await page.evaluate(async ([oldSource, extra]) => {
    const fresh = window.NetSnapshot, load = source => { const __root = { NetState: window.NetState }; new Function('__root', source)(__root); return __root.NetSnapshot; };
    const V = { baseline: load(oldSource), current: fresh };for (const [name, source] of extra) V[name] = load(source);
    const names = Object.keys(V), others = names.filter(n => n !== 'baseline');
    netBegin('host'); ONL.peer = { destroy() {} }; ONL.code = 'BENCH'; paused = true; closeMenu();
    const spots = [[5.2,3,0],[5.2,5,0],[11.3,3,Math.PI],[11.3,5,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
    for (let id = 1; id < spots.length; id++) { let c = null; const end = performance.now() + 30000;
      while (!c && performance.now() < end) { c = netAddCtx({ name: 'D' + id, robot: id % 2 ? '9995' : '5829', alliance: id < 2 || id === 4 ? 'blue' : 'red', station: id % 3 + 1 }, id); if (!c) await new Promise(r => setTimeout(r, 50)); }
      if (!c) throw Error('Missing driver ' + id); }
    for (const c of SPLIT.c) netInCtx(c, () => { const [x, y, th] = spots[c.netId]; Object.assign(player, { x, y, th, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear(); });
    CDOWN.t = 0; simSeed = 4242; spawnBalls(); rebuildBallMesh();
    await netRoomPrepare(netRoomCreate('prepare')); netRoomStop();
    const ids = SPLIT.c.map(c => c.netId);
    // Same controls as tests/fuelstep-bench.mjs: driving, turning, intaking and shooting phases.
    const control = (id, f) => { const sign = id % 2 ? -1 : 1, phase = Math.floor(f / 60 + id) % 4;
      return { lx: [0, .6 * sign, -.7 * sign, .2][phase] + .15 * Math.sin(f * .37 + id), ly: [-1, -.5, .2, -.8][phase], rx: [0, .5 * sign, -.4, .7 * sign][phase] + .1 * Math.cos(f * .23 + id), w: +(phase !== 3), s: +(phase === 3) }; };
    const session = () => { tick = 79; SIM_REM = 0; simSeed = 4242; const R = netRoomCreate('bench'); R.initial = {}; netRoomSession(R); R.session.o.beforeFrame = null; R.session.reset(0, R.session.present, null, { discardInputs: true }); return R; };
    // Every driver's controls for each frame, some arriving up to 7 frames late (each late one rewinds and re-runs).
    function trial(name, frames) { window.NetSnapshot = V[name]; simLoad(initial); const R = session(), S = R.session, due = new Map(); let seed = 13;
      const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
      for (const id of ids) for (let f = 0; f < frames; f++) { const at = id === 0 ? f : Math.min(frames, f + 1 + Math.floor(random() * 7)); if (!due.has(at)) due.set(at, []); due.get(at).push([id, f]); }
      const times = [];
      for (let f = 0; f < frames + 80 && (f <= frames || S.head < frames || S.work || S.dirty != null); f++) {
        for (const [id, inputFrame] of due.get(f) || []) S.submit(id, inputFrame, control(id, inputFrame));
        const t = performance.now(); S.advance(Math.min(frames, f + 1), { budgetMs: Infinity, maxSteps: 1000 }); times.push(performance.now() - t); }
      const { rewinds, expired, advanced, replayed } = S.stats, states = new Map(S.states), hash = NetState.checksum(S.states.get(frames));
      netRoomStop(); const total = times.reduce((a, b) => a + b, 0); times.sort((a, b) => a - b);
      return { name, hash, rewinds, expired, simulated: advanced + replayed, msPerFrame: total / (advanced + replayed), p95: times[Math.floor(times.length * .95)], states }; }
    // Compare two saved states as graphs: the same prototypes, keys in the same order, values (Object.is), and sharing.
    function same(a, b, ab = new Map(), ba = new Map(), at = '$') {
      if (a === b) return null;
      if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b) ? null : at + ': ' + String(a) + ' vs ' + String(b);
      if (ab.has(a) || ba.has(b)) return ab.get(a) === b && ba.get(b) === a ? null : at + ': shared differently';
      ab.set(a, b); ba.set(b, a);
      if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return at + ': prototype';
      const bytes = (x, y) => { const p = new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength), q = new Uint8Array(y.buffer || y, y.byteOffset || 0, y.byteLength); if (p.length !== q.length) return false; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; return true; };
      if (a instanceof Map || a instanceof Set) { const p = [...a], q = [...b]; if (p.length !== q.length) return at + ': size'; for (let i = 0; i < p.length; i++) { const r = same(p[i], q[i], ab, ba, at + '[' + i + ']'); if (r) return r; } return null; }
      if (a instanceof ArrayBuffer || ArrayBuffer.isView(a)) return bytes(a, b) ? null : at + ': bytes';
      if (a.isQuaternion) return ['x', 'y', 'z', 'w'].every(k => Object.is(a[k], b[k])) ? null : at + ': quaternion';
      if (a.isVector3) return ['x', 'y', 'z'].every(k => Object.is(a[k], b[k])) ? null : at + ': vector';
      if (a.isMatrix4) return a.elements.every((x, i) => Object.is(x, b.elements[i])) ? null : at + ': matrix';
      const p = Object.keys(a), q = Object.keys(b);
      if (p.length !== q.length || p.some((k, i) => k !== q[i]) || (Array.isArray(a) && a.length !== b.length)) return at + ': keys ' + p.slice(0, 12) + ' vs ' + q.slice(0, 12);
      for (const k of p) { const r = same(a[k], b[k], ab, ba, at + '.' + k); if (r) return r; }
      return null; }
    // a populated room: 150 frames of driving and intaking from the start
    const warm = session(); for (let f = 0; f < 150; f++) { for (const id of ids) warm.session.submit(id, f, control(id, f)); warm.session.advance(f + 1, { budgetMs: Infinity, maxSteps: 1000 }); }
    netRoomStop(); const initial = simSave(), layout = simLayout();
    // 1. one capture of the live state from each copy, fresh, then into its reused arena after the physics moved on
    const pair = () => { const out = {}; for (const name of names) { window.NetSnapshot = V[name]; const R = { stateLayout: layout }; out[name] = { R, s: simCapture(R) }; } return out; };
    simLoad(initial); const first = pair(), firstDiff = others.map(n => same(first.baseline.s, first[n].s)).find(Boolean) || null;
    const moved = session(); for (let f = 0; f < 40; f++) { for (const id of ids) moved.session.submit(id, f, control(id, f + 300)); moved.session.advance(f + 1, { budgetMs: Infinity, maxSteps: 1000 }); }
    netRoomStop(); const reused = {};
    for (const name of names) { window.NetSnapshot = V[name]; const { R, s } = first[name]; simRelease(R, s); reused[name] = simCapture(R); if (reused[name] !== s) throw Error('the second capture did not reuse the first one\'s arena'); }
    const reuseDiff = others.map(n => same(reused.baseline, reused[n])).find(Boolean) || null;
    // 2. capture cost alone: the live state copied 300 times, one arena reused (as the history ring reuses retired states)
    const captureMs = name => { window.NetSnapshot = V[name]; simLoad(initial); const R = { stateLayout: layout }; let s;
      for (let i = 0; i < 30; i++) { s = simCapture(R); simRelease(R, s); }
      const t = performance.now(); for (let i = 0; i < 300; i++) { s = simCapture(R); simRelease(R, s); } return (performance.now() - t) / 300; };
    const captures = Object.fromEntries(names.map(n => [n, []])), order = [...names, ...[...names].reverse(), ...names, ...[...names].reverse()];
    for (const name of order) captures[name].push(captureMs(name));
    // 3. re-runs with late controls, alternating; the first of each warms the JIT and is not timed
    for (const name of names) trial(name, 90);
    const rows = []; let stateDiff = null, compared = 0;
    for (const name of order.slice(0, names.length * 3)) { const r = trial(name, 160); rows.push(r);
      // every state of a copy's first timed re-run against the baseline's (the same frames: the same controls, the same arrivals)
      const base = rows.find(x => x.name === 'baseline');
      if (name !== 'baseline' && base && rows.filter(x => x.name === name).length === 1) for (const [f, s] of r.states) { const o = base.states.get(f); if (!o) continue; compared++; stateDiff ||= same(o, s); } }
    window.NetSnapshot = fresh;
    const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)], sum = {};
    for (const name of names) { const t = rows.filter(r => r.name === name);
      sum[name] = { captureMs: +median(captures[name]).toFixed(3), replayMsPerFrame: +median(t.map(r => r.msPerFrame)).toFixed(2), p95BatchMs: +median(t.map(r => r.p95)).toFixed(1) }; }
    return { summary: sum, firstDiff, reuseDiff, stateDiff, compared, rows: rows.map(({ states, ...r }) => ({ ...r, msPerFrame: +r.msPerFrame.toFixed(2), p95: +r.p95.toFixed(1) })),
      drivers: SPLIT.c.length, fuel: balls.length, objects: (() => { let o = 0, a = 0; const seen = new Set(), walk = v => { if (!v || typeof v !== 'object' || seen.has(v)) return; seen.add(v); if (Array.isArray(v)) { a++; v.forEach(walk); } else if (Object.getPrototypeOf(v) === Object.prototype) { o++; Object.values(v).forEach(walk); } else if (v instanceof Map) v.forEach((x, k) => { walk(k); walk(x); }); }; walk(first.current.s); return { plain: o, arrays: a }; })() };
  }, [oldSource, extra]);
  console.log(JSON.stringify({ baseline, ...result }));
  assert.equal(result.drivers, 6); assert.ok(result.fuel >= 456);
  assert.equal(result.firstDiff, null, 'a fresh capture is the same state from both copies');
  assert.equal(result.reuseDiff, null, 'a capture into a reused arena is the same state from both copies');
  assert.equal(result.stateDiff, null, 'every saved state left in the re-run history is the same from both copies');
  assert.ok(result.compared >= 32, 'the whole history ring (32 states) was compared');
  assert.equal(new Set(result.rows.map(r => r.hash)).size, 1, 'every re-run ends at the same state');
  assert.ok(result.rows.every(r => r.rewinds > 50 && r.expired === 0), 'late controls rewound the room');
  assert.deepEqual(errors, []);
  console.log('PASS the history copy gives the same saved states as ' + baseline + ' (timing reported, no threshold) ERRORS []');
} finally { await browser.close(); }
