// The menu while loading (P60/P61), hosted build (dist/vercel over http), both games:
// - the head starts every start-up file at once (link rel=preload) and the page's own requests reuse them: no file is
//   downloaded twice, and the models are requested before the page's script has run;
// - the loading screen shrinks to a strip (#loader.dock) before loading is done, and the home menu takes clicks then;
// - leaving the menu while loading brings the full loading screen back and keeps the menu open (nothing runs); the menu
//   closes by itself once loading is done; the loader still ends with the field, robots and previews ready.
//   node tests/loader_menu.mjs [dist]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIST = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const ROOT = path.join(DIST, 'vercel'), VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  if (u.startsWith('/__cdn/')) { r.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'max-age=300' }); return fs.createReadStream(path.join(VENDOR, path.basename(u))).pipe(r); }
  const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  if (u === '/index.html') { let s = fs.readFileSync(f, 'utf8'); for (const n of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) s = s.replace(new RegExp('https://[^"]*/' + n.replace('.', '\\.')), '/__cdn/' + n); r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(s); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' }); fs.createReadStream(f).pipe(r); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const BASE = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
let fail = 0; const bad = m => { console.log('FAIL', m); fail = 1; };
for (const [game, q, s] of [['rebuilt', '', { robot: '5829', field: 'rebuilt', game: 'rebuilt' }], ['reefscape', '?game=reefscape', {}]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = [], reqs = [];
  page.on('pageerror', e => errs.push(e.message)); const unusedPre = []; page.on('console', m => { if (/preload/i.test(m.text())) unusedPre.push(m.text().slice(0, 160)); });   // Chrome: "...was preloaded using link preload but not used..."
  // bytes that came over the network per file (a file reused from a preload or the HTTP cache adds ~0)
  const cdp = await ctx.newCDPSession(page), urlOf = new Map(); await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', e => urlOf.set(e.requestId, e.request.url.replace(BASE, '/')));
  cdp.on('Network.loadingFinished', e => { const u = urlOf.get(e.requestId); if (u) reqs.push([u, e.encodedDataLength]); });
  await page.addInitScript(s => { window.__ldGateTest = true; localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ _v: 3, askedName: true }, s)));
    const T = window.__lm = {}; const poll = () => { try { const L = document.getElementById('loader');
      if (!T.dock && L && L.classList.contains('dock')) { T.dock = performance.now(); T.doneAtDock = typeof LD !== 'undefined' && LD.done; }
      if (T.dock && !T.click) { const b = document.querySelector('#homeList .mitem:not([hidden])'), r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (b.contains(h)) { T.click = performance.now(); T.doneAtClick = LD.done; } }
      if (T.dock && !T.closed && typeof LD !== 'undefined' && !LD.done) { T.closed = performance.now(); closeMenu(); T.afterClose = { menuOpen, dock: L.classList.contains('dock'), hold: !!LD.hold }; }
      if (typeof LD !== 'undefined' && LD.done && !T.done) { T.done = performance.now(); setTimeout(() => { T.atDone = { menuOpen, ready: !!FIELD3D && FMAP.ready && !!window.__robotLoaded && pvReady() }; }, 50); }
    } catch (e) { T.err = String(e); } if (!T.atDone) requestAnimationFrame(poll); }; requestAnimationFrame(poll); }, s);
  await page.goto(BASE + q, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__lm && window.__lm.atDone, null, { timeout: 600000, polling: 250 });
  await page.waitForTimeout(4000);   // Chrome reports an unused preload a few seconds after the load event
  const T = await page.evaluate(() => window.__lm);
  const pre = await page.evaluate(() => [...document.querySelectorAll('link[rel=preload]')].map(l => new URL(l.href).pathname));
  const counts = {}, seen = new Set(); for (const [u, b] of reqs) if (u.startsWith('/assets/')) { seen.add(u); if (b > 2000) counts[u] = (counts[u] || 0) + 1; }   // downloads (> 2 kB over the network)
  const dup = Object.entries(counts).filter(([, n]) => n > 1), unused = unusedPre;
  console.log(game, JSON.stringify({ dockMs: Math.round(T.dock), clickMs: Math.round(T.click), doneMs: Math.round(T.done), afterClose: T.afterClose, atDone: T.atDone, preloads: pre.length, assetFiles: seen.size, dup, err: T.err }));
  if (!T.dock || T.doneAtDock) bad(game + ': the loading screen did not dock before loading was done');
  if (!T.click || T.doneAtClick) bad(game + ': the home menu did not take clicks before loading was done');
  if (!T.afterClose || !T.afterClose.menuOpen || T.afterClose.dock || !T.afterClose.hold) bad(game + ': leaving the menu while loading did not bring the loading screen back ' + JSON.stringify(T.afterClose));
  if (!T.atDone || T.atDone.menuOpen || !T.atDone.ready) bad(game + ': the menu did not close once loading was done ' + JSON.stringify(T.atDone));
  if (pre.length < 15) bad(game + ': only ' + pre.length + ' preloads');
  if (dup.length) bad(game + ': files downloaded twice ' + JSON.stringify(dup));
  if (unused.length) bad(game + ': preloaded but never requested ' + JSON.stringify(unused));
  if (errs.length) bad(game + ': page errors ' + JSON.stringify(errs.slice(0, 3)));
  await ctx.close();
}
await browser.close(); srv.close();
console.log(fail ? 'FAIL' : 'ok'); process.exit(fail);
