// REEFSCAPE (FRC 2025) labels: a ?game=reefscape page says REEFSCAPE / 2025 everywhere a player reads the game's name
// (loader, home, menus, start picker, Settings, help, the arena's broadcast screens) and shows an honest "not in
// REEFSCAPE yet" state for REBUILT-only features (online play, drills). The same page without ?game must read exactly as
// before (2026 REBUILT), and a practice-field page keeps its practice wording. Also reports (not judged, not an FPS claim)
// the time each page takes to finish loading and the median cost of rebuilding the Settings panel.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
// fileURLToPath, not URL.pathname: on Windows .pathname gives '/C:/...', which route.fulfill then opens as 'C:\C:\...'
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const pageUrl = q => pathToFileURL(join(dir, 'index.html')).href + q;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const perf = {};

// Honest mentions of REBUILT that a REEFSCAPE page may show (e.g. "Play REBUILT online"). Anything else matching
// /REBUILT/i on a checked REEFSCAPE screen is a leftover REBUILT label and fails the test.
const ALLOWED_REBUILT = ['Play REBUILT online', 'REBUILT only', 'REBUILT robots', 'on REBUILT', 'for REBUILT', 'REBUILT drills', 'REBUILT field for now',
  'Switch to REBUILT 2026'];   // M4: the home game switcher offers the other game (tests/game_switch.mjs)
const leftovers = text => { let t = String(text || '').replace(/\s+/g, ' '); /* allowed phrases may wrap or sit in separate flex items */ for (const a of ALLOWED_REBUILT) t = t.split(a).join(' '); const out = [];
  const re = /REBUILT/gi; let m; while ((m = re.exec(t))) out.push(t.slice(Math.max(0, m.index - 30), m.index + 37).replace(/\s+/g, ' ')); return out; };

async function newPage(seed, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 1280, height: 800 } });
  page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(f => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: 'mk5n', _v: 3, field: f, alliance: 'blue', station: 2, askedName: true })); }, seed || 'rebuilt');
  // record every string drawn on the arena screens' overlay canvas (ovC, a global of the main script, looked up per call)
  await page.addInitScript(() => {
    window.__ovText = new Set();
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { try { if (typeof ovC !== 'undefined' && this.canvas === ovC) window.__ovText.add(String(t)); } catch (e) {} return fill.call(this, t, ...a); };
    // text of an element as rendered: skips descendants that CSS hides (display:none / visibility:hidden), even when the
    // element itself is not rendered (then innerText would fall back to textContent and show hidden siblings too)
    window.__visText = el => { if (!el) return null; if (el.getClientRects().length) return el.innerText;
      let s = ''; const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) s += c.data; else if (c.nodeType === 1) { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue; walk(c); } } };
      walk(el); return s; };
  });
  return page;
}
const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// loader, read right after the document starts parsing (before the main script can change anything)
const loaderState = page => page.evaluate(() => { const L = document.getElementById('loader'); if (!L) return null; const v = window.__visText;
  return { game: document.documentElement.dataset.game ?? null, header: v(L.querySelector('.loader-header')), word: v(L.querySelector('.ld-word .o')), footer: v(L.querySelector('.loader-footer')), all: v(L) }; });
async function open(q, seed) {
  const page = await newPage(seed); const t0 = Date.now();
  await page.goto(pageUrl(q), { waitUntil: 'commit', timeout: 120000 });
  await page.waitForSelector('#loader .ld-word', { state: 'attached', timeout: 60000 });
  const loader = await loaderState(page);
  // a practice-field page has no CAD field map, so FMAP.ready never becomes true there: wait for it only on CAD fields
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && (FM === 'practice' || FMAP.ready), null, { timeout: 200000 });
  const loadMs = Date.now() - t0;
  return { page, loader, loadMs };
}
// the menu screen helpers all run inside the page
const showScreen = (page, scr) => page.evaluate(s => { if (!menuOpen) openMenu(); nav(s, false); const el = document.getElementById('scr-' + s); return el ? window.__visText(el) : null; }, scr);
// #drawer fades in (opacity/visibility transition, ~0.16 s); innerText of a visibility:hidden drawer is '', so wait
// until it is visible before reading (a timeout leaves the text empty and the assertions below then fail loudly)
const settingsText = async page => { await page.evaluate(() => openSettings('general'));
  await page.waitForFunction(() => { const d = document.getElementById('drawer'); return !!d && getComputedStyle(d).visibility === 'visible'; }, null, { timeout: 10000 }).catch(() => {});
  return page.evaluate(() => { const b = document.getElementById('setBody');
  const opts = [...b.querySelectorAll('option')].filter(o => !o.hidden && !o.disabled).map(o => o.textContent).join(' | ');
  const d = document.getElementById('drawer'); return { body: window.__visText(b) + ' | ' + opts, drawer: window.__visText(d || b) + ' | ' + opts }; }); };
