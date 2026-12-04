// First-open game page (U27, luq: "have a page for when the site is originally opened, dont automatically go to rebuilt").
// A first visit (no saved game) shows two equal choices, REBUILT 2026 and REEFSCAPE 2025, before anything heavy loads (the
// main script and three.js never run behind it); keyboard, D-pad and pointer pick; the choice is saved (S.game) and the
// page reloads into that game; a returning visit goes straight to the saved game; links that name the game or force REBUILT
// (?game=, ?room, ?replay, ?rj, ?rh, ?serverRoom) never see it; automated browsers (the server-room host) never see it.
// Screenshots go to SHOTS (or dist/ui-review).   node tests/game_pick.mjs dist
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path'; import fs from 'node:fs';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const DIST = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const SHOTS = path.resolve(process.env.SHOTS || path.join(DIST, 'ui-review')); fs.mkdirSync(SHOTS, { recursive: true });
const URL0 = pathToFileURL(path.join(DIST, 'index.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [], out = {};
// screenshots are for people to look at, not checks: a SwiftShader capture that fails is noted, not a test failure
const shot = async (page, o) => { try { await page.screenshot(o); } catch (e) { console.log('note: no screenshot ' + path.basename(o.path) + ': ' + e.message.split('\n')[0]); } }; const ok = (c, m) => { if (!c) fails.push(m); };
async function ctxPage({ viewport = { width: 1440, height: 900 }, pickTest = true } = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
  await page.addInitScript(t => { window.__noDraw = true; if (t) window.__gamePickTest = true; }, pickTest);
  return { ctx, page };
}
const pickState = page => page.evaluate(() => { const g = document.getElementById('gamePick'), b = [...document.querySelectorAll('#gamePick .gp-choice')];
  return { flag: !!window.__gamePick, shown: !!g && !g.hidden && getComputedStyle(g).display !== 'none', main: typeof FM !== 'undefined', three: typeof THREE !== 'undefined',
    loaderShown: !!document.getElementById('loader') && getComputedStyle(document.getElementById('loader')).display !== 'none', focus: document.activeElement && document.activeElement.dataset.game,
    btns: b.map(e => { const r = e.getBoundingClientRect(); return { game: e.dataset.game, x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom, name: e.getAttribute('aria-labelledby').split(' ').map(i => document.getElementById(i).textContent).join(' ') }; }),
    vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth }; });
async function ready(page) { await page.waitForFunction(() => typeof FM !== 'undefined' && (window.__robotLoaded === true || window.__cadLoaded === true) && !document.getElementById('loader'), null, { timeout: 240000 }); }
const saved = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('drivetrainer5829') || '{}').game || null; } catch (e) { return 'ERR'; } });
async function shown(page, q = '') { await page.goto(URL0 + q, { waitUntil: 'commit', timeout: 120000 }); await page.waitForFunction(() => !!document.getElementById('loader'), null, { timeout: 60000 }); await page.waitForTimeout(300); return pickState(page); }
try {
  // ---- 1. a first visit: the page, before anything heavy; keyboard picks REEFSCAPE ----
  { const { ctx, page } = await ctxPage();
    const s = await shown(page); out.first = s;
    ok(s.flag && s.shown, 'first visit shows the game page ' + JSON.stringify(s));
    ok(!s.main && !s.three, 'nothing heavy behind it: no main script, no three.js ' + JSON.stringify({ main: s.main, three: s.three }));
    ok(!s.loaderShown, 'the loader is not shown under it');
    ok(s.btns.length === 2 && s.btns[0].game === 'rebuilt' && s.btns[1].game === 'reefscape', 'two choices, REBUILT then REEFSCAPE ' + JSON.stringify(s.btns.map(b => b.game)));
    ok(Math.abs(s.btns[0].w - s.btns[1].w) < 1 && Math.abs(s.btns[0].h - s.btns[1].h) < 1 && Math.abs(s.btns[0].y - s.btns[1].y) < 1, 'equal choices side by side at 1440 ' + JSON.stringify(s.btns));
    ok(s.btns.every(b => b.h >= 44 && b.right <= s.vw && b.bottom <= s.vh), 'touch-size choices inside the window');
    ok(s.btns[0].name === 'REBUILT FRC 2026' && s.btns[1].name === 'REEFSCAPE FRC 2025', 'accessible names ' + JSON.stringify(s.btns.map(b => b.name)));
    ok(!s.focus, 'neither choice is pre-selected (' + s.focus + ')');
    await shot(page, { path: path.join(SHOTS, 'game-pick-1440-idle.png') });
    await page.keyboard.press('ArrowRight'); ok(await page.evaluate(() => document.activeElement.dataset.game) === 'rebuilt', 'the first arrow key focuses the first choice');
    out.focusRing = await page.evaluate(() => { const b = document.activeElement, st = getComputedStyle(b); return { outline: st.outlineStyle, w: st.outlineWidth, bg: st.backgroundColor }; });
    ok(out.focusRing.outline !== 'none' && out.focusRing.bg === 'rgb(7, 95, 49)', 'visible focus: gold ring on the green card ' + JSON.stringify(out.focusRing));
    await shot(page, { path: path.join(SHOTS, 'game-pick-1440.png') });
    await page.keyboard.press('ArrowRight'); const f2 = await page.evaluate(() => document.activeElement.dataset.game);
    ok(f2 === 'reefscape', 'ArrowRight moves to REEFSCAPE (' + f2 + ')');
    await page.keyboard.press('ArrowRight'); ok(await page.evaluate(() => document.activeElement.dataset.game) === 'rebuilt', 'ArrowRight wraps');
    await page.keyboard.press('ArrowLeft');
    await Promise.all([page.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }), page.keyboard.press('Enter')]);
    await ready(page); const r = await page.evaluate(() => ({ fm: FM, flag: !!window.__gamePick, pick: !!document.getElementById('gamePick') && !document.getElementById('gamePick').hidden, q: location.search }));
    out.afterKeyboard = { ...r, saved: await saved(page) };
    ok(r.fm === 'reefscape' && !r.flag && !r.pick && out.afterKeyboard.saved === 'reefscape' && !/game=/.test(r.q), 'Enter on REEFSCAPE saves it and reloads into REEFSCAPE ' + JSON.stringify(out.afterKeyboard));
    // ---- 2. returning visit: straight to the saved game ----
    const s2 = await shown(page); out.returning = s2;
    ok(!s2.flag && !s2.shown, 'a returning visit skips the page ' + JSON.stringify({ flag: s2.flag, shown: s2.shown }));
    await ready(page); ok(await page.evaluate(() => FM) === 'reefscape', 'and plays the saved REEFSCAPE');
    await ctx.close(); }
  // ---- 3. the phone layout and a pointer choice of REBUILT ----
  { const { ctx, page } = await ctxPage({ viewport: { width: 375, height: 812 } });
    const s = await shown(page); out.phone = s;
    ok(s.shown && s.btns.length === 2 && s.btns[1].y >= s.btns[0].bottom - 0.5 && s.btns.every(b => b.x >= 15.5 && b.right <= 375 - 15.5 && b.h >= 44) && s.sw <= 375, 'phone: stacked, inside 16 px gutters, no sideways scroll ' + JSON.stringify(s.btns));
    await shot(page, { path: path.join(SHOTS, 'game-pick-375.png') });
    await Promise.all([page.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }), page.locator('#gamePick [data-game=rebuilt]').click()]);
    await ready(page); out.afterClick = { fm: await page.evaluate(() => FM), saved: await saved(page) };
    ok(out.afterClick.fm === 'rebuilt' && out.afterClick.saved === 'rebuilt', 'a tap on REBUILT saves it and loads REBUILT ' + JSON.stringify(out.afterClick));
    await ctx.close(); }
  // ---- 4. the controller: D-pad right, A ----
  { const { ctx, page } = await ctxPage();
    await page.addInitScript(() => { const st = { b: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] }; window.__pad = st;
      navigator.getGamepads = () => [{ id: 'test pad', connected: true, buttons: st.b, axes: st.axes, mapping: 'standard' }]; });
    const s = await shown(page); ok(s.shown, 'controller run shows the page');
    const press = async n => { await page.evaluate(n => { window.__pad.b[n].pressed = true; }, n); await page.waitForTimeout(120); await page.evaluate(n => { window.__pad.b[n].pressed = false; }, n).catch(() => {}); await page.waitForTimeout(120).catch(() => {}); }; // A navigates: the release may land on the new page
    await press(15); ok(await page.evaluate(() => document.activeElement.dataset.game) === 'rebuilt', 'first D-pad press focuses REBUILT');
    await press(15); out.padFocus = await page.evaluate(() => document.activeElement.dataset.game);
    ok(out.padFocus === 'reefscape', 'D-pad right moves to REEFSCAPE (' + out.padFocus + ')');
    await Promise.all([page.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }), press(0)]);
    await page.waitForFunction(() => typeof FM !== 'undefined', null, { timeout: 240000 }); out.pad = { fm: await page.evaluate(() => FM), saved: await saved(page) };
    ok(out.pad.saved === 'reefscape' && out.pad.fm === 'reefscape', 'A chooses REEFSCAPE ' + JSON.stringify(out.pad));
    await ctx.close(); }
  // ---- 5. links that name the game or force REBUILT, and automated browsers, never see it ----
  out.forced = {};
  for (const q of ['?game=rebuilt', '?game=reefscape', '?room=ABCD', '?replay=x', '?rj=1', '?rh=1', '?serverRoom=TEST1']) {
    const { ctx, page } = await ctxPage(); const s = await shown(page, q); out.forced[q] = { flag: s.flag, shown: s.shown };
    ok(!s.flag && !s.shown, q + ' skips the game page ' + JSON.stringify(out.forced[q])); await ctx.close(); }
  // a returning player whose saved settings predate the game switcher (no game key) keeps REBUILT, no page
  { const { ctx, page } = await ctxPage(); await page.addInitScript(() => { if (!sessionStorage.getItem('__s')) { localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, askedName: true, driverName: 'Old' })); sessionStorage.setItem('__s', '1'); } });
    const s = await shown(page); out.oldPlayer = { flag: s.flag, shown: s.shown }; ok(!s.flag && !s.shown, 'saved settings without a game choice skip the page (REBUILT, as before)'); await ctx.close(); }
  { const { ctx, page } = await ctxPage({ pickTest: false }); const s = await shown(page); out.webdriver = { flag: s.flag, shown: s.shown };
    ok(!s.flag && !s.shown, 'an automated browser (navigator.webdriver: tests, server-room host) skips it'); await ctx.close(); }
} catch (e) { fails.push('THREW ' + (e && e.stack || e)); }
await browser.close();
fs.writeFileSync(path.join(SHOTS, 'game-pick-results.json'), JSON.stringify({ out, fails, errs }, null, 2));
const pageErrs = errs.filter(e => !/ERR_ABORTED|net::/.test(e));
if (fails.length || pageErrs.length) { console.log('FAIL game_pick\n' + fails.join('\n') + (pageErrs.length ? '\nERRORS ' + pageErrs.join('\n') : '')); process.exit(1); }
console.log('PASS game_pick: first visit shows two equal choices before anything heavy loads (no main script, no three.js); keyboard, tap and D-pad choose and save; returning visits and ' + Object.keys(out.forced).length + ' forced links skip it; automated browsers skip it');
