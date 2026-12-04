// Load-time profile of the hosted build (dist/vercel over http), both games, cold and warm cache. Measurement only:
// prints numbers, no pass/fail.
//   node tests/load_profile.mjs [dist] [--only=rebuilt|reef] [--gfx=high|low] [--throttle] [--swiftshader] [--runs=N]
//        [--out=file.json] [--url=https://example.org/ --shots=dir]   (--url: profile any site as a plain visitor)
// Per scenario: a fresh browser context (empty HTTP cache) loads the page (cold), then loads it again in the same
// context (warm: the browser's HTTP cache, with the Vercel cache headers of deploy/vercel.json reproduced by the local
// server). Reported, in ms from navigation start: first contentful paint, menu interactive (the home menu's first item is
// on screen and receives a click at its centre: nothing covers it), first drawn 3D frame, playable (the same condition as
// tests/perf_profile.mjs: robot, loader, collision maps and REEFSCAPE field ready), long tasks until playable (count,
// total, longest), bytes over the network (encoded, cache hits count 0), and the network waterfall (start/end of each
// request). A CPU sampling profile from navigation to playable gives the main thread's top functions (self and inclusive).
// --throttle: desktop-class network (10 Mbit/s down, 40 ms round trip; Lighthouse's desktop setting), CPU unthrottled.
// The page's CDN scripts (three.js r128, GLTFLoader, meshopt) are served by the local server from tests/vendor (same
// files) so they are throttled and cached like the rest; other outside hosts (Google Fonts) are unreachable.
// Served like the hosts: HTTP/2 over TLS (a throwaway self-signed certificate made with openssl; Chrome trusts it by its key
// hash, so its HTTP cache works) and brotli for text types, as Vercel and Cloudflare do; plain HTTP/1.1 if openssl is missing.
import { chromium } from 'playwright';
import http from 'node:http';
import http2 from 'node:http2';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const argv = process.argv.slice(2), flag = k => { const a = argv.find(x => x.startsWith('--' + k)); return a ? (a.split('=')[1] ?? true) : null; };
const DIST = path.resolve(argv.find(a => !a.startsWith('--')) || fileURLToPath(new URL('../dist', import.meta.url)));
const ROOT = path.join(DIST, 'vercel'), VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const SWS = !!flag('swiftshader'), ONLY = flag('only'), THR = !!flag('throttle'), RUNS = +(flag('runs') || 1), EXT = flag('url');
const CHROME = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.txt': 'text/plain', '.css': 'text/css' };
const CDN = { 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': 'three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js': 'GLTFLoader.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/meshopt_decoder.js': 'meshopt_decoder.js' };
// Vercel's headers (deploy/vercel.json): the page and / revalidate (no-cache), version.json never cached, the rest 5 min
const cacheOf = u => (u === '/' || u === '/index.html') ? 'no-cache' : u === '/version.json' ? 'no-store' : 'public, max-age=300';
const BR = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.ttf']), brCache = new Map();
let tls = null, spki = null;
try { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-')), k = path.join(d, 'k.pem'), c = path.join(d, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { stdio: 'ignore' });
  tls = { key: fs.readFileSync(k), cert: fs.readFileSync(c) };
  spki = crypto.createHash('sha256').update(new crypto.X509Certificate(tls.cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
  fs.rmSync(d, { recursive: true, force: true }); } catch (e) { tls = null; }
const handler = (q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  let f; if (u.startsWith('/__cdn/')) f = path.join(VENDOR, path.basename(u)); else f = path.join(ROOT, u);
  if (!u.startsWith('/__cdn/') && (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())) { if (fs.existsSync(f + '.html')) f += '.html'; else { r.writeHead(404); return r.end(); } }
  const st = fs.statSync(f), tag = '"' + st.size.toString(36) + '-' + Math.floor(st.mtimeMs).toString(36) + '"';
  const h = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': cacheOf(q.url.split('?')[0]), ETag: tag };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
  const ext = path.extname(f), enc = !BR.has(ext) ? '' : /br/.test(q.headers['accept-encoding'] || '') ? 'br' : 'gzip', ck = f + tag + enc;
  let b = brCache.get(ck);
  if (!b) { b = fs.readFileSync(f); if (ext === '.html') { let s = b.toString('utf8'); for (const [k, v] of Object.entries(CDN)) s = s.split(k).join('/__cdn/' + v); b = Buffer.from(s); }
    if (enc === 'br') b = zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }); else if (enc) b = zlib.gzipSync(b); brCache.set(ck, b); }
  if (enc) h['Content-Encoding'] = enc;
  h['Content-Length'] = b.length; r.writeHead(200, h); r.end(b);
};
const srv = tls ? http2.createSecureServer(Object.assign({ allowHTTP1: true }, tls), handler) : http.createServer(handler);
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const BASE = `${tls ? 'https' : 'http'}://127.0.0.1:${srv.address().port}/`;
console.error('serving', BASE, tls ? 'HTTP/2 + brotli' : 'HTTP/1.1 + brotli');
const args = (SWS ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu']).concat(EXT ? [] : ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']).concat(spki ? ['--ignore-certificate-errors-spki-list=' + spki] : []);
const launch = () => chromium.launch({ executablePath: SWS ? undefined : CHROME, headless: true, args });

