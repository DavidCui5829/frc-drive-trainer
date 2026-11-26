// Community robots API (cf/worker.js /api/robots, docs/CAD_IMPORT.md "Robots API") end to end on a local Worker
// (wrangler dev, fresh local D1 + KV): submit and upload a one-triangle GLB built here; the public list hides it while it
// waits; the owner's list shows it with a review token, which (like the upload key and the owner key) opens its profile
// and model; approve -> listed and downloadable by anyone; reject with a reason -> the submitter sees it, the model is
// gone; withdraw; remove; the profile and card text cleaned; every refusal (team, kind, name, size, triangles, profile
// size and required values, GLB magic / version / length / uri / triangles, body too large with and without a length);
// wrong upload keys; the per-minute limit, 3 waiting per player and 40 a day; owner routes with no or a wrong key; the
// activity log. Takes a little over a minute (the per-player limit is per minute).
//   node tests/cfrobots.test.mjs        (runs python3 build.py first if dist/cf is missing)
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url))), CF = path.join(ROOT, 'cf');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfrobots-')), PORT = 8990 + Math.floor(Math.random() * 100), U = `http://127.0.0.1:${PORT}`, KEY = 'owner-robots-key-1';
// wrangler's own entry script under this node (the .bin shim is a shell script on Linux and a .cmd file on Windows)
const dev = spawn(process.execPath, [path.join(CF, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'ADMIN_KEY:' + KEY],
  { cwd: CF, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';dev.stdout.on('data', d => log += d);dev.stderr.on('data', d => log += d);
// Windows: end the whole tree (wrangler's node child and workerd), or they keep the port and the state folder
const kill = () => { if (process.platform !== 'win32') return dev.kill('SIGTERM'); try { execSync(`taskkill /pid ${dev.pid} /T /F`, { stdio: 'ignore' }); } catch (e) {} };
const stop = code => { kill(); try { fs.rmSync(state, { recursive: true, force: true }); } catch (e) {} process.exit(code); };
for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
if (!/Ready on/.test(log)) { console.log(log.slice(-2000)); stop(1); }

// ---- requests: every caller is its own player (X-Vercel-Forwarded-For), so the per-player limits are tested on purpose only
let nextIp = 1;
const ip = () => '10.1.' + Math.floor(nextIp / 250) + '.' + (nextIp++ % 250 + 1);
const j = async (p, o = {}) => { const r = await fetch(U + p, o); let d = null; try { d = await r.clone().json(); } catch (e) {} return { code: r.status, d, r }; };
const H = (who, extra = {}) => ({ 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': who || ip(), ...extra });
const OWN = { 'X-Admin-Key': KEY };
const submit = (body, who) => j('/api/robots', { method: 'POST', headers: H(who), body: JSON.stringify(body) });
const upload = (id, key, bytes, who) => j(`/api/robots?id=${id}&key=${key}`, { method: 'PUT', headers: { 'X-Vercel-Forwarded-For': who || ip() }, body: bytes });
const pending = (h = OWN) => j('/api/robots?pending=1', { headers: h });
const list = async () => (await j('/api/robots')).d.robots;

// ---- a GLB: header, JSON chunk (padded with spaces), optional BIN chunk
function glb(json, bin, { magic = 'glTF', version = 2, lenDelta = 0 } = {}) {
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
  const jb = pad(Buffer.from(JSON.stringify(json)), 0x20), bb = bin ? pad(bin, 0) : null;
  const total = 12 + 8 + jb.length + (bb ? 8 + bb.length : 0), h = Buffer.alloc(20);
  h.write(magic, 0, 'latin1');h.writeUInt32LE(version, 4);h.writeUInt32LE(total + lenDelta, 8);h.writeUInt32LE(jb.length, 12);h.writeUInt32LE(0x4e4f534a, 16);
  const parts = [h, jb];
  if (bb) { const bh = Buffer.alloc(8);bh.writeUInt32LE(bb.length, 0);bh.writeUInt32LE(0x004e4942, 4);parts.push(bh, bb); }
  return Buffer.concat(parts);
}
// one triangle: three float32 positions and three uint16 indices
const BIN = Buffer.concat([Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer), Buffer.from(new Uint16Array([0, 1, 2]).buffer)]);
const TRI = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'chassis' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  buffers: [{ byteLength: 44 }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }],
  accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }, { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }] };
