// M4 game switcher (home "Change game" and Settings > Game): a new visitor lands on REBUILT; the home switcher reloads into
// REEFSCAPE and the choice is saved, so reopening the site keeps it (also on the loader before the main script runs);
// ?game= in the address still overrides it without changing the saved choice; Settings > Game switches back; the switcher
// is reachable by keyboard and controller, named for screen readers, and fits at 375 and 1440 px; the practice field stays
// a REBUILT option; "Play REBUILT online" on REEFSCAPE saves REBUILT too; and a build without the REEFSCAPE data plays
// REBUILT with no switcher. Screenshots go to the folder in SHOTS (or dist/ui-review).   node tests/game_switch.mjs dist
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';import fs from 'node:fs';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const DIST = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const SHOTS = path.resolve(process.env.SHOTS || path.join(DIST, 'ui-review'));fs.mkdirSync(SHOTS, { recursive: true });
const URL0 = pathToFileURL(path.join(DIST, 'index.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [], out = {};const ok = (c, m) => { if (!c) fails.push(m); };
async function ctxPage(seed, opt = {}) {
  const ctx = await browser.newContext({ viewport: opt.viewport || { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push('PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
  // seed the saved settings once (a reload keeps what the page saved); null = a new visitor
  await page.addInitScript(([s, noReef]) => { window.__noDraw = true; if (s && !sessionStorage.getItem('__seeded')) { localStorage.setItem('drivetrainer5829', JSON.stringify(s)); sessionStorage.setItem('__seeded', '1'); }
    if (noReef) Object.defineProperty(window, 'FIELDDATA_REEF', { get: () => undefined, set: () => {}, configurable: false }); }, [seed, !!opt.noReef]);
  return { ctx, page };
}
async function ready(page) { await page.waitForFunction(() => typeof FM !== 'undefined' && (window.__robotLoaded === true || window.__cadLoaded === true) && !document.getElementById('loader'), null, { timeout: 240000 }); }
async function go(page, q = '') { await page.goto(URL0 + q, { waitUntil: 'commit', timeout: 120000 }); const pre = await page.waitForFunction(() => document.getElementById('loader') ? (document.documentElement.dataset.game || 'none') : null, null, { timeout: 60000 }).then(h => h.jsonValue()); await ready(page); return pre; }
const state = page => page.evaluate(() => { let saved = {}; try { saved = JSON.parse(localStorage.getItem('drivetrainer5829') || '{}'); } catch (e) {}
  const b = document.getElementById('hGame'), r = b && b.getBoundingClientRect(), list = document.querySelector('#homeList').getBoundingClientRect(), hero = document.querySelector('.broadcast-hero');
  return { fm: FM, game: document.documentElement.dataset.game || null, saved: saved.game || null, field: S.field, q: location.search, season: document.querySelector('.home-season')?.textContent,
    sw: b ? { text: b.textContent.replace(/\s+/g, ' ').trim(), name: b.getAttribute('aria-label') || b.textContent.replace(/\s+/g, ' ').trim(), to: b.dataset.game, x: r.x, right: r.right, y: r.y, bottom: r.bottom, w: r.width, h: r.height, visible: !!b.offsetParent, listTop: list.y, heroBottom: hero.getBoundingClientRect().bottom } : null }; });
async function reloadBy(page, fn) { await Promise.all([page.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }), fn()]); const pre = await page.waitForFunction(() => document.getElementById('loader') ? (document.documentElement.dataset.game || 'none') : null, null, { timeout: 60000 }).then(h => h.jsonValue()); await ready(page); return pre; }
const openHome = page => page.evaluate(() => { if (!menuOpen) openMenu(); nav('home', false); menuStarted = false; openMenu(); });
try {
  // ---- 1. a new visitor: REBUILT, with the switcher offering REEFSCAPE ----
  { const { ctx, page } = await ctxPage(null); await go(page); await openHome(page); const s = await state(page); out.newVisitor = s;
    ok(s.fm === 'rebuilt' && s.game === null && s.saved === null && s.season === 'REBUILT / 2026', 'new visitor lands on REBUILT ' + JSON.stringify(s));
    ok(s.sw && s.sw.visible && s.sw.to === 'reefscape' && /Switch to/.test(s.sw.text) && /REEFSCAPE 2025/.test(s.sw.text), 'home switcher offers REEFSCAPE 2025 ' + JSON.stringify(s.sw));
    ok(s.sw && /^Switch to REEFSCAPE 2025/.test(s.sw.name || ''), 'accessible name starts with the visible words: ' + (s.sw && s.sw.name));
    // ---- keyboard: up from Singleplayer reaches the switcher, Enter switches (reload) ----
    await page.locator('#homeList [data-nav=solo]').focus(); await page.keyboard.press('ArrowUp');
    out.kbFocus = await page.evaluate(() => document.activeElement && document.activeElement.id);
    ok(out.kbFocus === 'hGame', 'ArrowUp from Singleplayer focuses the switcher (' + out.kbFocus + ')');
    out.kbDown = await page.evaluate(() => { mMove(0, 1); return document.activeElement && document.activeElement.dataset.nav; });
    ok(out.kbDown === 'solo' || out.kbDown === 'multiplayer' || out.kbDown === 'robot', 'ArrowDown from the switcher returns to the play choices (' + out.kbDown + ')');
    await page.evaluate(() => document.getElementById('hGame').focus());
    const pre = await reloadBy(page, () => page.keyboard.press('Enter')); const r = await state(page); out.afterEnter = { pre, ...r, sw: r.sw && r.sw.to };
    ok(r.fm === 'reefscape' && r.game === 'reefscape' && r.saved === 'reefscape' && !/game=/.test(r.q), 'Enter on the switcher reloads into REEFSCAPE and saves it ' + JSON.stringify(out.afterEnter));
    ok(pre === 'reefscape', 'the loader is REEFSCAPE before the main script (saved game) ' + pre);
    // ---- reopening the site keeps it ----
    const pre2 = await go(page); const r2 = await state(page); out.reopen = { pre: pre2, fm: r2.fm, saved: r2.saved };
    ok(r2.fm === 'reefscape' && pre2 === 'reefscape', 'reopening the site keeps REEFSCAPE ' + JSON.stringify(out.reopen));
    // ---- ?game=rebuilt overrides without changing the saved choice ----
    await go(page, '?game=rebuilt'); const r3 = await state(page); out.override = { fm: r3.fm, saved: r3.saved, sw: r3.sw && r3.sw.to };
    ok(r3.fm === 'rebuilt' && r3.saved === 'reefscape' && r3.sw && r3.sw.to === 'reefscape', '?game=rebuilt overrides the saved REEFSCAPE (saved stays) ' + JSON.stringify(out.override));
    // ---- controller: on REEFSCAPE, D-pad up to the switcher then A switches back to REBUILT ----
    await go(page); await openHome(page);
    await page.evaluate(() => { document.querySelector('#homeList [data-nav=solo]').focus(); menuPad(i => i === 12); });
    out.padFocus = await page.evaluate(() => document.activeElement && document.activeElement.id);
    ok(out.padFocus === 'hGame', 'D-pad up reaches the switcher (' + out.padFocus + ')');
    await reloadBy(page, () => page.evaluate(() => menuPad(i => i === 0))); const r4 = await state(page); out.pad = { fm: r4.fm, saved: r4.saved };
    ok(r4.fm === 'rebuilt' && r4.saved === 'rebuilt', 'controller A on the switcher goes back to REBUILT ' + JSON.stringify(out.pad));
    // ---- Settings > Game ----
    await page.evaluate(() => { openSettings(); setTab = 'general'; buildSettings(); });
    out.setRow = await page.evaluate(() => { const e = document.getElementById('f-game'); return e && e.querySelector('span').textContent; });
    ok(out.setRow === 'REBUILT 2026', 'Settings > Game shows REBUILT 2026 (' + out.setRow + ')');
    await reloadBy(page, () => page.locator('#f-game [data-d="1"]').first().click()); const r5 = await state(page); out.settings = { fm: r5.fm, saved: r5.saved };
    ok(r5.fm === 'reefscape' && r5.saved === 'reefscape', 'Settings > Game switches to REEFSCAPE ' + JSON.stringify(out.settings));
    await page.evaluate(() => { openSettings(); setTab = 'general'; buildSettings(); }); out.setRowReef = await page.evaluate(() => { const e = document.getElementById('f-game'); return e && e.querySelector('span').textContent; });
    ok(out.setRowReef === 'REEFSCAPE 2025', 'and shows REEFSCAPE 2025 there (' + out.setRowReef + ')');
    out.resetKeeps = await page.evaluate(() => { document.getElementById('defaults').click(); return JSON.parse(localStorage.getItem('drivetrainer5829')).game; });
    ok(out.resetKeeps === 'reefscape', 'Reset to defaults keeps the game (' + out.resetKeeps + ')');
    await page.evaluate(() => closeSettings());
    // ---- "Play REBUILT online" on REEFSCAPE saves REBUILT ----
    await page.evaluate(() => { nav('multiplayer'); nav('online-menu'); });
    const link = await page.evaluate(() => { const a = [...document.querySelectorAll('a.reef-online-link')].find(x => x.offsetParent) || document.querySelector('a.reef-online-link'); return a ? a.textContent : null; });
    ok(link === 'Play REBUILT online', 'REEFSCAPE online screen has the Play REBUILT online link (' + link + ')');
    await reloadBy(page, () => page.evaluate(() => { const a = [...document.querySelectorAll('a.reef-online-link')].find(x => x.offsetParent) || document.querySelector('a.reef-online-link'); a.click(); }));
    const r6 = await state(page); out.onlineLink = { fm: r6.fm, saved: r6.saved }; ok(r6.fm === 'rebuilt' && r6.saved === 'rebuilt', 'Play REBUILT online opens and saves REBUILT ' + JSON.stringify(out.onlineLink));
    await ctx.close(); }
  // ---- 2. layout at 375 and 1440 px (both games), with screenshots ----
  for (const [w, h] of [[375, 812], [1440, 900]]) for (const game of ['rebuilt', 'reefscape']) {
    const { ctx, page } = await ctxPage({ _v: 3, robot: '5829', field: 'rebuilt', askedName: true, driverName: 'Driver', game, reefRobot: '9128r' }, { viewport: { width: w, height: h } });
    await go(page); await openHome(page); await page.waitForTimeout(300); const s = await state(page); out['layout' + w + game] = s.sw;
    ok(s.fm === game && s.sw && s.sw.visible && s.sw.x >= 16 - 0.5 && s.sw.right <= w - 16 + 0.5 && s.sw.bottom <= s.sw.listTop && s.sw.h >= 40, `switcher fits at ${w} px on ${game} (inside the 16 px gutters, above the menu, 40 px tall) ` + JSON.stringify(s.sw));
    const over = await page.evaluate(() => { const b = document.getElementById('hGame'); return b.scrollWidth <= b.clientWidth + 1; }); ok(over, `switcher label fits its button at ${w} px`);
    await page.screenshot({ path: path.join(SHOTS, `switcher-home-${w}-${game}.png`) }); await ctx.close(); }
  // ---- 3. the practice field stays a REBUILT option ----
  { const { ctx, page } = await ctxPage({ _v: 3, robot: 'mk5n', field: 'practice', askedName: true, game: 'rebuilt' }); await go(page); const s = await state(page); out.practice = { fm: s.fm, sw: s.sw && s.sw.to };
    ok(s.fm === 'practice' && s.sw && s.sw.to === 'reefscape', 'practice field still opens (REBUILT game) with the switcher ' + JSON.stringify(out.practice));
    await openHome(page); await reloadBy(page, () => page.click('#hGame')); const s2 = await state(page); ok(s2.fm === 'reefscape' && s2.field === 'practice', 'switching from the practice field opens REEFSCAPE (the field option kept) ' + JSON.stringify([s2.fm, s2.field]));
    await openHome(page); await reloadBy(page, () => page.click('#hGame')); const s3 = await state(page); ok(s3.fm === 'practice', 'and switching back returns to the practice field (' + s3.fm + ')'); await ctx.close(); }
  // ---- 4. a build without the REEFSCAPE data plays REBUILT, with no switcher ----
  { const { ctx, page } = await ctxPage({ _v: 3, robot: '5829', field: 'rebuilt', askedName: true, game: 'reefscape' }, { noReef: true }); const pre = await go(page, '?game=reefscape'); await openHome(page);
    const s = await state(page); const set = await page.evaluate(() => { openSettings(); setTab = 'general'; buildSettings(); const r = { gameRow: !!document.getElementById('f-game') }; closeSettings(); return r; });
    out.noReef = { pre, fm: s.fm, game: s.game, sw: !!s.sw, season: s.season, ...set };
    ok(s.fm === 'rebuilt' && s.game === null && !s.sw && !set.gameRow && s.season === 'REBUILT / 2026', 'no REEFSCAPE data: REBUILT, no switcher, no Game row ' + JSON.stringify(out.noReef)); await ctx.close(); }
} catch (e) { fails.push('threw: ' + (e && e.stack || e)); }
console.log(JSON.stringify(out));
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? 'FAIL' : 'PASS', 'game_switch ERRORS', JSON.stringify(errs));
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
