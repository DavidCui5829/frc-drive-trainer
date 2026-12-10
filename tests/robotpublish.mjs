// Community robots end to end on a local Cloudflare Worker (wrangler dev, fresh D1 + KV; docs/CAD_IMPORT.md): a driver
// imports the 9995 CAD folder in the editor (turret type), saves, test-drives and submits it; the owner sees it waiting
// on the robots API and opens the review link (the robot loads in test mode before approval); the owner approves it;
// a fresh browser finds it on the Robots screen, drives and shoots with it (not ranked), and starts on it after a
// reload; the submitter's editor then shows it as approved.
//   node tests/robotpublish.mjs        (runs python3 build.py first if dist/cf is missing; needs npm ci in cf/)
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url))), CF = path.join(ROOT, 'cf'), VENDOR = path.join(ROOT, 'tests', 'vendor'), CAD = path.join(ROOT, 'cad', 'robots', '9995');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfrobpub-')), PORT = 8990 + Math.floor(Math.random() * 100), U = `http://127.0.0.1:${PORT}`, KEY = 'owner-pub-key-1';
const dev = spawn(process.execPath, [path.join(CF, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'ADMIN_KEY:' + KEY],
  { cwd: CF, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; dev.stdout.on('data', d => log += d); dev.stderr.on('data', d => log += d);
const kill = () => { if (process.platform !== 'win32') return dev.kill('SIGTERM'); try { execSync(`taskkill /pid ${dev.pid} /T /F`, { stdio: 'ignore' }); } catch (e) {} };
let browser = null;
const stop = async code => { if (browser) await browser.close().catch(() => {}); kill(); try { fs.rmSync(state, { recursive: true, force: true }); } catch (e) {} process.exit(code); };
for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
if (!/Ready on/.test(log)) { console.log(log.slice(-2000)); await stop(1); }
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const owner = (p, o = {}) => fetch(U + p, { ...o, headers: { ...(o.headers || {}), 'X-Admin-Key': KEY } }).then(r => r.json());
const R = {}, errs = [];
const newCtx = async (seed) => { const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } });
  await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
    return u.startsWith(U) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort(); });
  await ctx.addInitScript(s => { if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify(s)); }, seed);
  return ctx; };
