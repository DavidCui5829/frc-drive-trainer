// Frame-cost profile of the hosted build (dist/vercel over http), both games. Measurement only: prints numbers, no pass/fail.
//   node tests/perf_profile.mjs [dist] [--swiftshader] [--secs=8] [--only=rebuilt|2910|9128] [--out=file.json]
// For each robot (REBUILT 5829 with fuel; REEFSCAPE 2910 and 9128 with every piece) and each graphics level (High, the
// level Auto starts on, and Low; a fresh page each, the same 3 s warm-up then the measured window): the page runs its own frame loop (requestAnimationFrame, real drawing) while an
// autopilot drives a circle (REBUILT: intake held; REEFSCAPE: the superstructure cycles stow <-> L4 with a coral held).
// Per frame: CPU time split by a CDP sampling profile into sim categories (drive physics, collisions, pieces,
// superstructure, other sim), scene sync, render (three.js + WebGL calls), HUD/DOM, GC and the rest; renderer.info
// (draw calls, triangles, programs, textures, geometries); JS heap allocated per frame (sampling heap profiler, objects
// later collected included) and the top allocation sites. Load: time to the first drawn frame and to playable, bytes
// fetched, long tasks during load and during play.
// Uses the installed Chrome with its GPU (ANGLE/D3D11 on Windows) unless --swiftshader; prints which renderer ran.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const argv = process.argv.slice(2), flag = k => { const a = argv.find(x => x.startsWith('--' + k)); return a ? (a.split('=')[1] ?? true) : null; };
const DIST = path.resolve(argv.find(a => !a.startsWith('--')) || fileURLToPath(new URL('../dist', import.meta.url)));
const ROOT = path.join(DIST, 'vercel'), VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const SECS = +(flag('secs') || 8), SWS = !!flag('swiftshader'), ONLY = flag('only');
const CHROME = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f));
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain' };
// cross-origin isolated (COOP/COEP): performance.now() at 5 us instead of 100 us, for the per-frame timers
const COI = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'cross-origin' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  let f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (fs.existsSync(f + '.html')) f += '.html'; else { r.writeHead(404, COI); return r.end(); } }
  r.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, COI)); fs.createReadStream(f).pipe(r); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const BASE = `http://127.0.0.1:${srv.address().port}/`;
const args = SWS ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu'];
const browser = await chromium.launch({ executablePath: SWS ? undefined : CHROME, headless: true, args: args.concat(['--enable-precise-memory-info']) });

const SC = [
  { key: 'rebuilt', q: '', s: { robot: '5829', field: 'rebuilt', game: 'rebuilt' } },
  { key: '2910', q: '?game=reefscape', s: {} },
  { key: '9128', q: '?game=reefscape', s: { reefRobot: '9128r' } }].filter(x => !ONLY || x.key === ONLY);
// sampled stack -> category (innermost listed function wins)
const CAT = { physBot: 'physics', steerControl: 'physics', terrainSolve: 'physics', histPush: 'physics', histRead: 'physics', applyRequest: 'physics',
  collideBot: 'collisions', collideBots: 'collisions', collideReefPinned: 'collisions',
  reefStep: 'pieces', stepBallsRebuilt: 'pieces', stepBalls: 'pieces', stepHopper: 'pieces',
  reefSSPhysAll: 'superstructure', reefControl: 'superstructure', stepMech: 'superstructure',
  step: 'simOther',
  syncBotMesh: 'sceneSync', reefDraw: 'sceneSync', reefDrawRobots: 'sceneSync', updateDrillVisuals: 'sceneSync', updateHubLights: 'sceneSync', simpleNormals: 'sceneSync', cutSweep: 'sceneSync', pbrSync: 'sceneSync',
  renderMain: 'render', renderSplit: 'render', updateCamera: 'render', fuelView: 'render', updateBroadcast: 'render', refUiFrame: 'render', screenVisible: 'render',
  updateHud: 'hud', updateSplitHud: 'hud', perfTick: 'hud', netStatTick: 'hud', dashTick: 'hud',
  frameInner: 'frameOther', frame: 'frameOther' };
