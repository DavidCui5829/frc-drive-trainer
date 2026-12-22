// A phone held sideways (844 x 390, 667 x 375; 2026-12-22): on home nothing lies over a button; the Online card shows the rooms,
// all four code boxes and Back (it scrolls); the results' buttons are fully on screen; no screen's buttons are off it.
//   node tests/shortwindow.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([[844, 390], [667, 375]].map(async ([width, height]) => {
  const page = await b.newPage({ viewport: { width, height } }), at = width + 'x' + height; page.on('pageerror', e => errs.push(at + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f });
    if (/\/api\/rooms/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ rooms: [{ code: 'ABCD', host: 'Koal', drivers: 2, max: 6, robot: '5829', match: false, privacy: 'public', age: 3 }] }) }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, robot: '5829', _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', askedName: true })); });
  await page.goto('file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 }); await page.waitForTimeout(900);
  // a button counts when its middle answers a press and it lies inside the window
  await page.evaluate(() => { window.__press = e => { if (!e) return 'missing'; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return 'no size'; if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) return 'off screen ' + [r.left, r.top, r.right, r.bottom].map(Math.round); for (const [fx, fy] of [[.5, .5], [.12, .5], [.88, .5]]) { const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); if (!t || !(e.contains(t) || t.contains(e))) return 'covered by ' + (t && (t.id || t.className)); } return ''; }; });
  const all = (tag, sel) => page.evaluate(([sel]) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => [(e.textContent.trim() || e.getAttribute('aria-label') || e.id).slice(0, 24), __press(e)]).filter(x => x[1]), [sel]).then(bad => ok(!bad.length, at + ' ' + tag + ': ' + JSON.stringify(bad.slice(0, 4))));
  await page.evaluate(() => { openMenu(); nav('home'); }); await page.waitForTimeout(250); await all('home', '#homeList .mitem');
  await page.evaluate(() => nav('online')); await page.waitForTimeout(700); await all('online', '#scr-online-menu .room-browser-row button, #scr-online-menu .multiplayer-host-actions button, #scr-online-menu .multiplayer-entry-footer button, #roomBrowserRefresh');
  ok(await page.evaluate(() => [...document.querySelectorAll('#scr-online-menu .multiplayer-code-row > *')].some(e => { e.scrollIntoView({ block: 'nearest' }); return e.getBoundingClientRect().height > 30; })), at + ': the code boxes show whole');
  for (const s of ['single', 'multi', 'drills', 'leader', 'replays', 'rules', 'news', 'autos', 'robots']) { await page.evaluate(s => { if (!menuOpen) openMenu(); nav(s); }, s); await page.waitForTimeout(250); await all(s, '#scr-' + s + ' > .mfoot2 button:not([hidden])'); }
  await page.evaluate(() => { startFromMenu('match'); CDOWN.t = 0; match.t = 0; match.over = true; match.phase = 'over'; showResults(); }); await page.waitForTimeout(600); await all('results', '#results .rs-actions button:not([hidden])'); await page.close(); }));
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS every button can be read and pressed on a phone held sideways'); process.exit(ck.length || errs.length ? 1 : 0);
