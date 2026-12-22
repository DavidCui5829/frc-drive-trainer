// One bad frame does not end the game (2026-12-22): an error anywhere in a frame stopped the loop for good, so the picture and the controls were dead
// until a reload, with no word about it. Here a step and a draw throw once, in single player and in splitscreen (with player 2's robot in
// hand): the game must go on, player 1's robot must be back in hand, the driver is told, and the error is still reported.
//   node tests/frameerror.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', askedName: true, quality: 'low', robot: '5829' })); });
await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
const went = async what => { const a = await page.evaluate(() => simTime); await page.waitForTimeout(700); const r = await page.evaluate(a => ({ ran: +(simTime - a).toFixed(2), toast: $('toast').textContent, shown: $('toast').classList.contains('show') }), a); console.log(what, JSON.stringify(r)); return r; };
await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = false; CDOWN.t = 0; }); await page.waitForTimeout(500);
await page.evaluate(() => { const f = GM.frame; GM.frame = now => { GM.frame = f; throw new Error('test: drawing'); }; }); await page.waitForTimeout(300);
const one = await went('single player'); ok(one.ran > 0.1, 'one bad frame stopped the game: ran ' + one.ran + ' s after it'); ok(one.shown && /hit an error/.test(one.toast), 'the driver is not told: ' + one.toast);
await page.evaluate(() => { openMenu(); startSplit('free'); }); await page.waitForFunction(() => SPLIT && SPLIT.c.length === 2 && SPLIT.c[1].mesh, null, { timeout: 60000 }); await page.evaluate(() => { closeMenu(); paused = false; CDOWN.t = 0; });
const s0 = await went('splitscreen'); ok(s0.ran > 0.1, 'splitscreen does not run');
await page.evaluate(() => { const c = SPLIT.c[1]; let hits = 0; Object.defineProperty(c.stick, 'lx', { configurable: true, get() { if (CUR === c && !hits++) throw new Error('test: player 2'); return 0; }, set() { } }); }); await page.waitForTimeout(300);
const two = await went('splitscreen, after an error with player 2 in hand'); ok(two.ran > 0.1, 'one bad frame stopped splitscreen: ran ' + two.ran + ' s after it'); ok(await page.evaluate(() => CUR === SPLIT.c[0]), 'player 2 stayed in hand after the error');
const log = await page.evaluate(() => diagEvents().filter(e => /test: /.test(e.m)).length); await b.close();
ok(errs.filter(e => /test: /.test(e)).length === 2 && log === 2, 'the errors were not reported: ' + JSON.stringify([errs, log])); const other = errs.filter(e => !/test: /.test(e));
for (const e of [...other, ...ck]) console.log('FAIL', e); if (other.length || ck.length) process.exit(1); console.log('PASS: the game goes on after a bad frame\nERRORS []');