const SPECIAL = { '(garbage collector)': 'gc', '(idle)': 'idle', '(program)': 'program', '(root)': 'idle' };

async function run(sc, gfx) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errs = [], bytes = { total: 0, n: 0, byType: {} };
  page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', async r => { const u = r.request().url();
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript', headers: COI });
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
  page.on('requestfinished', async rq => { try { const rs = await rq.response(); if (!rs) return; const b = await rs.body(); const ext = (path.extname(new URL(rq.url()).pathname) || '.html'); bytes.total += b.length; bytes.n++; bytes.byType[ext] = (bytes.byType[ext] || 0) + b.length; } catch (e) {} });
  await page.addInitScript(s => {
    localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true }, s)));
    const L = window.__perfLoad = { long: [], first: 0 };
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) L.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
    const poll = () => { try { if (!L.first && typeof renderer !== 'undefined' && renderer.info.render.frame > 0) L.first = performance.now();
      if (!L.ready && window.__robotLoaded === true && typeof LD !== 'undefined' && LD.done && (FM === 'practice' || FMAP.ready) && (FM !== 'reefscape' || REEF.ready)) L.ready = performance.now(); } catch (e) {}
      if (!L.ready) requestAnimationFrame(poll); }; requestAnimationFrame(poll);
  }, Object.assign({ gfx }, sc.s));
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  await page.goto(BASE + sc.q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__perfLoad.ready, null, { timeout: 240000, polling: 200 });
  const load = await page.evaluate(() => { const L = window.__perfLoad, nav = performance.getEntriesByType('navigation')[0];
    return { firstFrameMs: Math.round(L.first), playableMs: Math.round(L.ready), domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), longTasks: L.long.length, longTaskMs: L.long.reduce((a, x) => a + x[1], 0), longest: L.long.reduce((a, x) => Math.max(a, x[1]), 0) }; });
  load.bytes = bytes.total; load.requests = bytes.n; load.byType = Object.fromEntries(Object.entries(bytes.byType).map(([k, v]) => [k, Math.round(v / 1024) + ' KB']));
  const gpu = await page.evaluate(() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
  // into free drive, the frame loop running
  await page.keyboard.press('Enter');
  await page.evaluate(() => { if (menuOpen) closeMenu(); if (paused) togglePause(); CDOWN.t = 0; S.perfStats = true;
    window.__ap = () => ({ lx: 0.4, ly: -0.6, rx: 0.3 });
    if (FM === 'rebuilt') codes.add(kbCode('intake'));
    if (FM === 'reefscape') { if (RS.ss && RS.ss.hc < 0) reefGive('coral'); let k = 0; window.__reefIn = () => (++k % 25 === 0 ? REEF_BTN.L4 : 0); }
    const F = window.__pf = { n: 0, work: 0, hud: 0, dt: [], calls: 0, tris: 0, long: 0, heap: 0, heapPos: 0, prevHeap: performance.memory.usedJSHeapSize };
    const of = frame; window.frame = function (now, bg) { const a = performance.now(); of(now, bg); if (bg) return; const w = performance.now() - a; F.n++; F.work += w; F.dt.push(w);
      F.calls += renderer.info.render.calls; F.tris += renderer.info.render.triangles; const h = performance.memory.usedJSHeapSize; if (h > F.prevHeap) F.heapPos += h - F.prevHeap; F.prevHeap = h; };
    const uh = updateHud; window.updateHud = function (now) { const a = performance.now(); uh(now); F.hud += performance.now() - a; };
    new PerformanceObserver(l => { for (const e of l.getEntries()) F.long++; }).observe({ type: 'longtask' }); });
  const levels = {};
  {
    await page.waitForTimeout(3000);   // settle (resolution, shadows), warm up
    await page.evaluate(() => { const F = __pf; F.n = F.work = F.hud = F.calls = F.tris = F.long = F.heapPos = 0; F.dt = []; F.prevHeap = performance.memory.usedJSHeapSize; F.t0 = performance.now(); });
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
    await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await page.waitForTimeout(SECS * 1000);
    const { profile } = await cdp.send('Profiler.stop'); const { profile: hp } = await cdp.send('HeapProfiler.stopSampling');
    const F = await page.evaluate(() => { const F = __pf, s = [...F.dt].sort((a, b) => a - b), ri = renderer.info, pm = ri.programs ? ri.programs.length : 0;
      return { n: F.n, secs: (performance.now() - F.t0) / 1000, work: F.work / F.n, hud: F.hud / F.n, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], calls: F.calls / F.n, tris: F.tris / F.n,
        programs: pm, textures: ri.memory.textures, geometries: ri.memory.geometries, longTasks: F.long, heapPosPerFrame: F.heapPos / F.n, pr: renderer.getPixelRatio(), gfx: GFXL, shadows: !!S.shadows }; });
    // CPU profile -> categories
    const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
    const catOf = new Map(), cat = id => { if (catOf.has(id)) return catOf.get(id); const n = byId.get(id), fn = n.callFrame.functionName;
      let c = SPECIAL[fn] || CAT[fn]; if (!c) { const p = parent.get(id); c = p !== undefined ? cat(p) : 'otherJS'; if (c === 'idle' && fn) c = 'otherJS'; } catOf.set(id, c); return c; };
    const tot = {}, dts = profile.timeDeltas; let sum = 0; const self = {};
    profile.samples.forEach((id, i) => { const d = (dts[i + 1] ?? dts[i]) / 1000; const c = cat(id); tot[c] = (tot[c] || 0) + d; sum += d; const fn = byId.get(id).callFrame; const k = (fn.functionName || '(anon)') + ':' + fn.lineNumber; self[k] = (self[k] || 0) + d; });
    const perFrame = Object.fromEntries(Object.entries(tot).filter(([k]) => k !== 'idle').map(([k, v]) => [k, +(v / F.n).toFixed(3)]).sort((a, b) => b[1] - a[1]));
    const topSelf = Object.entries(self).filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + ' ' + (v / F.n).toFixed(3));
    // heap sampling -> bytes per frame, top sites
    let hb = 0; const site = {}; const walk = (n, stack) => { const fn = n.callFrame.functionName || '(anon)'; const here = fn + ':' + n.callFrame.lineNumber; const b = n.selfSize; hb += b; if (b) { const k = here + ' < ' + stack; site[k] = (site[k] || 0) + b; } for (const c of n.children) walk(c, here); };
    walk(hp.head, '');
    levels[gfx] = { frames: F.n, fps: +(F.n / F.secs).toFixed(1), frameWorkMs: +F.work.toFixed(3), p50: +F.p50.toFixed(2), p95: +F.p95.toFixed(2), max: +F.max.toFixed(2), hudMs: +F.hud.toFixed(3),
      cpuMsPerFrame: perFrame, drawCalls: Math.round(F.calls), tris: Math.round(F.tris), programs: F.programs, textures: F.textures, geometries: F.geometries, pr: F.pr, shadows: F.shadows,
      allocKBPerFrame: +(hb / F.n / 1024).toFixed(1), heapGrowthKBPerFrame: +(F.heapPosPerFrame / 1024).toFixed(1), longTasksPlay: F.longTasks,
      topSelf, topAlloc: Object.entries(site).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => (v / F.n / 1024).toFixed(2) + ' KB/f ' + k) };
  }
  await ctx.close();
  return { scenario: sc.key, gfx, gpu, load, levels, errors: errs.slice(0, 5) };
}
const out = [];
for (const sc of SC) for (const gfx of (flag('gfx') ? [flag('gfx')] : ['high', 'low'])) { const r = await run(sc, gfx); out.push(r); console.log(JSON.stringify(r, null, 1)); }
if (flag('out')) fs.writeFileSync(flag('out'), JSON.stringify(out, null, 1));
await browser.close(); srv.close();
