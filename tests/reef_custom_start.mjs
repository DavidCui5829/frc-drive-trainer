// REEFSCAPE custom starting position (U31, luq: "the person should still be able to choose a custom starting position").
// The Practice setup's Field card shows the 2025 field map; dragging on it moves the robot along its ROBOT STARTING LINE,
// J / L (and the wheel) turn it, the arrow keys nudge it; the robot always stays centred on the line, so its BUMPERS overlap
// it (2025 manual G303 D) whatever the heading; the spot is saved (S.reefStart), survives a reload, and every reset and match
// start uses it (deterministic); a station button puts it back on that station's spot; red mirrors it; REBUILT's S.start is
// not touched.   node tests/reef_custom_start.mjs dist
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path'; import fs from 'node:fs';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const DIST = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const SHOTS = path.resolve(process.env.SHOTS || path.join(DIST, 'ui-review')); fs.mkdirSync(SHOTS, { recursive: true });
const URL0 = pathToFileURL(path.join(DIST, 'index.html')).href;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [], out = {}; const ok = (c, m) => { if (!c) fails.push(m); };
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage(); page.on('pageerror', e => errs.push('PAGE: ' + e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, game: 'reefscape', askedName: true, driverName: 'Driver', alliance: 'blue', station: 2, start: { y: 2.0, th: 30, x: null, free: false, under: false } })); sessionStorage.setItem('__seeded', '1'); } });
const ready = () => page.waitForFunction(() => typeof FM !== 'undefined' && (window.__robotLoaded === true || window.__cadLoaded === true) && !document.getElementById('loader'), null, { timeout: 240000 });
const pose = () => page.evaluate(() => { const lx = REEF.lineX(S.alliance === 'red' ? 'red' : 'blue'), ex = Math.abs(player.hx * Math.cos(player.th)) + Math.abs(player.hy * Math.sin(player.th));
  return { x: player.x, y: player.y, th: player.th, lx, ex, overlap: player.x - ex < lx && player.x + ex > lx, cfg: S.reefStart || null, rebuiltStart: S.start, station: S.station, alliance: S.alliance }; });
