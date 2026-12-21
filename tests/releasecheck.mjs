// Release measurements the other tests do not make (2026-12-21): the physics cost with every fuel on the field moving at once
// (MoSim's devlog reports its frame rate collapsing there), long pauses on the page between opening it and driving, and what a
// long session leaves behind (memory, GPU objects, page elements) after many matches, resets and robot changes.
// Asserts broad limits only: the numbers are this machine's. PROFILE=1 also prints where the worst case spends its time.
import { chromium } from 'playwright';
import path from 'node:path';
const V = new URL('./vendor', import.meta.url).pathname, dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname), bad = [], errs = [], ok = (c, m) => { if (!c) bad.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await b.newPage({ viewport: { width: 1000, height: 640 } }); page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: V + '/' + f, contentType: 'application/javascript' }); if (/^(file|data|blob):/.test(u)) return r.continue(); return r.abort(); });
await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', field: 'rebuilt', _v: 3, quality: 'low', askedName: true })); window.__long = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) __long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch { } });
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 200000 });
const ready = await page.evaluate(() => Math.round(performance.now())); await page.waitForTimeout(3000);
const t1 = await page.evaluate(() => { const t = performance.now(); startFromMenu('free'); closeMenu(); CDOWN.t = 0; return t; }); await page.waitForTimeout(6000);
const hitch = await page.evaluate(t1 => ({ loading: __long.filter(x => x[0] < t1).map(x => x[1]).sort((a, b) => b - a).slice(0, 5), playing: __long.filter(x => x[0] >= t1).map(x => x[1]).sort((a, b) => b - a).slice(0, 5) }), t1);
console.log('ready ms', ready, 'long tasks', JSON.stringify(hitch));
const cdp = await page.context().newCDPSession(page); if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
// every fuel on the field given a random 1-4 m/s push, and again every half second, while the robot drives through it
const worst = await page.evaluate(() => {
  paused = true; const P = player; Object.assign(P, { x: 6.5, y: 2.6, th: 0, vx: 0, vy: 0, w: 0 }); window.__ap = () => ({ lx: 0.35, ly: -0.6, rx: 0.2 }); RS.want = true; let s = 99; const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const run = push => { const T = []; for (let k = 0; k < 24; k++) { if (push && k % 6 === 0) for (const o of balls) if (o.st === 'floor') { const a = rnd() * 6.283, v = 1 + 3 * rnd(); o.vx = v * Math.cos(a); o.vy = v * Math.sin(a); o.sl = 0; } const t = performance.now(); for (let i = 0; i < 333; i++) __sim.step(); T.push(performance.now() - t); } T.sort((a, b) => a - b); return { median: +T[12].toFixed(1), worst: +T[23].toFixed(1) }; };
  const calm = run(false), storm = run(true); return { note: 'CPU ms per 83 ms of game', balls: balls.length, calm, storm };
});
console.log('physics', JSON.stringify(worst));
if (process.env.PROFILE) { const { profile: p } = await cdp.send('Profiler.stop'), self = new Map(), id = new Map(p.nodes.map(n => [n.id, n])); let tot = 0; p.samples.forEach((q, i) => { const k = id.get(q).callFrame.functionName || 'anon'; if (k === '(idle)' || k === '(program)') return; self.set(k, (self.get(k) || 0) + p.timeDeltas[i]); tot += p.timeDeltas[i]; }); console.log('profile', [...self].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => k + ' ' + (v / tot * 100).toFixed(1) + '%').join(', ')); }
// a long session: 30 rounds of start, drive, reset and leave, with the memory measured after the first ones have warmed up
const mem = () => page.evaluate(() => { if (window.gc) for (let i = 0; i < 4; i++) gc(); const I = renderer.info; return { heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geos: I.memory.geometries, tex: I.memory.textures, progs: I.programs.length, nodes: document.getElementsByTagName('*').length, scene: (() => { let n = 0; scene.traverse(() => n++); return n; })(), balls: balls.length }; });
const round = async i => { await page.evaluate(i => { startFromMenu(i % 2 ? 'free' : 'match'); closeMenu(); CDOWN.t = 0; paused = true; window.__ap = () => ({ lx: 0.4, ly: -0.5, rx: 0.3 }); for (let k = 0; k < 3000; k++) __sim.step(); openMenu(); }, i); await page.waitForTimeout(120); };
for (let i = 0; i < 6; i++) await round(i); const m0 = await mem(); for (let i = 0; i < 24; i++) await round(i); const m1 = await mem();
console.log('session', JSON.stringify({ after6: m0, after30: m1 }));
ok(worst.storm.median < 83, 'physics keeps up with every fuel moving (' + JSON.stringify(worst) + ')');
ok(m1.heapMB - m0.heapMB < 15, 'memory grows ' + (m1.heapMB - m0.heapMB).toFixed(1) + ' MB over 24 rounds'); for (const k of ['geos', 'tex', 'progs', 'scene', 'nodes']) ok(m1[k] - m0[k] <= Math.max(12, m0[k] * 0.03), k + ' grow from ' + m0[k] + ' to ' + m1[k] + ' over 24 rounds');
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(bad.length || errs.length ? 'FAIL ' + bad.join('; ') : 'PASS release measurements: physics keeps up with all fuel moving, a long session leaves nothing behind'); process.exit(bad.length || errs.length ? 1 : 0);
