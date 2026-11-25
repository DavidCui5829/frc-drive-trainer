// Cloudflare Worker (cf/worker.js) end to end on a local Worker (wrangler dev, fresh local D1 + KV): the seeded scores and
// recordings, ranks and upload keys (top 10 only), the old-page refusal, recordings (wrong key, not a replay, upload,
// fetch, view record, pruning when a run leaves the top 10), the owner key for logs and views, the owner's full board
// listing and removing an entry with its recording (stale time refused, logged), the settings cleaned
// into the log, the open-rooms list (register, refresh, code in use, wrong-key delete, delete) and TURN with no provider.
//   node tests/cf.test.mjs        (runs python3 build.py first if dist/cf is missing)
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url))), CF = path.join(ROOT, 'cf');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfstate-')), PORT = 8790 + Math.floor(Math.random() * 100), U = `http://127.0.0.1:${PORT}`, KEY = 'owner-test-key-1';
// wrangler's own entry script under this node (the .bin shim is a shell script on Linux and a .cmd file on Windows)
const dev = spawn(process.execPath, [path.join(CF, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'ADMIN_KEY:' + KEY],
  { cwd: CF, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';dev.stdout.on('data', d => log += d);dev.stderr.on('data', d => log += d);
// Windows: end the whole tree (wrangler's node child and workerd), or they keep the port and the state folder
const kill = () => { if (process.platform !== 'win32') return dev.kill('SIGTERM'); try { execSync(`taskkill /pid ${dev.pid} /T /F`, { stdio: 'ignore' }); } catch (e) {} };
const stop = code => { kill(); try { fs.rmSync(state, { recursive: true, force: true }); } catch (e) {} process.exit(code); };
for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
if (!/Ready on/.test(log)) { console.log(log.slice(-2000)); stop(1); }
const j = async (p, o = {}) => { const r = await fetch(U + p, o); let d = null; try { d = await r.clone().json(); } catch (e) {} return { code: r.status, d, r }; };
const streamed = bytes => new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 4096) c.enqueue(bytes.subarray(i, i + 4096)); c.close(); } });
const chunked = (p, body, headers = {}) => j(p, { method: 'POST', headers, body: streamed(Buffer.from(JSON.stringify(body))), duplex: 'half' });
const post = (name, value, robot = '5829', extra = {}) => j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'match', name, value, robot, view: 'ds', rv: 3, ...extra }) });
const gz = new Uint8Array([0x1f, 0x8b, 8, 0, 1, 2, 3, 4, 5]), R = {};
try {
  // seeded from the Vercel store: 891 David with its recording
  const s0 = (await j('/api/lb?board=match&robot=5829')).d.entries;R.seed = { n: s0.length, top: [s0[0].name, s0[0].value, !!s0[0].rep] };
  R.seedRep = (await j('/api/lb?board=match&rep=' + s0[0].rep + '&by=Seeder')).r.headers.get('content-type');
  // old page (no rv) refused for matches, fine for drills; overhead remains unranked
  R.oldPage = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'match', name: 'Old', value: 999, robot: '5829', view: 'ds' }) })).code;
  // Both older match metrics are refused. Future scores are nonnegative own-alliance totals; historical bests stay.
  R.rv1 = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'match', name: 'Old', value: 50, robot: '5829', view: 'ds', rv: 1 }) })).code;
  R.rv2 = (await post('Old metric', 50, '5829', {rv:2})).code;
  R.negative = (await post('Negative', -7)).code;
  const dv = (await post('David', 12)).d, dl = (await j('/api/lb?board=match&robot=5829')).d.entries.find(e => e.name === 'David'), nv = (await post('New driver', 7)).d;
  R.ownScore = [dv.ok, dv.improved, dl && dl.value, nv.ok, nv.improved];
  R.drill = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'gates', name: 'Old', value: 20, robot: '5829', view: 'ds' }) })).code;
  R.notDs = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'match', name: 'Top', value: 10, robot: '5829', view: 'top', rv: 3 }) })).code;
  // a new #1 gets an upload key; a low score does not; keeping a worse score keeps the best
  const a = (await post('Ace', 2000, '5829', { cfg: { auto: 'drive', stock: true, mass: 58.97, evil: 'x', rotCap: '<b>drive</b>' } })).d;R.ace = { rank: a.rank, key: !!a.repKey };
  const low = (await post('Low', 1)).d;R.low = { rank: low.rank, key: !!low.repKey };
  R.kept = (await post('Ace', 1500)).d;
  // recordings
  const q = k => `/api/lb?board=match&robot=5829&name=Ace&ts=${a.ts}&key=${k}`;
  R.badKey = (await j(q('x'.repeat(32)), { method: 'PUT', body: gz })).code;
  R.notRep = (await j(q(a.repKey), { method: 'PUT', body: new TextEncoder().encode('hello') })).code;
  R.up = (await j(q(a.repKey), { method: 'PUT', body: gz })).code;
  const e1 = (await j('/api/lb?board=match&robot=5829')).d.entries, ace = e1.find(e => e.name === 'Ace');R.aceRep = !!(ace && ace.rep);
  const f = await fetch(U + '/api/lb?board=match&rep=' + ace.rep + '&by=Viewer%20%3Cx%3E');R.fetched = Buffer.compare(Buffer.from(await f.arrayBuffer()), Buffer.from(gz)) === 0;
  R.missing = (await j('/api/lb?board=match&rep=nope')).code;
  // owner key
  R.logsNoKey = (await j('/api/lb?logs=1')).code;R.logsBadKey = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': 'wrong-key-123' } })).code;
  const lg = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY } })).d.logs, vw = (await j('/api/lb?views=1', { headers: { 'X-Admin-Key': KEY } })).d.views;
  R.logKinds = [...new Set(lg.map(l => l.k))].sort();R.cfg = JSON.stringify((lg.find(l => l.name === 'Ace' && l.k === 'new best') || {}).cfg);
  R.viewers = vw.map(v => v.viewer + ':' + v.run.name).sort();
  // eleven better drivers push Ace out of the top 10; one of them uploading prunes Ace's recording; Ace can no longer upload
  let last;for (let i = 1; i <= 11; i++) last = (await post('Pro' + i, 2000 + i)).d;
  R.pro11 = { rank: last.rank, key: !!last.repKey };
  await j(`/api/lb?board=match&robot=5829&name=Pro11&ts=${last.ts}&key=${last.repKey}`, { method: 'PUT', body: gz });
  const e2 = (await j('/api/lb?board=match&robot=5829')).d.entries;R.acePruned = !(e2.find(e => e.name === 'Ace') || {}).rep;
  R.lateUp = (await j(q(a.repKey), { method: 'PUT', body: gz })).code;
  // owner page: every entry of a board (all=1, owner key), and removing one entry with its recording. The run comes from
  // another player (X-Vercel-Forwarded-For), so this player's posting budget for the flood check below is unchanged.
  R.allNoKey = (await j('/api/lb?board=match&all=1')).code;
  const pubM = (await j('/api/lb?board=match')).d.entries, everyM = (await j('/api/lb?board=match&all=1', { headers: { 'X-Admin-Key': KEY } })).d.entries;
  R.allHasPublic = pubM.every(p => everyM.some(e => e.robot === p.robot && e.name === p.name && e.ts === p.ts)) && everyM.length >= pubM.length;
  const other = { 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': '10.0.0.9' };
  const rm = (await j('/api/lb', { method: 'POST', headers: other, body: JSON.stringify({ board: 'match', name: 'Remove Me', value: 2950, robot: '5829', view: 'ds', rv: 3 }) })).d;
  R.rmUp = (await j(`/api/lb?board=match&robot=5829&name=Remove%20Me&ts=${rm.ts}&key=${rm.repKey}`, { method: 'PUT', headers: { 'X-Vercel-Forwarded-For': '10.0.0.9' }, body: gz })).code;
  const rmE = (await j('/api/lb?board=match&robot=5829')).d.entries.find(e => e.name === 'Remove Me') || {};R.rmRep = !!rmE.rep;
  const del = (o, key = KEY) => j('/api/lb?' + new URLSearchParams(o), { method: 'DELETE', headers: key ? { 'X-Admin-Key': key } : {} });
  R.delNoKey = (await del({ board: 'match', robot: '5829', name: 'Remove Me', ts: rm.ts }, '')).code;
  R.delStale = (await del({ board: 'match', robot: '5829', name: 'Remove Me', ts: rm.ts - 1 })).code;   // a newer best since the page loaded
  R.delNone = (await del({ board: 'match', robot: '5829', name: 'Nobody Here', ts: 1 })).code;
  R.delBadBoard = (await del({ board: 'nope', robot: '5829', name: 'Remove Me', ts: rm.ts })).code;
  R.rmStill = (await j('/api/lb?board=match&robot=5829')).d.entries.some(e => e.name === 'Remove Me' && e.rep);
  const dd = await del({ board: 'match', robot: '5829', name: 'remove me', ts: rm.ts });   // the name in any case
  R.del = [dd.code, dd.d && dd.d.removed && dd.d.removed.name, dd.d && dd.d.removed && dd.d.removed.rep];
  R.rmGone = !(await j('/api/lb?board=match&robot=5829')).d.entries.some(e => e.name === 'Remove Me');
  R.rmRepGone = (await j('/api/lb?board=match&rep=' + rmE.rep)).code;
  R.delAgain = (await del({ board: 'match', robot: '5829', name: 'Remove Me', ts: rm.ts })).code;
  R.rmLog = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY } })).d.logs.some(l => l.k === 'score removed' && l.name === 'Remove Me' && l.value === 2950 && l.rep === true);
  // rooms
  const K1 = 'k'.repeat(20), K2 = 'z'.repeat(20), room = (b) => j('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  R.reg = (await room({ code: 'ABCD', host: 'Sam <b>', drivers: 2, robot: '5829', key: K1 })).code;
  R.list1 = (await j('/api/rooms')).d.rooms.map(r => [r.code, r.host, r.drivers, r.match]);
  await room({ code: 'ABCD', host: 'Sam', drivers: 3, robot: '5829', match: true, key: K1 });R.list2 = (await j('/api/rooms')).d.rooms.map(r => [r.code, r.drivers, r.match]);
  R.taken = (await room({ code: 'ABCD', host: 'Eve', drivers: 1, robot: '9995', key: K2 })).code;
  await j('/api/rooms?code=ABCD&key=' + K2, { method: 'DELETE' });R.afterBadDel = (await j('/api/rooms')).d.rooms.length;
  R.bad = (await room({ code: 'ab', key: K1 })).code;
  await j('/api/rooms?code=ABCD&key=' + K1, { method: 'DELETE' });R.afterDel = (await j('/api/rooms')).d.rooms.length;
  // server rooms (server/dedicated.mjs): a Cloudflare quick-tunnel address is listed, even with no drivers; any other address is dropped
  await room({ code: 'SRVA', host: 'Home server', drivers: 0, robot: '5829', key: K1, ws: 'https://quiet-moon-1234.trycloudflare.com' });
  await room({ code: 'SRVB', host: 'Bad', drivers: 0, robot: '5829', key: K1, ws: 'https://evil.example.com' });
  R.srv = (await j('/api/rooms')).d.rooms.map(r => [r.code, r.drivers, r.ws || null]).sort();
  for (const c of ['SRVA', 'SRVB']) await j('/api/rooms?code=' + c + '&key=' + K1, { method: 'DELETE' });
  R.turn = (await j('/api/turn')).d;R.admin = (await j('/admin')).code;R.page = (await fetch(U + '/')).headers.get('cache-control');
  R.nosniff = (await fetch(U + '/')).headers.get('x-content-type-options');
  // the old Vercel owner log and views (made-up sample): owner key only, cleaned, once
  const old = JSON.stringify({ logs: [{ at: '2026-10-27T03:00:00.000Z', k: 'new best', board: 'match', robot: '5829', name: 'Old <b>', value: 500, rank: 2, cfg: { auto: 'drive', evil: 1 } }, { at: '2026-10-27T03:01:00.000Z', k: '<script>' }],
    views: [{ at: '2026-10-27T03:02:00.000Z', board: 'match', run: { robot: '5829', name: 'David', ts: 1 }, viewer: 'Ann' }] });
  const imp = (k) => j('/api/lb?import=1', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(k ? { 'X-Admin-Key': k } : {}) }, body: old });
  R.impNoKey = (await imp('')).code;
  R.chunkedImport = (await chunked('/api/lb?import=1', { logs: [], views: [], pad: 'x'.repeat(20000) }, { 'X-Admin-Key': KEY })).code;
  const im = await imp(KEY);R.imp = [im.code, im.d.logs, im.d.views];R.impAgain = (await imp(KEY)).code;
  const lg2 = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY } })).d.logs, vw2 = (await j('/api/lb?views=1', { headers: { 'X-Admin-Key': KEY } })).d.views;
  R.impLog = JSON.stringify(lg2.filter(l => l.from === 'vercel'));R.impView = vw2.some(v => v.viewer === 'Ann' && v.run.name === 'David' && v.at === '2026-10-27T03:02:00.000Z');
  // security: owner reads from another website are refused even with the right key; oversized bodies are refused;
  // posting scores faster than 30 a minute is refused; 10 wrong owner keys lock owner reads for that connection
  R.crossSite = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY, Origin: 'https://evil.example' } })).code;
  R.sameSite = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY, Origin: U } })).code;
  R.tooLarge = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'match', pad: 'x'.repeat(20000) }) })).code;
  // The same byte limits apply when HTTP has no Content-Length (fetch streams use chunked transfer).
  R.chunkedScore = (await chunked('/api/lb', { board: 'match', name: 'Too large', value: 1, robot: '5829', view: 'ds', rv: 3, pad: 'x'.repeat(20000) })).code;
  R.chunkedRoom = (await chunked('/api/rooms', { code: 'WXYZ', key: K1, pad: 'x'.repeat(20000) })).code;
  const oversizedReplay = Buffer.alloc(4e6 + 1);oversizedReplay.set(gz);
  R.chunkedReplay = (await j(q(a.repKey), { method: 'PUT', body: streamed(oversizedReplay), duplex: 'half' })).code;
  R.concurrent = [];
  for (const [board, name, values] of [['match', 'Concurrent', [1000, 100]], ['gates', 'Concurrent', [3, 20]]]) {
    const results = await Promise.all(values.map(value => j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': '10.0.0.30' }, body: JSON.stringify({ board, name, value, robot: '5829', view: 'ds', rv: 3 }) })));
    if (results.some(r => r.code !== 200)) throw new Error('concurrent score post refused');
    const entries = (await j(`/api/lb?board=${board}&robot=5829`)).d.entries;
    R.concurrent.push(entries.find(e => e.name === name).value);
  }
  // players behind Vercel (X-Vercel-Forwarded-For) are counted one by one: one player's flood or wrong keys do not
  // stop another, and the Vercel copy may read owner data
  R.vercelOwner = (await j('/api/lb?logs=1', { headers: { 'X-Admin-Key': KEY, Origin: 'https://drive-trainer-5829.vercel.app' } })).code;
  const vpost = (who, i) => j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': who }, body: JSON.stringify({ board: 'match', name: 'V' + i, value: 1, robot: '5829', view: 'ds', rv: 3 }) });
  let vf = 0;for (let i = 0; i < 40; i++) { if ((await vpost('10.0.0.1', i)).code === 429) { vf = i; break; } }
  R.vFlood = [vf, (await vpost('10.0.0.2', 99)).code];
  for (let i = 0; i < 10; i++) await j('/api/lb?views=1', { headers: { 'X-Admin-Key': 'guess-' + i + '-yyyy', 'X-Vercel-Forwarded-For': '10.0.0.3' } });
  R.vLock = [(await j('/api/lb?views=1', { headers: { 'X-Admin-Key': KEY, 'X-Vercel-Forwarded-For': '10.0.0.3' } })).code, (await j('/api/lb?views=1', { headers: { 'X-Admin-Key': KEY, 'X-Vercel-Forwarded-For': '10.0.0.4' } })).code];
  R.chaseMatch = (await post('Chase', 1, '9995', { view: 'chase' })).code;
  R.chaseDrill = (await j('/api/lb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board: 'gates', name: 'Chase', value: 20, robot: '9995', view: 'chase' }) })).code;
  R.missingView = (await post('Missing view', 1, '9995', { view: undefined })).code;
  R.unknownView = (await post('Unknown view', 1, '9995', { view: 'unknown' })).code;
  let flood = 0;for (let i = 0; i < 40; i++) { if ((await post('Flood' + i, 1)).code === 429) { flood = i; break; } }R.floodStopsAt = flood;
  for (let i = 0; i < 10; i++) await j('/api/lb?views=1', { headers: { 'X-Admin-Key': 'guess-' + i + '-xxxx' } });
  R.lockedOut = (await j('/api/lb?views=1', { headers: { 'X-Admin-Key': KEY } })).code;
} catch (e) { console.log('ERROR', e.stack, log.slice(-1500)); stop(1); }
console.log(JSON.stringify(R));
const ok = R.seed.top.join() === 'David,891,true' && R.seed.n >= 10 && R.seedRep === 'application/octet-stream' && R.oldPage === 409 && R.rv1 === 409 && R.rv2 === 409 && R.negative === 400 && R.ownScore.join() === 'true,false,891,true,true' && R.drill === 200 && R.notDs === 400 &&
  R.ace.rank === 1 && R.ace.key && !R.low.key && R.kept.improved === false && R.kept.best === 2000 && R.badKey === 403 && R.notRep === 400 && R.up === 200 && R.aceRep && R.fetched && R.missing === 404 &&
  R.logsNoKey === 404 && R.logsBadKey === 404 && R.logKinds.join() === 'new best,replay posted,replay refused,score kept,score refused' && R.cfg === '{"auto":"drive","stock":true,"mass":58.97,"rotCap":"bdriveb"}' &&
  R.viewers.join() === 'Seeder:David,Viewer x:Ace' && R.pro11.rank === 1 && R.pro11.key && R.acePruned && R.lateUp === 409 &&
  R.allNoKey === 404 && R.allHasPublic && R.rmUp === 200 && R.rmRep && R.delNoKey === 404 && R.delStale === 409 && R.delNone === 404 && R.delBadBoard === 400 && R.rmStill &&
  R.del.join() === '200,Remove Me,true' && R.rmGone && R.rmRepGone === 404 && R.delAgain === 404 && R.rmLog &&
  R.reg === 200 && JSON.stringify(R.list1) === '[["ABCD","Sam b",2,false]]' && JSON.stringify(R.list2) === '[["ABCD",3,true]]' && R.taken === 409 && R.afterBadDel === 1 && R.bad === 400 && R.afterDel === 0 && JSON.stringify(R.srv) === '[["SRVA",0,"https://quiet-moon-1234.trycloudflare.com"],["SRVB",1,null]]' &&
  R.turn.provider === null && R.admin === 200 && R.page === 'no-cache' && R.nosniff === 'nosniff' &&
  R.impNoKey === 404 && R.imp.join() === '200,1,1' && R.impAgain === 409 && R.impView &&
  R.impLog === '[{"at":"2026-10-27T03:00:00.000Z","k":"new best","board":"match","robot":"5829","name":"Old b","value":500,"cfg":{"auto":"drive"},"rank":2,"from":"vercel"}]' &&
  R.crossSite === 404 && R.sameSite === 200 && R.vercelOwner === 200 && R.vFlood[0] === 30 && R.vFlood[1] === 200 && R.vLock.join() === '404,200' && R.tooLarge === 413 &&
  [R.chunkedImport, R.chunkedScore, R.chunkedRoom, R.chunkedReplay].every(c => c === 413) && R.concurrent.join() === '1000,3' &&
  R.chaseMatch === 400 && R.chaseDrill === 400 && R.missingView === 400 && R.unknownView === 400 && R.floodStopsAt > 0 && R.floodStopsAt < 31 && R.lockedOut === 404;
console.log(ok ? 'PASS' : 'FAIL');stop(ok ? 0 : 1);
