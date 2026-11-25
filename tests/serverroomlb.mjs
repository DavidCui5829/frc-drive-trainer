// A server room as referee of record for the online team boards (2v0, 3v0): server/dedicated.mjs with TUNNEL=0, two
// drivers on one alliance in a match. The server page has no run of its own, so it asks every driver's page whether its
// run counts (a driver name, the real robot, Driver station view and stock settings for the whole match) and posts the
// team score under the drivers' own names. Before 2026-11-25 it judged its own (driverless) settings and never posted,
// and it put its own name in place of the first driver's. The end-of-match post (lbTeam) is called on the server page
// while the match runs; the site server here takes the post (nothing leaves the computer).
//   node tests/serverroomlb.mjs [dist]        (needs server/node_modules: cd server && npm install)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, DIST = path.resolve(process.argv[2] || path.join(ROOT, 'dist')), VENDOR = path.join(ROOT, 'tests/vendor');
if (!fs.existsSync(path.join(ROOT, 'server/node_modules/ws'))) { console.log('SKIP: run npm install in server/ first'); process.exit(0); }
const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
const posts = [];
const site = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  if (p === '/api/lb' && q.method === 'POST') { let b = ''; q.on('data', d => b += d); q.on('end', () => { posts.push(JSON.parse(b)); r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify({ ok: true, improved: true, best: 123, rank: 1 })); }); return; }
  const f = path.join(DIST, decodeURIComponent(p === '/' ? '/index.html' : p));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => site.listen(8797, '127.0.0.1', ok));