const helpText = page => page.evaluate(() => { openHelp(); const r = { sub: window.__visText(document.getElementById('helpSub')), all: window.__visText(document.getElementById('help')) }; closeHelp(); return r; });
// draw the overlay for about a second with the menu closed, then once more on demand (the screens may be off-camera)
const overlayText = async page => { await page.evaluate(() => { if (menuOpen) closeMenu(); });
  await page.waitForTimeout(1200);
  return page.evaluate(() => { try { drawLowerThird(); drawOverlay(); } catch (e) { return { err: e.message, t: [...window.__ovText] }; } return { t: [...window.__ovText] }; }); };
// median ms of 20 buildSettings() calls with the general tab open
const settingsCost = page => page.evaluate(() => { openSettings('general'); const ms = [];
  for (let i = 0; i < 20; i++) { const t0 = performance.now(); buildSettings(); ms.push(performance.now() - t0); }
  closeSettings(); ms.sort((a, b) => a - b); return +((ms[9] + ms[10]) / 2).toFixed(2); });
// roomsPublish(true) as a public host; returns the URLs it fetched (fetch is spied, nothing leaves the page)
const publishCalls = page => page.evaluate(() => { const calls = [], real = window.fetch, saved = { role: ONL.role, code: ONL.code, sig: ROOMS.sig, pubT: ROOMS.pubT, listed: ROOMS.listed };
  window.fetch = function (u) { calls.push(String(u && u.url || u)); return Promise.reject(new Error('blocked by test')); };
  let err = null; try { ONL.role = 'host'; ONL.code = 'ZZTEST'; roomsPublish(true); } catch (e) { err = e.message; }
  finally { Object.assign(ONL, { role: saved.role, code: saved.code }); Object.assign(ROOMS, { sig: saved.sig, pubT: saved.pubT, listed: saved.listed }); window.fetch = real; }
  return { calls, err }; });