try {
  await page.goto(URL0, { waitUntil: 'commit', timeout: 120000 }); await ready();
  ok(await page.evaluate(() => FM) === 'reefscape', 'REEFSCAPE page');
  await page.evaluate(() => { if (!menuOpen) openMenu(); nav('home', false); nav('single'); });
  await page.waitForTimeout(300);
  const map = await page.evaluate(() => { const c = document.getElementById('startMap'), r = c.getBoundingClientRect(); return { visible: !!c.offsetParent && getComputedStyle(c).display !== 'none', x: r.x, y: r.y, w: r.width, h: r.height, rule: document.getElementById('startRule').textContent, hint: !!document.getElementById('placementHint') && !!document.getElementById('placementHint').offsetParent, ratio: r.height / r.width, fieldRatio: REEF.W / REEF.L }; });
  out.map = map;
  ok(map.visible && map.w > 100 && Math.abs(map.ratio - map.fieldRatio) < 0.02, 'the 2025 field map is on the Practice setup ' + JSON.stringify(map));
  ok(/ROBOT STARTING LINE/.test(map.rule) && /station 2/.test(map.rule) && /facing your REEF/.test(map.rule), 'rule line: on the line, station 2 spot, facing the REEF (' + map.rule + ')');
  ok(map.hint, 'drag / J L hint shown');
  await page.evaluate(() => { S.spMode = 'free'; mode = 'free'; spawnPlayer(); });
  const p0 = await pose(); out.default = p0;
  ok(Math.abs(p0.x - p0.lx) < 1e-6 && Math.abs(p0.y - (await page.evaluate(() => REEF.ds.blue[1]))) < 1e-6 && p0.overlap, 'default: station 2 spot, centred on the line ' + JSON.stringify(p0));
  // ---- drag on the map: the spot moves along the line ----
  const tY = map.y + map.h * 0.25, tX = map.x + map.w * 0.3;
  await page.mouse.move(tX, map.y + map.h / 2); await page.mouse.down(); await page.mouse.move(tX, tY, { steps: 4 }); await page.mouse.up();
  const p1 = await pose(); out.drag = p1;
  const wantY = await page.evaluate(f => REEF.W * (1 - f), 0.25);
  ok(p1.cfg && Math.abs(p1.cfg.y - wantY) < 0.05 && Math.abs(p1.y - wantY) < 0.05 && Math.abs(p1.x - p1.lx) < 1e-6 && p1.overlap, 'drag puts the robot at the dragged spot on the line ' + JSON.stringify({ wantY, p1 }));
  // ---- J turns it (held), still overlapping the line ----
  await page.locator('#startMap').focus(); await page.keyboard.down('j'); await page.waitForTimeout(400); await page.keyboard.up('j'); await page.waitForTimeout(100);
  const p2 = await pose(); out.turn = p2;
  ok(p2.cfg && p2.cfg.th != null && Math.abs(p2.cfg.th - 180) > 5 && Math.abs(p2.x - p2.lx) < 1e-6 && p2.overlap, 'J turns it; bumpers still overlap the line ' + JSON.stringify(p2));
  // ---- arrow keys nudge it (placement mode, as REBUILT) ----
  await page.keyboard.press('ArrowUp'); const p3 = await pose(); out.nudge = p3;
  ok(p3.cfg.y > p2.cfg.y + 0.05, 'ArrowUp moves it along the line (' + p2.cfg.y + ' -> ' + p3.cfg.y + ')');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(SHOTS, 'reef-custom-start-1440.png') });
  // ---- deterministic: reset and a practice match start use it; same pose every time ----
  const resets = await page.evaluate(() => { const r = []; for (let i = 0; i < 3; i++) { player.x += 1; player.y -= 0.5; player.th += 1; resetAll(); r.push([player.x, player.y, player.th]); } return r; });
  ok(resets.every(r => r.every((v, i) => Math.abs(v - [p3.x, p3.y, p3.th][i]) < 1e-9)), 'every reset puts it back on the custom spot ' + JSON.stringify({ resets, p3 }));
  // ---- REBUILT's start is untouched ----
  ok(p3.rebuiltStart && p3.rebuiltStart.y === 2.0 && p3.rebuiltStart.th === 30, 'REBUILT S.start unchanged ' + JSON.stringify(p3.rebuiltStart));
  // ---- saved: a reload keeps and applies it ----
  await page.reload({ waitUntil: 'commit' }); await ready();
  await page.evaluate(() => { mode = 'free'; spawnPlayer(); });
  const p4 = await pose(); out.reload = p4;
  ok(p4.cfg && Math.abs(p4.cfg.y - p3.cfg.y) < 1e-9 && Math.abs(p4.cfg.th - p3.cfg.th) < 1e-9 && Math.abs(p4.x - p3.x) < 1e-9 && Math.abs(p4.y - p3.y) < 1e-9 && Math.abs(p4.th - p3.th) < 1e-9, 'saved and applied after a reload ' + JSON.stringify({ p3, p4 }));
  // ---- a practice match starts there ----
  await page.evaluate(() => { if (!menuOpen) openMenu(); nav('home', false); nav('single'); S.spMode = 'match'; });
  await page.evaluate(() => document.getElementById('spGo').click()); await page.waitForTimeout(500);
  const p5 = await pose(); out.match = p5;
  ok(Math.abs(p5.x - p3.x) < 1e-6 && Math.abs(p5.y - p3.y) < 1e-6 && Math.abs(p5.th - p3.th) < 1e-6, 'a practice match starts on the custom spot ' + JSON.stringify(p5));
  // ---- red mirrors it ----
  await page.evaluate(() => { if (typeof endMatch === 'function' && match.on) endMatch(); S.alliance = 'red'; mode = 'free'; match.on = false; spawnPlayer(); });
  const p6 = await pose(); out.red = p6;
  ok(Math.abs(p6.y - (await page.evaluate(() => REEF.W)) + p3.y) < 1e-6 && Math.abs(p6.x - p6.lx) < 1e-6 && p6.overlap, 'red: the same spot from the red driver station (mirrored), on the red line ' + JSON.stringify(p6));
  // ---- a station button puts it back on that station's spot ----
  await page.evaluate(() => { S.alliance = 'blue'; if (!menuOpen) openMenu(); nav('home', false); nav('single'); });
  await page.evaluate(() => document.querySelector('#spSt [data-st="3"]').click());
  await page.evaluate(() => { mode = 'free'; spawnPlayer(); });
  const p7 = await pose(); out.station = p7;
  ok(p7.cfg && p7.cfg.y === null && Math.abs(p7.y - (await page.evaluate(() => REEF.ds.blue[2]))) < 0.06 && p7.station === 3, 'station 3 puts it on station 3\'s spot ' + JSON.stringify(p7));
} catch (e) { fails.push('THREW ' + (e && e.stack || e)); }
await browser.close();
fs.writeFileSync(path.join(SHOTS, 'reef-custom-start-results.json'), JSON.stringify({ out, fails, errs }, null, 2));
if (fails.length || errs.length) { console.log('FAIL reef_custom_start\n' + fails.join('\n') + (errs.length ? '\nERRORS ' + errs.join('\n') : '')); process.exit(1); }
console.log('PASS reef_custom_start: map on the REEFSCAPE Practice setup; drag, J and arrow keys move / turn the robot along its ROBOT STARTING LINE (bumpers always overlap it, G303 D); saved, reapplied after a reload, used by every reset and the practice match start; red mirrors it; a station button restores the station spot; REBUILT S.start untouched');