const GOOD = glb(TRI, BIN);
const variant = f => { const t = JSON.parse(JSON.stringify(TRI)); f(t); return glb(t, BIN); };

// ---- a submission: the profile is shaped like a ROBOTS entry (src/sim_src.html)
const PROFILE = { name: 'Test bot', kind: 'turret', mass: 55, moi: 6, modX: 0.27, modY: 0.27, hx: 0.42, hy: 0.42, height: 0.5, cap: 40,
  shot: { hubHood: [[1, 20.5], [2, 25]], rate: 12 }, hop: { blocks: [{ x0: -1, x1: 0.035 }], ext: { map: 'deploy', len: 0.3 } } };
const robot = (team, extra = {}, profile = {}) => ({ team, name: 'Bot ' + team, by: 'Tester', kind: 'turret', size: GOOD.length, tris: 1, info: { num: String(team), name: 'Testers', loc: 'Houston, TX', tags: ['Turret'] },
  profile: { ...PROFILE, ...profile }, ...extra });
// sorted-key JSON, to compare cleaned profiles
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);

const R = {};
try {
  // CORS preflight answers the methods the editor uses
  const pre = await fetch(U + '/api/robots', { method: 'OPTIONS' });R.preflight = [pre.status, /PUT/.test(pre.headers.get('access-control-allow-methods')) && /DELETE/.test(pre.headers.get('access-control-allow-methods'))];
  // the per-player waiting cap needs 4 submissions from one player more than a minute apart: the first 3 go in now
  const PC = '10.9.9.9', pc = [];
  for (let i = 0; i < 3; i++) pc.push((await submit(robot(7000 + i), PC)).d);
  R.pcFirst = pc.map(d => !!(d && d.id));

  // ---- A: submit with junk in the profile and the card, upload, review while pending, approve
  const junk = { model: '/evil.glb', key: 'x', recolor: [[1, 2]], _draft: true, big: 1e9, tiny: 0.1234567, txt: '<script>alert(1)</script>-long-string-over-24',
    deep: { a: { b: { c: { d: 1 } } } }, arr: Array(70).fill(1), nul: null, mixed: [1, 'a', null], 'bad-key': 1, flag: true, fn: '() => 1' };
  const a = await submit(robot(1234, { name: 'Ace <b>', by: 'Sam <i>', tris:350000, info: { num: '1234567890', name: 'Test <b>Bots</b> & "co"', loc: "Sam's garage, Houston", tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], extra: 1 } }, junk));
  R.submitA = [a.code, /^c[0-9a-f]{8}$/.test(a.d.id), /^[0-9a-f]{32}$/.test(a.d.upKey), a.d.status];
  const A = a.d;
  R.statusA0 = (await j(`/api/robots?status=${A.id}&key=${A.upKey}`)).d;
  R.statusWrongKey = (await j(`/api/robots?status=${A.id}&key=${'0'.repeat(32)}`)).code;
  // GLB refusals (the robot stays waiting for its upload) and a wrong key
  R.upWrongKey = (await upload(A.id, '0'.repeat(32), GOOD)).code;
  R.upMagic = (await upload(A.id, A.upKey, glb(TRI, BIN, { magic: 'gLTF' }))).d.error;
  R.upVersion = (await upload(A.id, A.upKey, glb(TRI, BIN, { version: 1 }))).d.error;
  R.upLength = (await upload(A.id, A.upKey, glb(TRI, BIN, { lenDelta: 4 }))).d.error;
  R.upBufUri = (await upload(A.id, A.upKey, variant(t => { t.buffers[0].uri = 'https://evil.example/x.bin'; }))).d.error;
  R.upImgUri = (await upload(A.id, A.upKey, variant(t => { t.images = [{ uri: 'data:image/png;base64,AAAA' }]; }))).d.error;
  R.upTris = (await upload(A.id, A.upKey, variant(t => { t.accessors[1].count = 1050003; }))).d.error;
  // a mesh drawn by many nodes counts once per node: 116667 nodes x 3 triangles
  R.upInstTris = (await upload(A.id, A.upKey, variant(t => { t.accessors[1].count = 9; t.nodes = Array.from({ length: 116667 }, () => ({ mesh: 0 })); t.scenes[0].nodes = t.nodes.map((n, i) => i); }))).d.error;
  R.upNotGlb = (await upload(A.id, A.upKey, Buffer.from('hello world, not a model at all'))).d.error;
  R.statusA1 = (await j(`/api/robots?status=${A.id}&key=${A.upKey}`)).d.status;
  const up = await upload(A.id, A.upKey, GOOD);R.upA = [up.code, up.d.status, up.d.tris, up.d.size === GOOD.length];
  R.upAgain = (await upload(A.id, A.upKey, GOOD)).code;
  R.statusA2 = (await j(`/api/robots?status=${A.id}&key=${A.upKey}`)).d;
  // pending: not public; the review token, upload key and owner key open it
  R.listPending = (await list()).some(r => r.id === A.id);
  R.modelAnon = (await j(`/api/robots?model=${A.id}`)).code;
  R.pendNoKey = (await pending({})).code;R.pendBadKey = (await pending({ 'X-Admin-Key': 'wrong-key-123' })).code;
  const pl = await pending(), pa = pl.d.robots.find(r => r.id === A.id);
  R.pendA = pa && [pa.status, pa.by, pa.team, pa.name, pa.size === GOOD.length, pa.tris, /^[0-9a-f]{32}$/.test(pa.t), pa.decided, !!pa.at, pa.why];
  R.pendOrder = pl.d.robots[0].status;
  // the robot editor's size-rule results travel in the profile and show in the owner's list (none for a robot sent without)
  const RULES = { ok: false, perimeter: 2.8524, startTop: 0.61, top: 0.79, reach: { front: 0.33, back: 0, right: 0, left: 0 }, sides: 1, fails: ['R104', 'R107', 'R105'] };
  const ruled = (await submit(robot(4321, {}, { rules: RULES }), '10.0.0.77')).d, withRules = (await pending()).d.robots;
  R.rulesC = JSON.stringify(withRules.find(r => r.id === ruled.id)?.rules);R.rulesA = withRules.find(r => r.id === A.id)?.rules;
  const T = pa.t;
  const rv = await j(`/api/robots?review=${A.id}&t=${T}`);R.review = rv.d && [rv.code, rv.d.status, rv.d.team, rv.d.name, rv.d.kind, 'by' in rv.d];
  R.reviewBadT = (await j(`/api/robots?review=${A.id}&t=${'0'.repeat(32)}`)).code;
  const sameBytes = async r => Buffer.compare(Buffer.from(await r.arrayBuffer()), GOOD) === 0;
  const mt = await fetch(U + `/api/robots?model=${A.id}&t=${T}`);R.modelT = [mt.status, mt.headers.get('content-type'), mt.headers.get('cache-control'), await sameBytes(mt)];
  R.modelKey = (await j(`/api/robots?model=${A.id}&key=${A.upKey}`)).code;
  R.modelOwner = (await j(`/api/robots?model=${A.id}`, { headers: OWN })).code;
  R.modelBadT = (await j(`/api/robots?model=${A.id}&t=${'0'.repeat(32)}`)).code;
  // owner routes need the key (404 like the other owner routes)
  R.approveNoKey = (await j(`/api/robots?approve=${A.id}`, { method: 'POST' })).code;
  R.approveBadKey = (await j(`/api/robots?approve=${A.id}`, { method: 'POST', headers: { 'X-Admin-Key': 'wrong-key-456' } })).code;
  R.rejectNoKey = (await j(`/api/robots?reject=${A.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ why: 'x' }) })).code;
  R.removeNoKey = (await j(`/api/robots?remove=${A.id}`, { method: 'DELETE' })).code;
  R.removeBadKey = (await j(`/api/robots?remove=${A.id}`, { method: 'DELETE', headers: { 'X-Admin-Key': 'wrong-key-789' } })).code;
  R.stillPending = (await j(`/api/robots?status=${A.id}&key=${A.upKey}`)).d.status;
  // approve: listed with its cleaned profile and card, and the model downloads for anyone
  R.approve = (await j(`/api/robots?approve=${A.id}`, { method: 'POST', headers: OWN })).d;
  R.approveAgain = (await j(`/api/robots?approve=${A.id}`, { method: 'POST', headers: OWN })).code;
  const la = (await list()).find(r => r.id === A.id);
  R.listA = la && [la.team, la.name, la.kind, la.size === GOOD.length, !!la.at, 'by' in la, 'upKey' in la];
  R.profileA = la && canon(la.profile);
  R.infoA = la && JSON.stringify(la.info);
  const ma = await fetch(U + `/api/robots?model=${A.id}`);
  R.modelPublic = [ma.status, ma.headers.get('content-type'), ma.headers.get('x-content-type-options'), ma.headers.get('access-control-allow-origin'), ma.headers.get('cache-control'), await sameBytes(ma)];
  R.withdrawApproved = (await j(`/api/robots?id=${A.id}&key=${A.upKey}`, { method: 'DELETE' })).code;

  // ---- B: rejected with a reason (a reason is required); the model is deleted
  const B = (await submit(robot(2345))).d;await upload(B.id, B.upKey, GOOD);
  const tB = (await pending()).d.robots.find(r => r.id === B.id).t;
  R.rejectNoWhy = (await j(`/api/robots?reject=${B.id}`, { method: 'POST', headers: { ...OWN, 'Content-Type': 'application/json' }, body: '{}' })).code;
  R.reject = (await j(`/api/robots?reject=${B.id}`, { method: 'POST', headers: { ...OWN, 'Content-Type': 'application/json' }, body: JSON.stringify({ why: "Bumpers don't match <b>" + 'x'.repeat(200) }) })).d;
  R.statusB = (await j(`/api/robots?status=${B.id}&key=${B.upKey}`)).d;
  R.modelB = [(await j(`/api/robots?model=${B.id}&t=${tB}`)).code, (await j(`/api/robots?model=${B.id}`, { headers: OWN })).code];
  R.reviewB = (await j(`/api/robots?review=${B.id}&t=${tB}`)).d.status;
  R.approveRejected = (await j(`/api/robots?approve=${B.id}`, { method: 'POST', headers: OWN })).code;
  R.listB = (await list()).some(r => r.id === B.id);

  // ---- leaderboards: a published community robot has its own; a rejected or unknown one is refused (not filed as MK5n)
  const score = (robot, name, value) => j('/api/lb', { method: 'POST', headers: H(), body: JSON.stringify({ board: 'match', name, value, robot, view: 'ds', rv: 3 }) });
  const sA = await score(A.id, 'Comm Driver', 123), sB = await score(B.id, 'Comm Driver', 99), sX = await score('cdeadbeef', 'Comm Driver', 98), sY = await score('nope', 'Comm Driver', 97);
  const lbA = (await j(`/api/lb?board=match&robot=${A.id}`)).d.entries;
  R.lbComm = { a: [sA.code, !!(sA.d && sA.d.ok)], refused: [sB, sX, sY].map(r => r.code + ' ' + (r.d && r.d.error)), list: lbA.map(e => [e.name, e.value, e.robot].join(':')),
    mk5n: (await j('/api/lb?board=match&robot=mk5n')).d.entries.some(e => e.name === 'Comm Driver') };
  // its top runs keep replays, as 5829's and 9995's do: the run's key uploads the recording, and the board entry carries it
  const rq = new URLSearchParams({ board: 'match', robot: A.id, name: 'Comm Driver', ts: String(sA.d && sA.d.ts), key: String(sA.d && sA.d.repKey) });
  R.commRep = { key: !!(sA.d && sA.d.repKey), put: (await fetch(U + '/api/lb?' + rq, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: new TextEncoder().encode('DTR1 community replay') })).status,
    listed: (await j(`/api/lb?board=match&robot=${A.id}`)).d.entries.some(e => e.name === 'Comm Driver' && e.rep) };

  // ---- C: withdrawn by its submitter (a wrong key cannot)
  const C = (await submit(robot(3456))).d;await upload(C.id, C.upKey, GOOD);
  const tC = (await pending()).d.robots.find(r => r.id === C.id).t;
  R.withdrawBadKey = (await j(`/api/robots?id=${C.id}&key=${'0'.repeat(32)}`, { method: 'DELETE' })).code;
  R.withdraw = (await j(`/api/robots?id=${C.id}&key=${C.upKey}`, { method: 'DELETE' })).d;
  R.statusC = (await j(`/api/robots?status=${C.id}&key=${C.upKey}`)).d;
  R.modelC = (await j(`/api/robots?model=${C.id}&t=${tC}`)).code;
  R.reviewC = (await j(`/api/robots?review=${C.id}&t=${tC}`)).code;
  R.withdrawAgain = (await j(`/api/robots?id=${C.id}&key=${C.upKey}`, { method: 'DELETE' })).code;
  R.pendHasC = (await pending()).d.robots.some(r => r.id === C.id);

  // ---- D: a 5 MB model (above the 4 MB recording limit, under the 7 MB robot limit); too large with and without a length
  const D = (await submit(robot(4567, { size: 5e6 }))).d;
  const big = n => glb(TRI, Buffer.concat([BIN, Buffer.alloc(n - BIN.length)]));
  const huge = Buffer.alloc(7e6 + 1000);
  R.upTooLarge = (await upload(D.id, D.upKey, huge)).code;
  // the same body streamed with no Content-Length: the Worker counts the bytes as they arrive
  const stream = new ReadableStream({ start(c) { for (let i = 0; i < 71; i++) c.enqueue(new Uint8Array(100000)); c.close(); } });
  R.upChunked = (await j(`/api/robots?id=${D.id}&key=${D.upKey}`, { method: 'PUT', headers: { 'X-Vercel-Forwarded-For': ip() }, body: stream, duplex: 'half' })).code;
  const bigBody = big(5e6), ub = await upload(D.id, D.upKey, bigBody);R.upBig = [ub.code, ub.d.size === bigBody.length];
  const md = await fetch(U + `/api/robots?model=${D.id}`, { headers: OWN });R.modelBig = md.status === 200 && Buffer.from(await md.arrayBuffer()).length === bigBody.length;

  // ---- submission refusals (each from its own player)
  const code = async b => { const r = await submit(b);return r.code + ' ' + (r.d && r.d.error); };
  R.refuse = {
    teamLetters: await code(robot('12a4')), teamLong: await code(robot('123456')), teamMissing: await code(robot(undefined)),
    kind: await code(robot(5001, { kind: 'swerve' })), name: await code(robot(5002, { name: '<<>>' })),
    sizeBig: await code(robot(5003, { size: 7e6 + 1 })), sizeMissing: await code(robot(5004, { size: undefined })),
    tris: await code(robot(5005, { tris: 350001 })), noProfile: await code(robot(5006, { profile: [1, 2] })),
    noMass: await code(robot(5007, {}, { mass: undefined })), massHigh: await code(robot(5008, {}, { mass: 100 })), massText: await code(robot(5009, {}, { mass: '55' })),
    modX: await code(robot(5010, {}, { modX: 0.05 })), hy: await code(robot(5011, {}, { hy: 0.9 })),
    hugeProfile: await code(robot(5012, {}, { pad: Array(4000).fill(1.5) })), notJson: (await j('/api/robots', { method: 'POST', headers: H(), body: '{nope' })).code,
  };
  const chunkedJson = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify(robot(5013, {}, { pad: 'x'.repeat(20000) })))); c.close(); } });
  R.refuse.hugeChunked = (await j('/api/robots', { method: 'POST', headers: H(), body: chunkedJson, duplex: 'half' })).code;
  // 3 submissions a minute per player
  const RL = '10.8.8.8', rl = [];for (let i = 0; i < 4; i++) { const r = await submit(robot('x'), RL);rl.push(r.code + ' ' + r.d.error); }R.rateLimit = rl;

  // ---- remove A (published): unlisted, model gone, not in the owner's list
  R.remove = (await j(`/api/robots?remove=${A.id}`, { method: 'DELETE', headers: OWN })).d;
  R.afterRemove = [(await list()).some(r => r.id === A.id), (await j(`/api/robots?model=${A.id}`)).code, (await pending()).d.robots.some(r => r.id === A.id),
    (await j(`/api/robots?status=${A.id}&key=${A.upKey}`)).d.status, (await j(`/api/robots?review=${A.id}&t=${T}`)).code];
  R.removeAgain = (await j(`/api/robots?remove=${A.id}`, { method: 'DELETE', headers: OWN })).code;

  // ---- 3 waiting per player: the 4th (a minute after the first, so not the per-minute limit) is refused until one is
  // withdrawn. Waiting a minute from here also empties the per-connection window (60 submissions a minute) for the
  // daily test below.
  await new Promise(r => setTimeout(r, 61000));
  const p4 = await submit(robot(7003), PC);R.pcCap = p4.code + ' ' + p4.d.error;
  await j(`/api/robots?id=${pc[0].id}&key=${pc[0].upKey}`, { method: 'DELETE' });
  R.pcAfterWithdraw = (await submit(robot(7004), PC)).code;

  // ---- 40 a day in total: every row of the last 24 h counts, whatever its status
  let made = 0, dayCode = '';
  for (let i = 0; i < 45; i++) { const r = await submit(robot(8000 + i));if (r.code === 200) made++;else { dayCode = r.code + ' ' + r.d.error;break; } }
  const all = (await pending()).d.robots.length;
  R.daily = [made, dayCode];R.dailyRows = all;

  // ---- the activity log has every robot event
  const lg = (await j('/api/lb?logs=1', { headers: OWN })).d.logs.filter(l => /^robot /.test(l.k));
  R.logKinds = [...new Set(lg.map(l => l.k))].sort();
  const rej = lg.find(l => l.k === 'robot rejected');R.logReject = rej && [rej.robot, rej.rname, rej.name, rej.id === B.id, rej.why === R.reject.why];
  R.logRefusedWhy = [...new Set(lg.filter(l => l.k === 'robot refused').map(l => l.why))].sort();
} catch (e) { console.log('ERROR', e.stack, log.slice(-1500)); stop(1); }
console.log(JSON.stringify(R));

const PROFILE_A = canon({ name: 'Test bot', kind: 'turret', mass: 55, moi: 6, modX: 0.27, modY: 0.27, hx: 0.42, hy: 0.42, height: 0.5, cap: 40,
  shot: { hubHood: [[1, 20.5], [2, 25]], rate: 12 }, hop: { blocks: [{ x0: -1, x1: 0.035 }], ext: { map: 'deploy', len: 0.3 } },
  tiny: 0.12346, txt: 'scriptalert1script-long-', deep: { a: { b: {} } }, arr: Array(64).fill(1), flag: true, fn: '  1' });
const checks = {
  preflight: R.preflight.join() === '204,true',
  submit: R.pcFirst.join() === 'true,true,true' && R.submitA.join() === '200,true,true,uploading' && R.statusA0.status === 'uploading' && R.statusA0.why === '' && R.statusWrongKey === 403,
  glbRefused: R.upWrongKey === 403 && R.upMagic === 'not a GLB' && R.upVersion === 'not glTF 2' && R.upLength === 'GLB length does not match' &&
    R.upBufUri === 'external files (uri) are not allowed' && R.upImgUri === 'external files (uri) are not allowed' && R.upTris === 'too many triangles' &&
    R.upInstTris === 'too many triangles' && R.upNotGlb === 'not a GLB' && R.statusA1 === 'uploading',
  upload: R.upA.join() === '200,pending,1,true' && R.upAgain === 409 && R.statusA2.status === 'pending',
  pending: R.listPending === false && R.modelAnon === 404 && R.pendNoKey === 404 && R.pendBadKey === 404 && R.pendOrder === 'pending' &&
    R.rulesC === '{"ok":false,"perimeter":2.8524,"startTop":0.61,"top":0.79,"reach":{"front":0.33,"back":0,"right":0,"left":0},"sides":1,"fails":["R104","R107","R105"]}' && R.rulesA === null &&
    JSON.stringify(R.pendA) === '["pending","Sam i","1234","Ace b",true,1,true,null,true,""]',
  review: R.review.join() === '200,pending,1234,Ace b,turret,false' && R.reviewBadT === 404 &&
    R.modelT.join() === '200,model/gltf-binary,no-store,true' && R.modelKey === 200 && R.modelOwner === 200 && R.modelBadT === 404,
  ownerOnly: R.approveNoKey === 404 && R.approveBadKey === 404 && R.rejectNoKey === 404 && R.removeNoKey === 404 && R.removeBadKey === 404 && R.stillPending === 'pending',
  approve: R.approve.status === 'approved' && R.approveAgain === 409 && R.listA.join() === '1234,Ace b,turret,true,true,false,false' && R.profileA === PROFILE_A &&
    R.infoA === '{"num":"12345678","name":"Test bBots/b co","loc":"Sam’s garage, Houston","tags":["a","b","c","d","e","f"]}' &&
    R.modelPublic.join() === '200,model/gltf-binary,nosniff,*,public, max-age=300,true' && R.withdrawApproved === 409,
  reject: R.rejectNoWhy === 400 && R.reject.status === 'rejected' && R.reject.why.length === 120 && R.reject.why.startsWith('Bumpers don’t match b') &&
    R.statusB.status === 'rejected' && R.statusB.why === R.reject.why && R.modelB.join() === '404,404' && R.reviewB === 'rejected' && R.approveRejected === 409 && R.listB === false,
  withdraw: R.withdrawBadKey === 403 && R.withdraw.status === 'removed' && R.statusC.status === 'removed' && R.statusC.why === 'withdrawn by the submitter' &&
    R.modelC === 404 && R.reviewC === 404 && R.withdrawAgain === 409 && R.pendHasC === false,
  sizes: R.upTooLarge === 413 && R.upChunked === 413 && R.upBig.join() === '200,true' && R.modelBig,
  refusals: R.refuse.teamLetters === '400 invalid team number' && R.refuse.teamLong === '400 invalid team number' && R.refuse.teamMissing === '400 invalid team number' &&
    R.refuse.kind === '400 invalid kind' && R.refuse.name === '400 invalid name' && R.refuse.sizeBig === '413 model too large' && R.refuse.sizeMissing === '400 invalid size' &&
    R.refuse.tris === '400 too many triangles' && R.refuse.noProfile === '400 invalid profile' && R.refuse.noMass === '400 invalid profile: mass' &&
    R.refuse.massHigh === '400 invalid profile: mass' && R.refuse.massText === '400 invalid profile: mass' && R.refuse.modX === '400 invalid profile: modX' &&
    R.refuse.hy === '400 invalid profile: hy' && R.refuse.hugeProfile === '413 too large' && R.refuse.notJson === 400 && R.refuse.hugeChunked === 413,
  rateLimit: R.rateLimit.join() === '400 invalid team number,400 invalid team number,400 invalid team number,429 too many requests',
  remove: R.remove.status === 'removed' && R.afterRemove.join() === 'false,404,false,removed,404' && R.removeAgain === 409,
  perPlayer: R.pcCap === '429 too many robots waiting for approval' && R.pcAfterWithdraw === 200,
  // rows so far: 3 (PC) + A, B, C, D + 1 (PC after the withdraw) = 8, so 32 more reach 40
  daily: R.daily.join() === '31,429 too many robots today',   // 9 earlier submissions today (one with size-rule results)
  lbComm: R.lbComm.a.join() === '200,true' && R.lbComm.refused.every(x => x === '400 unknown robot') && R.lbComm.list.join() === 'Comm Driver:123:' + R.approve.id && !R.lbComm.mk5n,
  commReplay: R.commRep.key && R.commRep.put === 200 && R.commRep.listed,
  log: R.logKinds.filter(k => !/^score/.test(k)).join() === 'robot approved,robot refused,robot rejected,robot removed,robot submitted,robot uploaded' &&
    R.logReject && R.logReject.join() === '2345,Bot 2345,Tester,true,true' &&
    ['not a GLB', 'too many triangles', 'invalid kind', 'too many robots today', 'too many robots waiting for approval'].every(w => R.logRefusedWhy.includes(w)),
};
const bad = Object.keys(checks).filter(k => !checks[k]);
console.log(bad.length ? 'failed checks: ' + bad.join(', ') : 'all checks passed');
console.log(bad.length ? 'FAIL' : 'PASS');stop(bad.length ? 1 : 0);