// ---------------------------------------------------------------- 1. REEFSCAPE page
{
  const { page, loader, loadMs } = await open('?game=reefscape');
  perf.reefscape = { loadMs };
  const scan = {};
  // (a) loader before the main script
  ok(loader, 'REEFSCAPE loader present right after commit');
  if (loader) {
    ok(loader.game === 'reefscape', 'loader: html[data-game] is reefscape before the main script (' + loader.game + ')');
    ok(/2025 REEFSCAPE/.test(loader.header) && !/REBUILT/i.test(loader.header), 'loader header says 2025 REEFSCAPE, no REBUILT: ' + JSON.stringify(norm(loader.header)));
    ok(norm(loader.word).toUpperCase() === 'REEFSCAPE', 'loader word is REEFSCAPE: ' + JSON.stringify(norm(loader.word)));
    ok(/2025/.test(loader.footer), 'loader footer says 2025: ' + JSON.stringify(norm(loader.footer)));
    scan.loader = loader.all;
  }
  // (b) the authoritative flag agrees after loading
  ok(await page.evaluate(() => FM === 'reefscape' && document.documentElement.dataset.game === 'reefscape'), 'REEFSCAPE: FM and html[data-game] are reefscape after load');
  // (c) home and menu headers
  const home = await page.evaluate(() => { if (!menuOpen) openMenu(); nav('home', false);
    return { season: window.__visText(document.querySelector('.home-season')), bars: [...document.querySelectorAll('#menu .mbar>span')].map(s => window.__visText(s)), all: window.__visText(document.getElementById('scr-home')) }; });
  ok(norm(home.season) === 'REEFSCAPE / 2025', 'home season reads REEFSCAPE / 2025: ' + JSON.stringify(home.season));
  const badBars = home.bars.map(norm).filter(b => b !== '2025 Reefscape');
  ok(home.bars.length > 0 && badBars.length === 0, 'every menu header reads 2025 Reefscape: ' + JSON.stringify([...new Set(badBars)]));
  scan.home = home.all;
  // (d) Singleplayer start picker: the 2025 field map (U31, custom start on the ROBOT STARTING LINE); the starting line
  //     rule; dragging moves the REEFSCAPE spot (S.reefStart) and never REBUILT's S.start
  scan.single = await showScreen(page, 'single');
  await page.waitForTimeout(100);
  const sp = await page.evaluate(() => { const cv = document.getElementById('startMap'), before = JSON.stringify(S.start ?? null);
    const r = cv.getBoundingClientRect(), x = r.left + Math.max(1, r.width / 2), y = r.top + Math.max(1, r.height / 2);
    for (const t of ['pointerdown', 'pointermove', 'pointerup']) cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true, button: 0, buttons: t === 'pointerup' ? 0 : 1 }));
    return { title: window.__visText(document.querySelector('#startPicker .widget-title span')), mapShown: !cv.hidden && !!cv.getClientRects().length && getComputedStyle(cv).display !== 'none', reefSpot: S.reefStart && S.reefStart.y,
      rule: window.__visText(document.getElementById('startRule')), same: before === JSON.stringify(S.start ?? null) }; });
  ok(norm(sp.title).toUpperCase() === '2025 REEFSCAPE', 'start picker title is 2025 REEFSCAPE: ' + JSON.stringify(sp.title));
  ok(sp.mapShown && typeof sp.reefSpot === 'number', 'the REEFSCAPE start map is shown and a drag sets the REEFSCAPE spot (U31) ' + JSON.stringify({ shown: sp.mapShown, y: sp.reefSpot }));
  ok(/STARTING LINE/i.test(sp.rule), 'start rule mentions the STARTING LINE: ' + JSON.stringify(norm(sp.rule)));
  ok(sp.same, 'pointer on the start map leaves REBUILT S.start unchanged');
  // (e) Settings
  const set = await settingsText(page);
  ok(/REEFSCAPE 2025/.test(set.body), 'Settings shows REEFSCAPE 2025');
  ok(!/Fuel on the field/.test(set.body) && !/REBUILT 2026/.test(set.body), 'Settings has no REBUILT field or fuel options');
  scan.settings = set.drawer;
  perf.reefscape.settingsMedianMs = await settingsCost(page);
  // (f) help
  const help = await helpText(page);
  ok(/official 2025 REEFSCAPE field/.test(help.sub) && !/generic practice field/.test(help.sub), 'help says the official 2025 REEFSCAPE field: ' + JSON.stringify(norm(help.sub)));
  scan.help = help.all;
  // (h) more screens; (i) online
  scan.rules = await showScreen(page, 'rules');
  scan.drills = await showScreen(page, 'drills');
  scan.online = await showScreen(page, 'online');
  ok(/REEFSCAPE online is coming/.test(scan.online || ''), 'online screen says REEFSCAPE online is coming');
  const pub = await publishCalls(page);
  ok(pub.calls.length === 0, 'roomsPublish(true) makes no request on REEFSCAPE: ' + JSON.stringify(pub));
  for (const [k, t] of Object.entries(scan)) { ok(t != null, 'screen ' + k + ' found'); const l = leftovers(t); ok(!l.length, 'REBUILT left on the REEFSCAPE ' + k + ' screen: ' + JSON.stringify(l)); }
  // (g) the arena's broadcast overlay
  const ov = await overlayText(page);
  ok(!ov.err, 'REEFSCAPE overlay draws: ' + ov.err);
  ok(ov.t.includes('REEFSCAPE') && ov.t.includes('FIRST 2025'), 'overlay shows REEFSCAPE and FIRST 2025: ' + JSON.stringify(ov.t));
  ok(!ov.t.some(s => /REBUILT/i.test(s)) && !ov.t.includes('FIRST 2026'), 'overlay has no REBUILT / FIRST 2026: ' + JSON.stringify(ov.t.filter(s => /REBUILT|2026/i.test(s))));
  await page.close();
}

// (j) the loader word fits on a phone and a desktop
perf.loaderFit = {};
for (const vp of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
  const page = await newPage('rebuilt', vp);
  await page.goto(pageUrl('?game=reefscape'), { waitUntil: 'commit', timeout: 120000 });
  await page.waitForSelector('#loader .ld-word', { state: 'attached', timeout: 60000 });
  const fit = await page.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
    const o = document.querySelector('#loader .ld-word .o'), box = document.querySelector('#loader .ld-in'); if (!o || !box) return null;
    // .o is an inline span (its scrollWidth is always 0): measure its box, and the block .ld-word's overflow width
    const w = document.querySelector('#loader .ld-word');
    // the full loader is measured: once the menu works it docks into a strip without the word (P61), and comes back whole
    // when play is started before loading is done
    document.getElementById('loader').classList.remove('dock');
    return { word: Math.ceil(Math.max(o.getBoundingClientRect().width, w ? w.scrollWidth : 0)), box: box.clientWidth, shown: !!o.getClientRects().length }; });
  perf.loaderFit[vp.width] = fit;
  ok(fit && fit.shown && fit.word > 0 && fit.word <= fit.box, `REEFSCAPE loader word fits at ${vp.width}x${vp.height}: ` + JSON.stringify(fit));
  await page.close();
}

