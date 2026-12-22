// A browser that blocks storage (2026-12-22): with cookies blocked, as on some school computers, every use of localStorage, sessionStorage, IndexedDB or the caches throws.
// The game must load, play a match, take settings and open every screen without an error.
//   node tests/blockedstorage.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } }); p.on('pageerror', e => errs.push(e.message));
await p.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await p.addInitScript(() => { window.__noDraw = true; for (const k of ['localStorage', 'sessionStorage', 'indexedDB', 'caches']) Object.defineProperty(window, k, { get() { throw new DOMException('Access is denied for this document.', 'SecurityError'); } }); });
await p.goto('file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', { waitUntil: 'load', timeout: 120000 }); await p.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
const r = await p.evaluate(async () => { const o = { bad: [] }, wait = ms => new Promise(r => setTimeout(r, ms)); $('nameDlg').hidden = true; startFromMenu('match'); CDOWN.t = 0; for (let i = 0; i < 8000; i++) __sim.step(); o.t = match.t; openSettings('general'); await wait(50); closeSettings(); setStation(3); o.st = S.station;
  openMenu(); for (const s of ['single', 'multi', 'drills', 'leader', 'replays', 'autos', 'robots', 'online-menu', 'lan', 'news']) { try { nav(s); await wait(120); } catch (e) { o.bad.push(s + ': ' + e.message); } } o.replays = document.querySelector('#scr-replays').innerText.slice(0, 80); return o; });
await p.waitForTimeout(500); ok(r.t < 20 && r.t > 17, 'the match does not run: ' + r.t); ok(r.st === 3, 'the station does not change'); ok(!r.bad.length, 'screens: ' + r.bad.join('; '));
await b.close(); console.log(JSON.stringify(r)); for (const e of [...errs, ...ck]) console.log('FAIL', e); console.log('ERRORS', JSON.stringify(errs)); if (errs.length || ck.length) process.exit(1); console.log('PASS the game without storage');