const SITE = 'http://127.0.0.1:8797', RELAY = 'http://127.0.0.1:8798';
const srv = spawn(process.execPath, ['dedicated.mjs'], { cwd: path.join(ROOT, 'server'), env: { ...process.env, SITE, PORT: '8798', TUNNEL: '0', MAX_ROOMS: '1', TEST_VENDOR: VENDOR, NAME: 'Test server' }, stdio: ['ignore', 'pipe', 'pipe'] });
let srvLog = ''; srv.stdout.on('data', d => srvLog += d); srv.stderr.on('data', d => srvLog += d);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const R = {}, errs = []; let roomList = [];
const stop = async c => { try { await b.close(); } catch (e) {} try { srv.kill('SIGTERM'); } catch (e) {} site.close(); process.exit(c); };
async function player(name, robot) {
  const ctx = await b.newContext({ viewport: { width: 640, height: 400 } });
  await ctx.route('**/*', r => { const u = r.request().url();
    if (/\/api\/rooms/.test(u) && r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ rooms: roomList }) });
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' });
    return u.startsWith(SITE) || u.startsWith(RELAY) || /^(data|blob|ws):/.test(u) ? r.continue() : r.abort(); });
  // settings like a real driver's: no _mv, so the page gives the robot its own mass and inertia (with _mv: 2 and no mass,
  // the defaults stay, 55 kg and 5.5, and every run is rightly "changed from the real robot")
  await ctx.addInitScript(([n, rb]) => { localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, field: 'rebuilt', askedName: true, driverName: n, quality: 'low', arena: false, robot: rb, alliance: 'blue' })); }, [name, robot]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); await p.goto(SITE + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 200000 }); await p.evaluate(() => { window.__noDraw = 1; }); return p;
}
const status = async () => (await (await fetch(RELAY + '/status')).json());
try {
  let st = { rooms: [] }; for (let k = 0; k < 180; k++) { try { st = await status(); } catch (e) {} if (st.rooms.some(r => r.ready)) break; await new Promise(r => setTimeout(r, 1000)); }
  const code = st.rooms.find(r => r.ready).code; roomList = [{ code, host: 'Test server', drivers: 0, max: 6, robot: '5829', match: false, age: 1, ws: RELAY }];
  const hostEval = async expr => { const r = await (await fetch(RELAY + '/test/eval?room=' + code, { method: 'POST', headers: { 'X-Test-Eval': '1' }, body: expr })).json(); if (!r.ok) throw Error('host page: ' + r.error); return r.value; };
  const A = await player('Alice', '5829'); await A.evaluate(() => { nav('online'); document.getElementById('netHost').click(); });
  await A.waitForFunction(() => ONL.role === 'client' && SPLIT && ONL.roster && ONL.roster.length >= 1, null, { timeout: 60000 });
  const B = await player('Bob', '9995'); await B.evaluate(([c, u]) => netJoinWs(c, u), [code, RELAY]);
  await B.waitForFunction(() => ONL.role === 'client' && ONL.roster && ONL.roster.length >= 2, null, { timeout: 60000 });
  await A.evaluate(() => { $('netMatch').click(); });
  for (const p of [A, B]) await p.waitForFunction(() => match.on && !match.over && LBX.t0w != null, null, { timeout: 60000 });
  // a new match, as the room leader starts one: end this one, start the next, and wait until each page has seen it begin
  const newMatch = async () => { const t = await Promise.all([A, B].map(p => p.evaluate(() => LBX.t0w)));
    await A.evaluate(() => netEndMatch()); for (const p of [A, B]) await p.waitForFunction(() => !match.on || match.over, null, { timeout: 60000 });
    await A.evaluate(() => { $('netMatch').click(); });
    for (const [i, p] of [A, B].entries()) await p.waitForFunction(t => match.on && !match.over && LBX.t0w > t, t[i], { timeout: 120000 }); };
  R.team = JSON.parse(await hostEval('JSON.stringify(lbTeamInfo()&&{names:lbTeamInfo().names,robots:lbTeamInfo().robots,n:lbTeamInfo().n})'));
  // the end-of-match post, called on the server page; resolves with what it told the room once it has finished
  const lbOnServer = () => hostEval(`new Promise(ok=>{const said=[];lbTeam(t=>{said.push(t);if(!/checking|saving/.test(t))ok(JSON.stringify(said));});setTimeout(()=>ok(JSON.stringify(said)),9000);})`).then(JSON.parse);
  const aliceSees = () => A.evaluate(() => ($('rsLb') || {}).textContent || '');
  // 1. both runs count: posted under the drivers' own names, and every page is told
  R.clean = await lbOnServer(); R.post = posts.slice(-1)[0] || null; R.posts1 = posts.length;
  await A.waitForTimeout(500); R.aliceTold = await aliceSees();
  // 2. Bob leaves Driver station view during the match (and comes back): not counted, nothing posted
  await B.evaluate(() => { setCam('chase'); setCam('ds'); });
  R.view = await lbOnServer(); R.posts2 = posts.length;
  // 3. a new match: Bob's run counts again (his view change was in the last match); then Alice changes a robot setting
  // during the match and puts it back
  await newMatch(); R.again = await lbOnServer(); R.posts3 = posts.length;
  await A.evaluate(() => { const m = S.mass; S.mass = m + 10; lbWatch(); S.mass = m; lbWatch(); });
  R.setting = await lbOnServer(); R.posts4 = posts.length;
  // 4. a page that does not answer (an older page): not counted, after 4 s
  await newMatch(); await B.evaluate(() => { const f = window.netClientData; window.netClientData = (d, at) => d && d.t === 'lbq' ? undefined : f(d, at); });
  R.silent = await lbOnServer(); R.posts5 = posts.length;
} catch (e) { console.log('ERROR', e.stack, srvLog.slice(-1500)); await stop(1); }
console.log(JSON.stringify(R));
const last = a => a && a[a.length - 1] || '';
const ok = R.team && R.team.names.join() === 'Alice,Bob' && R.team.robots.join() === '5829,9995' &&
  /new best for this team on 2v0/.test(last(R.clean)) && R.post && R.post.board === 'match2v0' && R.post.names.join() === 'Alice,Bob' && R.post.robots.join() === '5829,9995' && R.post.view === 'ds' && R.posts1 === 1 && /new best for this team/.test(R.aliceTold) &&
  last(R.view) === 'not counted: Bob was not in Driver station view all match' && R.posts2 === 1 &&
  /new best for this team on 2v0/.test(last(R.again)) && R.posts3 === 2 &&
  /^not counted: Alice changed settings from the real robot: mass/.test(last(R.setting)) && / during the match$/.test(last(R.setting)) && R.posts4 === 2 &&
  last(R.silent) === "not counted: Bob's page did not answer (reload it)" && R.posts5 === 2 && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); if (!ok) console.log(srvLog.slice(-1500)); await stop(ok ? 0 : 1);
