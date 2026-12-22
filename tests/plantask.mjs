// Training plan (2026-12-22): every task starts with the robot enabled; its speed limit, tolerance, aim laser and defender last
// only while it runs (they stayed changed: level 1 left the robot at 60 % speed in every match after it); a setting changed by
// hand during a task stays; a reload in the middle gives the driver's settings back. "Match cycles" runs its own 2:15 of teleop
// and ends, also right after a finished match (its phase was left at 'over', so its clock ran on for ever), and R restarts it.
//   node tests/plantask.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import http from 'node:http'; import fs from 'node:fs';
// served, not opened as a file: after a reload the test browser sometimes hands a file:// page an empty storage
const DIR = path.resolve(process.argv[2] || 'dist'), srv = http.createServer((q, r) => { const f = path.join(DIR, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(k => srv.listen(0, '127.0.0.1', k)); const ORIGIN = 'http://127.0.0.1:' + srv.address().port;
const VENDOR = new URL('./vendor/', import.meta.url).pathname, URL0 = ORIGIN + '/index.html', errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(data|blob):/.test(u) || u.startsWith(ORIGIN) ? r.continue() : r.abort(); });
await page.addInitScript(() => { window.__noDraw = true; if (!localStorage.getItem('once')) { localStorage.setItem('once', '1'); localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, robot: '5829', _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', askedName: true, speedLimit: 90, tol: 'hard', aimAssist: false })); } });
const ready = () => page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 150000 });
await page.goto(URL0, { waitUntil: 'load', timeout: 120000 }); await ready();
const run = s => page.evaluate(n => { paused = true; CDOWN.t = 0; for (let i = 0; i < n; i++) __sim.step(); }, Math.round(s * 4000));
const st = () => page.evaluate(() => ({ mode, task: planTask && planTask.id, speed: S.speedLimit, tol: S.tol, aim: S.aimAssist, def: !!defOn, match: match.on && !match.over, phase: match.phase, t: +match.t.toFixed(1), enabled: robotsEnabled() }));
const own = v => v.speed === 90 && v.tol === 'hard' && v.aim === false && !v.def;
await page.evaluate(() => { startFromMenu('free'); closeMenu(); });
const ids = await page.evaluate(() => PLAN.flatMap(l => l.tasks.map(t => [t.id, t.mode, t.cfg || {}])));
for (const [id, mode, c] of ids) { await page.evaluate(i => startPlanTask(i), id); await run(0.2); const v = await st();
  ok(v.task === id && v.mode === mode && v.enabled && v.match === !!c.match && (c.speedLimit === undefined || v.speed === c.speedLimit) && (!c.tol || v.tol === c.tol) && v.def === !!c.def, id + ' starts: ' + JSON.stringify(v)); }
await page.evaluate(() => setMode('free')); let v = await st(); ok(own(v) && !v.match && !v.task, 'another drill gives the own settings back and stops the task\'s clock: ' + JSON.stringify(v));
await page.evaluate(() => { $('b-match').click(); }); await run(0.1); await page.evaluate(() => { match.phase = 'teleop'; match.t = 0.1; }); await run(4); v = await st(); ok(v.phase === 'over', 'a match runs out: ' + JSON.stringify(v));
await page.evaluate(() => startPlanTask('l5match')); await run(0.1); v = await st(); ok(v.match && v.phase === 'teleop' && v.t > 134 && v.enabled, 'Match cycles after a finished match: ' + JSON.stringify(v));
await page.evaluate(() => { match.t = 0.2; }); await run(4); v = await st(); ok(v.phase === 'over' && !v.enabled, 'its clock ends it: ' + JSON.stringify(v));
await page.evaluate(() => fullReset()); await run(0.1); v = await st(); ok(v.task === 'l5match' && v.phase === 'teleop' && v.t > 134 && v.enabled, 'R restarts it with its own clock: ' + JSON.stringify(v));
await page.evaluate(() => openMenu()); v = await st(); ok(own(v) && !v.match && !v.task, 'the main menu ends it: ' + JSON.stringify(v));
await page.evaluate(() => { closeMenu(); startPlanTask('l1free'); S.tol = 'normal'; saveS(); }); v = await st(); ok(v.speed === 60, 'a 60 % task: ' + JSON.stringify(v));
await page.reload(); await ready(); v = await st(); ok(v.speed === 90 && v.tol === 'normal' && !v.def, 'reloaded in the middle: own speed back, the tolerance set by hand kept: ' + JSON.stringify(v));
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS training plan: ' + ids.length + ' tasks start, their settings last only while they run, Match cycles ends'); process.exit(ck.length || errs.length ? 1 : 0);