const open = async (ctx, url, tag) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
  await p.goto(url, { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
  await p.evaluate(() => { window.__noReload = 1; }); return p; };
const drive = p => p.evaluate(() => { const P = player, run = s => { for (let i = 0; i < 4000 * s; i++) __sim.step(); };
  P.x = 8.27; P.y = 4.0; P.th = 0; P.vx = P.vy = P.w = 0; const x0 = P.x; window.__ap = () => { RS.shoot = false; return { lx: 0, ly: -0.6, rx: 0 }; }; run(1.5); const moved = +(P.x - x0).toFixed(2);
  P.x = 2.6; P.y = 4.0; P.th = 0; P.vx = P.vy = P.w = 0; resetMech(); hopClear(); preloadFuel(12); const s0 = GAME.shotsFired, t0 = RS.turret;
  window.__ap = () => { RS.want = false; RS.shoot = true; return { lx: 0, ly: 0, rx: 0 }; }; run(6); window.__ap = null; RS.shoot = false;
  return { key: RP.key, moved, shot: GAME.shotsFired - s0, turretTurned: Math.abs(RS.turret - t0) > 0.05 || RP.kind !== 'turret', comps: Object.keys((playerMesh.userData.comps) || {}).sort(), lb: lbWhyNot() }; });
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const seed = { robot: '5829', _v: 3, _am: 1, _mv: 2, mass: 58.97, moi: 6.905, field: 'rebuilt', alliance: 'blue', askedName: true, quality: 'low', driverName: 'Builder' };
  // 1. the driver: import, save, test, submit
  const A = await newCtx(seed), a = await open(A, U + '/', 'driver');
  R.api = await a.evaluate(() => netApi('robots'));
  await a.evaluate(() => { nav('rimport'); });
  await a.setInputFiles('#riFileIn', fs.readdirSync(CAD).filter(f => /^(config\.json|model(_\d+)?\.glb)$/.test(f)).map(f => path.join(CAD, f)));
  await a.waitForFunction(() => RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 240000 });
  // an AdvantageScope folder (not the two-GLB first step): this checks publishing, so it goes on as a draft, which the gate exempts
  await a.evaluate(() => { RI_EDITOR.draft = RI_EDITOR.draft || { info: {} }; __ri.go(1); });
  R.roles = await a.evaluate(() => { __ri.go(2); return RI_EDITOR.mechs.map(m => m.type).sort(); });   // an AdvantageScope folder: turret type by default, one mechanism per component
  await a.evaluate(() => { __ri.go(3); Object.assign(RI_EDITOR.vals, { team: '9999', name: 'Cloud Bot', fireRate: 9 }); $('riNext').click(); });
  await a.waitForFunction(() => RI_EDITOR.step === 4 && RI_EDITOR.draft, null, { timeout: 300000 });
  await a.evaluate(() => $('riTest').click()); await a.waitForFunction(() => RI_EDITOR.testing && RP.key === RI_EDITOR.draft.key, null, { timeout: 120000 });
  R.draftDrive = await drive(a);
  await a.evaluate(() => __ri.endTest(true)); await a.evaluate(() => $('riSubmit').click());
  await a.waitForFunction(() => RI_EDITOR.draft.sub && !RI_EDITOR.busy, null, { timeout: 60000 });
  R.sub = await a.evaluate(() => ({ status: RI_EDITOR.draft.sub.status, id: RI_EDITOR.draft.sub.id, msg: $('riStatus').textContent }));
  // 2. the owner: the robot waits on the robots API with a review token; the public list is still empty
  const pend = await owner('/api/robots?pending=1'), row = (pend.robots || []).find(r => r.id === R.sub.id);
  R.pending = row ? { status: row.status, team: row.team, name: row.name, by: row.by, tris: row.tris } : null;
  R.publicBefore = (await fetch(U + '/api/robots').then(r => r.json())).robots.length;
  // the review link opens it in test mode before approval
  const B = await newCtx(seed), b = await open(B, U + '/?robotReview=' + R.sub.id + '&t=' + encodeURIComponent(row.t), 'review');
  await b.waitForFunction(id => RP && RP.key === id && RI_EDITOR.testing, R.sub.id, { timeout: 120000 });
  R.review = await drive(b);
  // that other computer goes back to the editor from the review link: the robot becomes a draft there (model and values from
  // the server), a value is changed, saved and submitted as a new submission
  await b.evaluate(() => $('riBarEdit').click());
  await b.waitForFunction(id => RI_EDITOR.draft && RI_EDITOR.draft.fromReview === id && !RI_EDITOR.busy && RI_EDITOR.vals, R.sub.id, { timeout: 120000 });
  R.copy = await b.evaluate(async () => { const E = RI_EDITOR, before = { cap: E.vals.cap, team: E.vals.team, name: E.vals.name, kind: E.draft.kind, step: E.step };
    E.vals.cap = 37; const saved = await __ri.saveDraft(); __ri.go(4); const by = document.querySelector('#riBy'); if (by) by.value = 'Reviewer'; else S.driverName = 'Reviewer';
    await new Promise(r => { const t = setInterval(() => { if (!E.busy) { clearInterval(t); r(); } }, 100); $('riSubmit').click(); setTimeout(() => { clearInterval(t); r(); }, 60000); });
    for (let i = 0; i < 300 && !(E.draft.sub && E.draft.sub.status === 'pending'); i++) await new Promise(r => setTimeout(r, 200));
    return { before, saved, sub: E.draft.sub, cap: E.draft.profile.cap, status: $('riStatus').textContent }; });
  { const pend2 = await owner('/api/robots?pending=1'); const row2 = R.copy.sub && (pend2.robots || []).find(r => r.id === R.copy.sub.id); R.copyRow = row2 ? { status: row2.status, by: row2.by, team: row2.team } : null; }
  console.log('COPY', JSON.stringify({ copy: R.copy, row: R.copyRow }));
  // only three pages' worth of CPU on a software-rendering test machine: the reviewer is done, and the driver's page waits
  // (paused, not drawing) until step 4, so the fresh browser below loads in time
  await B.close(); await a.evaluate(() => { window.__noDraw = 1; paused = true; });
  // the driver's Robots screen draws the draft's preview (so removing it later must take it out of the preview scene)
  R.draftPreview = await a.evaluate(() => { nav('robots'); const ok = !!pvObj(RI_EDITOR.draft.key); nav('rimport'); return ok; });   // back to the editor: the Robots screen keeps animating previews
  // the driver is using the draft when it is approved: later the Robots screen switches to the published robot and lists it once
  R.draftInUse = await a.evaluate(() => new Promise(r => { const k = RI_EDITOR.draft.key; swapRobot(k, () => r(rkey())); setTimeout(() => r(rkey()), 20000); }));
  // 3. approve; a fresh browser finds it on the Robots screen, drives it, and starts on it after a reload
  R.approve = (await owner('/api/robots?approve=' + R.sub.id, { method: 'POST' })).status;
  const C = await newCtx(seed), c = await open(C, U + '/', 'fresh');
  await c.evaluate(() => nav('robots'));
  /* previews load only for tiles in view, and with the generic robots the roster runs below the screen: scroll to its tile */
  await c.waitForFunction(id => ROSTER.includes(id) && !!document.querySelector('#rGrid .rtile[data-k="' + id + '"]'), R.sub.id, { timeout: 120000 });
  await c.evaluate(id => document.querySelector('#rGrid .rtile[data-k="' + id + '"]').scrollIntoView({ block: 'center' }), R.sub.id);
  await c.waitForFunction(id => !!PV.models['comm:' + id], R.sub.id, { timeout: 120000 });
  R.tile = await c.evaluate(id => { syncMenu(); return { tile: !!document.querySelector('#rGrid .rtile[data-k="' + id + '"]'), info: RINFO[id] }; }, R.sub.id);
  await c.evaluate(id => { robSel = id; $('rGo').click(); }, R.sub.id);
  await c.waitForFunction(id => RP && RP.key === id && (mScreen === 'home' || mScreen === 'single'), R.sub.id, { timeout: 120000 });   // Use robot returns to where the picker was opened from (Home here)
  await c.evaluate(() => { closeMenu(); startFromMenu('free'); });
  R.community = await drive(c);
  await c.reload({ waitUntil: 'commit' }); await c.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
  R.bootRobot = await c.evaluate(() => RP.key);
  // 4. the driver's editor shows it approved
  await a.evaluate(() => { paused = false; });
  await a.evaluate(() => { nav('back'); nav('rimport'); });
  await a.waitForFunction(() => RI_EDITOR.draft.sub.status === 'approved', null, { timeout: 30000 }).catch(() => {});
  R.driverSees = await a.evaluate(() => RI_EDITOR.draft.sub.status);
  // the driver's Robots screen lists it once: the published robot, not the draft beside it
  R.driverDraftKey = await a.evaluate(() => RI_EDITOR.draft.key);
  await a.evaluate(() => nav('robots'));
  await a.waitForFunction(id => rkey() === id, R.sub.id, { timeout: 60000 }).catch(() => {});
  R.switchedTo = await a.evaluate(() => rkey());
  await a.waitForFunction(id => ROSTER.includes(id), R.sub.id, { timeout: 60000 }).catch(() => {});
  R.driverRoster = await a.evaluate(([id, dk]) => ({ published: ROSTER.includes(id), draft: ROSTER.includes(dk),
    // every robot model in the preview scene belongs to a listed preview (none left over, drawn into every tile)
    orphans: PV.scene.children.filter(o => o.userData && o.userData.pvR != null && !Object.values(PV.objs).includes(o)).length }), [R.sub.id, R.driverDraftKey]);
} catch (e) { console.log('ERROR', e.stack, log.slice(-1500)); await stop(1); }
console.log(JSON.stringify(R));
const id = R.sub && R.sub.id, ok = R.api === '/api/robots' && R.roles.join() === 'slide,turret' && R.draftDrive.moved > 0.3 && R.draftDrive.shot > 0 && R.draftDrive.turretTurned && R.draftDrive.comps.includes('comp_0') &&
  R.sub.status === 'pending' && /^c[0-9a-f]{8}$/.test(id) && R.pending && R.pending.status === 'pending' && R.pending.team === '9999' && R.pending.by === 'Builder' && R.pending.tris > 0 && R.publicBefore === 0 &&
  R.review.key === id && R.review.moved > 0.3 && !!(R.copy && R.copy.saved && R.copy.cap === 37 && R.copy.sub && R.copy.sub.id !== id && R.copyRow && R.copyRow.status === 'pending') && R.approve === 'approved' && R.tile.tile && R.community.key === id && R.community.moved > 0.3 && R.community.shot > 0 && R.community.lb === '' &&
  R.bootRobot === id && R.driverSees === 'approved' && R.driverRoster.published && !R.driverRoster.draft && R.draftInUse === R.driverDraftKey && R.switchedTo === id && R.draftPreview && R.driverRoster.orphans === 0 && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await stop(ok ? 0 : 1);   // run_all.sh looks for a line that is just FAIL
