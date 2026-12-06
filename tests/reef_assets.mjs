// REEFSCAPE assets on the hosted build (dist/vercel, assets as files over http, like the Vercel and Cloudflare sites):
// a ?game=reefscape page fetches the 2025 field model and collision maps (HTTP 200) and none of REBUILT's field files;
// a REBUILT page fetches none of the 2025 files and never builds the REEFSCAPE data (REEF stays null); and the collision
// PNGs really are the size field_reef.json's grid says (a mismatch would silently crop or shift the collision map).
//   node tests/reef_assets.mjs [dist]
import { chromium } from 'playwright'; import path from 'node:path'; import http from 'node:http'; import fs from 'node:fs';
const VENDOR = new URL('./vendor', import.meta.url).pathname, D = path.resolve(process.argv[2] || 'dist'), ROOT = path.join(D, 'vercel');
const types = { '.html': 'text/html', '.js': 'application/javascript', '.txt': 'text/plain', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const BASE = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [], errs = [], ok = (c, m) => { if (!c) fails.push(m); };
const REEF_FILES = ['field_reef.glb', 'cage_reef.glb', 'fieldmap_reef.png', 'fieldtop_reef.png'], REBUILT_FILES = ['field_m.glb', 'fieldmap.png', 'fieldtop.png'];
async function open(q) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 500 } }), page = await ctx.newPage(), got = new Map();
  page.on('pageerror', e => errs.push((q || 'REBUILT') + ' PAGE: ' + e.message));
  page.on('response', res => { const u = res.url(); if (u.startsWith(BASE)) got.set(path.basename(new URL(u).pathname), res.status()); });
  await ctx.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' });
    if (/\/api\//.test(u)) return r.fulfill({ contentType: 'application/json', body: '{}' }); return /^(data|blob):/.test(u) || u.startsWith(BASE) ? r.continue() : r.abort(); });
  await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true })); });
  await page.goto(BASE + '/' + q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && !!FIELD3D, null, { timeout: 240000 });
  return { ctx, page, got };
}
// 1. REEFSCAPE page
{ const { ctx, page, got } = await open('?game=reefscape');
  const R = await page.evaluate(async () => { const size = k => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res(null); im.src = assetURL(k); });
    return { fm: FM, grid: REEF && REEF.grid, nx: FMAP.NX, ny: FMAP.NY, map: await size('fieldmap_reef'), top: await size('fieldtop_reef') }; });
  for (const f of REEF_FILES) ok(got.get(f) === 200, `REEFSCAPE page fetches assets/${f} (status ${got.get(f)})`);
  for (const f of REBUILT_FILES) ok(!got.has(f), `REEFSCAPE page does not fetch REBUILT's assets/${f}`);
  ok(R.fm === 'reefscape' && R.grid && R.nx === R.grid.nx && R.ny === R.grid.ny, 'REEFSCAPE collision grid sized from field_reef.json ' + JSON.stringify(R));
  ok(R.map && R.map[0] === R.grid.nx && R.map[1] === R.grid.ny, 'fieldmap_reef.png is exactly the grid size ' + JSON.stringify(R.map));
  ok(R.top && R.top[0] === R.grid.nx && R.top[1] === R.grid.ny, 'fieldtop_reef.png is exactly the grid size ' + JSON.stringify(R.top));
  console.log('REEFSCAPE', JSON.stringify({ R, fetched: Object.fromEntries([...got].filter(([k]) => /field/.test(k))) }));
  await ctx.close(); }
// 2. REBUILT page
{ const { ctx, page, got } = await open('');
  const R = await page.evaluate(() => ({ fm: FM, reef: REEF, data: !!window.FIELDDATA_REEF, nx: FMAP.NX, ny: FMAP.NY }));
  for (const f of REEF_FILES) ok(!got.has(f), `REBUILT page does not fetch assets/${f}`);
  ok(got.get('field_m.glb') === 200 && got.get('fieldmap.png') === 200, 'REBUILT page fetches its own field model and collision map');
  ok(R.fm === 'rebuilt' && R.reef === null && R.nx === 840 && R.ny === 420, 'REBUILT page never builds the REEFSCAPE data and keeps its 840 x 420 grid ' + JSON.stringify(R));
  console.log('REBUILT', JSON.stringify({ R, fetched: Object.fromEntries([...got].filter(([k]) => /field/.test(k))) }));
  await ctx.close(); }
await browser.close(); srv.close();
for (const f of fails) console.log('FAIL', f);
console.log(fails.length || errs.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
process.exit(fails.length || errs.length ? 1 : 0);