// ---------------------------------------------------------------- 2. REBUILT page, unchanged
{
  const { page, loader, loadMs } = await open('');
  perf.rebuilt = { loadMs };
  ok(loader, 'REBUILT loader present right after commit');
  if (loader) {
    ok(loader.game === null, 'REBUILT: no data-game on the loader (' + loader.game + ')');
    ok(/2026 REBUILT/.test(loader.header) && !/REEFSCAPE|2025/.test(loader.header), 'REBUILT loader header says 2026 REBUILT: ' + JSON.stringify(norm(loader.header)));
    ok(norm(loader.word).toUpperCase() === 'REBUILT', 'REBUILT loader word: ' + JSON.stringify(norm(loader.word)));
    ok(/Drive Trainer · 2026/.test(loader.footer) && !/2025/.test(loader.footer), 'REBUILT loader footer: ' + JSON.stringify(norm(loader.footer)));
  }
  const R = await page.evaluate(() => { if (!menuOpen) openMenu(); nav('home', false);
    const r = { fm: FM, game: document.documentElement.dataset.game ?? null, season: window.__visText(document.querySelector('.home-season')),
      bars: [...document.querySelectorAll('#menu .mbar>span')].map(s => window.__visText(s)), lbNote: !!document.getElementById('lbReefNote'),
      spMatch: window.__visText(document.querySelector('#spMode [data-m=match]')) };
    nav('single', false); r.title = window.__visText(document.querySelector('#startPicker .widget-title span'));
    r.mapShown = !!document.getElementById('startMap').getClientRects().length; return r; });
  ok(R.fm === 'rebuilt' && R.game === null, 'REBUILT page has no data-game after load ' + JSON.stringify({ fm: R.fm, game: R.game }));
  ok(norm(R.season) === 'REBUILT / 2026', 'REBUILT home season: ' + JSON.stringify(R.season));
  const bad = R.bars.map(norm).filter(b => b !== '2026 Rebuilt');
  ok(R.bars.length > 0 && !bad.length, 'REBUILT menu headers read 2026 Rebuilt: ' + JSON.stringify([...new Set(bad)]));
  ok(norm(R.title) === '2026 REBUILT', 'REBUILT start picker title: ' + JSON.stringify(R.title));
  ok(R.mapShown, 'REBUILT start map still shown');
  // src/singleplayer-labels.js has always relabelled "Practice match" to "Singleplayer" on screen, so this is the old text
  ok(norm(R.spMatch) === 'Singleplayer · 2:40', 'REBUILT practice match button: ' + JSON.stringify(R.spMatch));
  ok(!R.lbNote, 'no #lbReefNote on REBUILT');
  const set = await settingsText(page);
  ok(set.body.includes('REBUILT 2026 (official CAD)') && set.body.includes('Fuel on the field (REBUILT)'), 'REBUILT Settings keep the field and fuel options');
  ok(!/REEFSCAPE/.test(set.body), 'REBUILT Settings do not mention REEFSCAPE');
  perf.rebuilt.settingsMedianMs = await settingsCost(page);
  const help = await helpText(page);
  ok(/official 2026 REBUILT field/.test(help.sub), 'REBUILT help text: ' + JSON.stringify(norm(help.sub)));
  // control for the REEFSCAPE no-publish check: the same call on REBUILT does publish
  const pub = await publishCalls(page);
  ok(pub.calls.some(u => u.includes('/api/rooms')), 'REBUILT roomsPublish(true) still publishes (spy works): ' + JSON.stringify(pub));
  const ov = await overlayText(page);
  ok(!ov.err, 'REBUILT overlay draws: ' + ov.err);
  ok(!ov.t.includes('REEFSCAPE') && !ov.t.includes('FIRST 2025'), 'REBUILT overlay has no REEFSCAPE tab or FIRST 2025: ' + JSON.stringify(ov.t.filter(s => /REEFSCAPE|2025/.test(s))));
  await page.close();
}

// ---------------------------------------------------------------- 3. practice field page, unchanged
{
  const { page, loadMs } = await open('', 'practice');
  perf.practice = { loadMs };
  ok(await page.evaluate(() => FM === 'practice' && document.documentElement.dataset.game === undefined), 'practice page: FM practice, no data-game');
  const help = await helpText(page);
  ok(/generic practice field/.test(help.sub), 'practice help text: ' + JSON.stringify(norm(help.sub)));
  const ov = await overlayText(page);
  ok(!ov.err, 'practice overlay draws: ' + ov.err);
  ok(ov.t.includes('FIRST 2026'), 'practice overlay keeps FIRST 2026: ' + JSON.stringify(ov.t.slice(0, 12)));
  await page.close();
}

// load time is wall-clock from navigation to robot/CAD + collision maps ready (SwiftShader, not an FPS figure)
console.log(JSON.stringify({ perf }));
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? 'FAIL' : 'PASS', 'ERRORS', JSON.stringify(errs));
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
