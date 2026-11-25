// The whole site on a local Cloudflare Worker (wrangler dev, fresh state): the page loads from the Worker, a practice
// match posts its score to the Worker's leaderboard (rank, upload key), its recording uploads, the leaderboard shows the
// Replay link and plays it, the open-rooms list answers, and the owner page opens with the owner key and lists the run,
// removes it from the Leaderboard tab (asks twice; score and recording gone, logged); the old Vercel log file imports from its button.
//   node tests/cfsite.mjs
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), CF = path.join(ROOT, 'cf'), VENDOR = path.join(ROOT, 'tests', 'vendor');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfsite-')), PORT = 8890 + Math.floor(Math.random() * 100), U = `http://127.0.0.1:${PORT}`, KEY = 'owner-site-key-1';
const dev = spawn(path.join(CF, 'node_modules', '.bin', 'wrangler'), ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'ADMIN_KEY:' + KEY],
  { cwd: CF, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';dev.stdout.on('data', d => log += d);dev.stderr.on('data', d => log += d);
let browser = null;
const stop = async code => { if (browser) await browser.close().catch(() => {}); dev.kill('SIGTERM'); fs.rmSync(state, { recursive: true, force: true }); process.exit(code); };
for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
if (!/Ready on/.test(log)) { console.log(log.slice(-2000)); await stop(1); }
const R = {}, errs = [];
try {
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 560 } });
  // three.js from the local copy (the page loads it from a CDN); everything else from the Worker
  await ctx.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' });
    return u.startsWith(U) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort(); });
  await ctx.addInitScript(() => { window.__lbTest = true; if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', _v: 3, _am: 1, _mv: 2, mass: 58.97, moi: 6.905, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true, driverName: 'Cloud', quality: 'low', arena: false, autoMode: 'shoot' })); });
  const page = await ctx.newPage();page.on('pageerror', e => errs.push(e.message));
  await page.goto(U + '/', { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 200000 });await page.evaluate(() => { window.__noDraw = true; });
  R.api = await page.evaluate(() => [LB_URL, ROOMS_URL, netApi('turn'), ON_SITE]);
  // a short practice match: robot AUTO scores its preload, then the match ends
  await page.evaluate(() => startFromMenu('match'));await page.waitForTimeout(7000);
  // (the seeded board already holds 11 drivers on 5829: the score is set high enough for the top 10, so a recording is wanted)
  await page.evaluate(() => { GAME.score[ownAl()] = 1500; match.phase = 'post'; match.post = 0.05; });await page.waitForFunction(() => match.over, null, { timeout: 20000 });
  await page.waitForFunction(() => /replay posted|not posted|no recording|not saved|not counted|your best/.test(document.getElementById('rsLb').textContent), null, { timeout: 60000 });
  R.result = await page.evaluate(() => document.getElementById('rsLb').textContent);
  // the leaderboard: the run with its Replay link, which plays it
  await page.evaluate(() => { document.getElementById('results').classList.remove('on'); openMenu(); nav('leader'); });
  await page.waitForFunction(() => document.querySelector('#lbTab a.lbrep'), null, { timeout: 20000 });
  R.row = await page.evaluate(() => [...document.querySelectorAll('#lbTab tr')].map(t => t.textContent.replace(/\s+/g, ' ').trim()).find(t => /Cloud/.test(t)));
  await page.evaluate(() => { const a = [...document.querySelectorAll('#lbTab a.lbrep')].find(x => /Cloud/.test(x.closest('tr').textContent)); a.click(); });
  await page.waitForFunction(() => REP.on, null, { timeout: 30000 });R.replayPlays = await page.evaluate(() => REP.F.length > 10);
  R.rooms = await page.evaluate(() => fetch(ROOMS_URL).then(r => r.json()).then(d => Array.isArray(d.rooms)));
  // the owner page: asks for the key, then lists the run and the replay view
  const op = await ctx.newPage();op.on('pageerror', e => errs.push('admin: ' + e.message));
  await op.goto(U + '/admin');await op.waitForSelector('#keyIn', { state: 'visible', timeout: 15000 });
  await op.fill('#keyIn', 'wrong-key-000');await op.click('#keyForm button');await op.waitForFunction(() => /not accepted/.test(document.getElementById('keyMsg').textContent), null, { timeout: 15000 });
  await op.fill('#keyIn', KEY);await op.click('#keyForm button');await op.waitForFunction(() => /updated/.test(document.getElementById('st').textContent), null, { timeout: 15000 });
  R.owner = await op.evaluate(() => ({ log: document.getElementById('logRows').textContent.includes('Cloud'), views: D.views.some(v => v.run.name === 'Cloud'), board: D.boards.match.some(e => e.name === 'Cloud' && e.rep) }));
  // removing the run from the Leaderboard tab: Remove asks twice, then the score and its recording are gone everywhere
  const cloudRep = await op.evaluate(() => (D.boards.match.find(e => e.name === 'Cloud') || {}).rep);
  await op.click('nav button[data-t="board"]');const rmBtn = op.getByRole('button', { name: /^Remove Cloud / });
  await rmBtn.click();R.askTwice = await rmBtn.textContent();await rmBtn.click();
  await op.waitForFunction(() => /removed Cloud/.test(document.getElementById('st').textContent), null, { timeout: 15000 });
  await op.evaluate(() => load());
  R.removed = await op.evaluate(() => ({ board: !D.boards.match.some(e => e.name === 'Cloud'), log: D.logs.some(l => l.k === 'score removed' && l.name === 'Cloud' && l.rep === true) }));
  R.publicGone = await page.evaluate(rep => Promise.all([fetch('/api/lb?board=match&robot=5829').then(r => r.json()).then(d => !d.entries.some(e => e.name === 'Cloud')), fetch('/api/lb?board=match&rep=' + rep).then(r => r.status)]), cloudRep);
  // importing the old Vercel log file (made-up sample) from the owner page's button
  const old = { logs: [{ at: '2026-10-27T03:00:00.000Z', k: 'new best', board: 'match', robot: '5829', name: 'OldSite', value: 500 }], views: [{ at: '2026-10-27T03:02:00.000Z', board: 'match', run: { robot: '5829', name: 'Cloud', ts: 1 }, viewer: 'Ann' }] };
  await op.setInputFiles('#impFile', { name: 'vercel-owner-logs.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await op.waitForFunction(() => /imported 1 log entries and 1 views/.test(document.getElementById('st').textContent), null, { timeout: 15000 });
  R.imported = await op.evaluate(() => /OldSite/.test(document.getElementById('logRows').textContent) && /old Vercel site/.test(document.getElementById('logRows').textContent) && D.views.some(v => v.viewer === 'Ann'));
} catch (e) { console.log('ERROR', e.stack, log.slice(-1500)); await stop(1); }
console.log(JSON.stringify(R));
const ok = R.api.join() === '/api/lb,/api/rooms,/api/turn,true' && /replay posted for everyone/.test(R.result) && /Cloud/.test(R.row || '') && R.replayPlays && R.rooms &&
  R.owner.log && R.owner.views && R.owner.board && R.askTwice === 'Click again to remove' && R.removed.board && R.removed.log && R.publicGone.join() === 'true,404' &&
  R.imported && !errs.length;
console.log(ok ? 'PASS' : 'FAIL', 'ERRORS', JSON.stringify(errs));await stop(ok ? 0 : 1);
