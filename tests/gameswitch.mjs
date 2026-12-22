// Changing the field keeps every game's robot and that robot's mass (2026-12-22). Settings -> Field kept the old game's robot: back on 2026 the page drove
// 5829 under a 2023 robot's name; and a robot picked in 2023 left its mass on 5829, whose runs were then not ranked. On the plain practice field the
// Field card could not go back to 2026 (it thought it was there).
//   node tests/gameswitch.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async st => { const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } }), page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(st => { window.__noDraw = true; if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify(st)); }, { _set3: 1, _v: 3, _mv: 2, askedName: true, quality: 'low', driverName: 'T', ...st });
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 }); return page; };
const ready = (page, field) => page.waitForFunction(f => typeof LD !== 'undefined' && LD.done && typeof player !== 'undefined' && S.field === f && !swapWait, field, { timeout: 150000 });
const see = page => page.evaluate(() => ({ field: S.field, set: S.robot, drives: RP.key, mass: S.mass, own: RP.mass, weighs: +player.m.toFixed(2), ranked: GM && GM.leaderboard ? lbWhyNot() : '', card: [...document.querySelectorAll('#spGame [aria-pressed="true"]')].map(x => x.dataset.g).join() }));
const field = (page, f) => page.evaluate(f => { setVal(SCHEMA.find(x => x.k === 'field'), f); }, f), good = (r, f, robot, w) => ok(r.field === f && r.set === robot && r.drives === robot && r.mass === r.own && Math.abs(r.weighs - r.own) < 4 && r.ranked === '' && r.card === (f === 'practice' ? '' : f), w + ': ' + JSON.stringify(r));
{ const page = await open({ field: 'rebuilt', robot: '9995', mass: 57, moi: 7.8 }); await ready(page, 'rebuilt'); good(await see(page), 'rebuilt', '9995', 'at first');
  await field(page, 'cu23'); await ready(page, 'cu23'); const c0 = await see(page); console.log('2023', JSON.stringify(c0)); ok(c0.set === c0.drives && c0.mass === c0.own, '2023 starts with a robot of another game: ' + JSON.stringify(c0));
  await page.evaluate(() => swapRobot('cuKit')); await page.waitForFunction(() => RP.key === 'cuKit', null, { timeout: 60000 }); const kit = await see(page); good({ ...kit, card: 'cu23' }, 'cu23', 'cuKit', 'the 2023 kitbot');
  await field(page, 'practice'); await ready(page, 'practice'); const p0 = await see(page); console.log('practice', JSON.stringify(p0)); good(p0, 'practice', '9995', 'the practice field');
  await page.evaluate(() => { openMenu(); nav('single'); document.querySelector('#spGame [data-g="rebuilt"]').click(); }); await ready(page, 'rebuilt'); const r1 = await see(page); console.log('2026', JSON.stringify(r1)); good(r1, 'rebuilt', '9995', 'back on 2026 from the practice field');
  await field(page, 'cu23'); await ready(page, 'cu23'); good(await see(page), 'cu23', 'cuKit', '2023 again'); await page.context().close(); }
/* a page saved in the old state puts itself right; a mass the driver chose for the robot stays */
{ const page = await open({ field: 'rebuilt', robot: 'cuKit', mass: 48, moi: 5.2 }); await ready(page, 'rebuilt'); const r = await see(page); console.log('old save', JSON.stringify(r)); good(r, 'rebuilt', '5829', 'an old save'); await page.context().close(); }
{ const page = await open({ field: 'rebuilt', robot: '5829', mass: 50, moi: 6.9 }); await ready(page, 'rebuilt'); const r = await see(page); ok(r.mass === 50 && r.drives === '5829', 'the mass the driver set is gone: ' + JSON.stringify(r)); await page.context().close(); }
await b.close(); for (const e of [...errs, ...ck]) console.log('FAIL', e); if (errs.length || ck.length) process.exit(1); console.log('PASS: every game keeps its robot, and every robot its mass\nERRORS []');