const SC = EXT ? [{ key: 'ext', url: EXT, s: null }] : [
  { key: 'rebuilt', url: BASE, s: { robot: '5829', field: 'rebuilt', game: 'rebuilt' } },
  { key: 'reef', url: BASE + '?game=reefscape', s: {} }].filter(x => !ONLY || x.key === ONLY);

async function load(ctx, sc, label, shots) {
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  const cdp = await ctx.newCDPSession(page), reqs = new Map();
  await cdp.send('Network.enable');
  if (THR) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 10e6 / 8 });
  cdp.on('Network.requestWillBeSent', e => { if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, t0: e.timestamp, type: e.type }); });
  cdp.on('Network.responseReceived', e => { const q = reqs.get(e.requestId); if (q) { q.status = e.response.status; q.cache = !!(e.response.fromDiskCache || e.response.fromMemoryCache); } });
  cdp.on('Network.requestServedFromCache', e => { const q = reqs.get(e.requestId); if (q) q.cache = true; });
  cdp.on('Network.loadingFinished', e => { const q = reqs.get(e.requestId); if (q) { q.t1 = e.timestamp; q.bytes = e.encodedDataLength; } });
  cdp.on('Network.loadingFailed', e => { const q = reqs.get(e.requestId); if (q) { q.t1 = e.timestamp; q.failed = e.errorText; q.bytes = 0; } });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
  await page.goto(sc.url, { waitUntil: 'commit', timeout: 180000 });
  const app = !!sc.s;
  const shotAt = shots ? [300, 600, 1000, 1500, 2500, 4000] : [];
  const tStart = Date.now();
  for (const t of shotAt) { const w = t - (Date.now() - tStart); if (w > 0) await page.waitForTimeout(w); await page.screenshot({ path: path.join(shots, label + '_' + t + 'ms.png') }).catch(() => {}); }
  if (app) await page.waitForFunction(() => window.__lp && window.__lp.ready && window.__lp.menu, null, { timeout: 240000, polling: 200 });
  else await page.waitForLoadState('load', { timeout: 120000 }).then(() => page.waitForTimeout(3000));
  const { profile } = await cdp.send('Profiler.stop');
  if (flag('prof')) fs.writeFileSync(path.resolve(flag('prof') + '_' + label + '.cpuprofile'), JSON.stringify(profile));
  const m = await page.evaluate(() => { const L = window.__lp || { long: [] }, nav = performance.getEntriesByType('navigation')[0], P = n => { const e = performance.getEntriesByName(n)[0]; return e ? Math.round(e.startTime) : null; };
    const lcp = L.lcp || null, end = L.ready || performance.now(), lt = L.long.filter(x => x[0] < end);
    return { fcp: P('first-contentful-paint'), lcp, menu: L.menu ? Math.round(L.menu) : null, firstFrame: L.first ? Math.round(L.first) : null, playable: L.ready ? Math.round(L.ready) : null,
      dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), longTasks: lt.length, longTaskMs: lt.reduce((a, x) => a + x[1], 0), longest: lt.reduce((a, x) => Math.max(a, x[1]), 0),
      longList: lt.slice().sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0] + '+' + x[1]) }; });
  // waterfall relative to the document request
  const all = [...reqs.values()].filter(q => q.t1); const t0 = Math.min(...all.map(q => q.t0));
  const wf = all.map(q => ({ u: q.url.replace(BASE, '/').replace(/^data:([^;,]*)[^]*/, 'data:$1').slice(0, 90), s: Math.round((q.t0 - t0) * 1000), e: Math.round((q.t1 - t0) * 1000), kb: Math.round((q.bytes || 0) / 1024), c: q.cache ? 1 : 0, f: q.failed || undefined }))
    .filter(x => !x.u.startsWith('data:') && !x.u.startsWith('blob:')).sort((a, b) => a.s - b.s);
  m.bytesKB = Math.round(all.reduce((a, q) => a + (q.bytes || 0), 0) / 1024); m.requests = wf.length; m.fromCache = wf.filter(x => x.c).length;
  const byType = {}; for (const x of wf) { const ext = (path.extname(x.u.split('?')[0]) || '.html'); byType[ext] = (byType[ext] || 0) + x.kb; } m.byTypeKB = byType;
  // CPU profile: self and inclusive per function until playable
  const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const key = n => { const f = n.callFrame; return (f.functionName || '(anon)') + ' ' + (f.url ? f.url.replace(BASE, '/').replace(/^.*\//, '') : '') + ':' + f.lineNumber; };
  const self = {}, incl = {}; let tt = 0; const dts = profile.timeDeltas;
  profile.samples.forEach((id, i) => { const d = (dts[i + 1] ?? dts[i]) / 1000; const n = byId.get(id); const fn = n.callFrame.functionName; if (fn === '(idle)' || fn === '(root)') return; tt += d;
    self[key(n)] = (self[key(n)] || 0) + d; const seen = new Set(); for (let x = id; x !== undefined; x = parent.get(x)) { const k = key(byId.get(x)); if (!seen.has(k)) { seen.add(k); incl[k] = (incl[k] || 0) + d; } } });
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => Math.round(v) + 'ms ' + k);
  m.cpuBusyMs = Math.round(tt); m.topSelf = top(self, 20); m.topIncl = top(incl, 80).filter(s => !/\(root\)|\(program\)/.test(s));
  m.waterfall = wf; m.errors = errs.slice(0, 5);
  await page.close();
  return m;
}
const INIT = s => {
  if (s) localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true }, s)));
  const L = window.__lp = { long: [], first: 0 };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) L.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) L.lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {}
  if (!s) return;
  const poll = () => { try {
    if (!L.menu) { const b = document.querySelector('#homeList .mitem:not([hidden])'); if (b) { const r = b.getBoundingClientRect(); if (r.width > 0) { const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (h && b.contains(h)) L.menu = performance.now(); } } }
    if (!L.first && typeof renderer !== 'undefined' && renderer.info.render.frame > 0) L.first = performance.now();
    if (!L.ready && window.__robotLoaded === true && typeof LD !== 'undefined' && LD.done && (FM === 'practice' || FMAP.ready) && (FM !== 'reefscape' || REEF.ready)) L.ready = performance.now(); } catch (e) {}
    if (!L.ready || !L.menu) requestAnimationFrame(poll); }; requestAnimationFrame(poll);
};
const out = [];
for (const sc of SC) for (const gfx of (EXT ? ['-'] : (flag('gfx') ? [flag('gfx')] : ['high', 'low']))) for (let run = 0; run < RUNS; run++) {
  // a new browser for every cold load: empty HTTP cache and no compiled shaders or code cached by an earlier page (a first
  // visit); the warm load is the same browser's second visit
  const browser = await launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(INIT, sc.s ? Object.assign({ gfx }, sc.s) : null);
  const shots = flag('shots') ? path.resolve(flag('shots')) : null; if (shots) fs.mkdirSync(shots, { recursive: true });
  const r = { scenario: sc.key, gfx, throttle: THR, run };
  r.cold = await load(ctx, sc, sc.key + '_cold', shots);
  r.warm = await load(ctx, sc, sc.key + '_warm', shots);
  await ctx.close(); await browser.close();
  out.push(r);
  const brief = x => ({ fcp: x.fcp, lcp: x.lcp, menu: x.menu, firstFrame: x.firstFrame, playable: x.playable, dcl: x.dcl, load: x.load, longTasks: x.longTasks, longTaskMs: x.longTaskMs, longest: x.longest, bytesKB: x.bytesKB, requests: x.requests, fromCache: x.fromCache, cpuBusyMs: x.cpuBusyMs });
  console.log(JSON.stringify({ scenario: r.scenario, gfx, throttle: THR, run, cold: brief(r.cold), warm: brief(r.warm) }));
}
if (flag('out')) fs.writeFileSync(flag('out'), JSON.stringify(out, null, 1));
srv.close();
