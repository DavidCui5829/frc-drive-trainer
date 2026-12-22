// FRC Drive Trainer on Cloudflare (free plan). One Worker serves the static site (dist/cf, written by build.py) and the
// APIs that used to be Vercel functions (deploy/api): the leaderboard with top-10 recordings (/api/lb), the open-rooms
// list (/api/rooms), TURN relay logins (/api/turn) and the owner page (/admin); plus community robots (/api/robots,
// docs/CAD_IMPORT.md).
// Storage: scores, rooms, replay views, community robots and the activity log in D1 (SQLite, binding DB); recordings and
// robot models in KV (binding REPLAYS). Tables are created on first use, and the scores and recordings saved from the
// Vercel store are loaded once from dist/cf/seed (seed recordings keep being served from there). Free-plan limits (100k
// requests and 100k D1 writes a day, 1k KV writes a day) are far above what the team uses.
// Owner-only reads (activity log, replay views, the owner page's data) need the ADMIN_KEY secret, set in the Worker's
// settings; without it they answer 404. TURN: same variables as deploy/api/turn.js.
import ADMIN_PAGE from './admin.html';
import { handleAuth } from './auth.mjs';

const TOP = 10, REP_MAX = 4e6, ROOM_MAX = 6, ROOM_TTL = 150000, LOG_DAYS = 90, JSON_MAX = 16384;
// Future single-player matches post the own-alliance score, including human-player points. Older scoring pages are refused.
const BOARDS = {
  match:   { hi: true, min: 0, max: 3000 },
  // online practice matches with 2 or 3 drivers on one alliance and nobody on the other: one entry per team of drivers
  match2v0: { hi: true, min: 0, max: 4000, team: 2 },
  match3v0: { hi: true, min: 0, max: 5000, team: 3 },
  targets: { min: 0.3, max: 60 },
  gates:   { min: 3,   max: 300 },
  aim:     { min: 1,   max: 300 },
  snaps:   { min: 0.2, max: 30 },
  cycles:  { min: 2,   max: 120 },
  calls:   { min: 0.2, max: 30 },
};
const ROBOTS = ['5829', '9995', 'mk5n'];
// a robot with leaderboards: a built-in one, or a published (approved) community robot by its id (c + 8 hex)
async function boardRobot(env, r) {
  r = String(r || '');
  if (ROBOTS.includes(r)) return r;
  if (!/^c[0-9a-f]{8}$/.test(r)) return null;
  const row = await env.DB.prepare('SELECT status FROM robots WHERE id = ?').bind(r).first().catch(() => null);
  return row && row.status === 'approved' ? r : null;
}
const cleanName = s => String(s || '').replace(/[^A-Za-z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const hex = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
const repId = (robot, name, ts) => `${robot}_${hex(name)}_${ts}`;
const CFG_KEYS = ['auto', 'stock', 'mass', 'moi', 'bumperIn', 'mu', 'battR', 'speedAt12', 'rotCap', 'supplyLimit', 'slipCurrent', 'steerKP', 'steerKD', 'pro', 'speedLimit', 'fuelCount', 'pieces', 'net', 'tol'];
const cleanCfg = c => {
  if (!c || typeof c !== 'object') return null;
  const o = {};
  for (const k of CFG_KEYS) {
    const v = c[k];
    if (typeof v === 'number' && Number.isFinite(v)) o[k] = Math.round(v * 1e4) / 1e4;
    else if (typeof v === 'boolean') o[k] = v;
    else if (typeof v === 'string') o[k] = v.slice(0, 12).replace(/[^\w.-]/g, '');
  }
  return Object.keys(o).length ? o : null;
};
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key' };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...CORS } });

// ---------- abuse limits ----------
// The pages on Vercel (for school networks that block workers.dev) reach this Worker through Vercel, so every player
// arrives from Vercel's connection; Vercel names the player in X-Vercel-Forwarded-For (it overwrites any value a browser
// sends). Limits count per player, and per connection with a higher cap, because a direct caller could fake that header.
const conn = req => req.headers.get('CF-Connecting-IP') || 'local';
const player = req => { const v = (req.headers.get('X-Vercel-Forwarded-For') || '').split(',')[0].trim(); return v ? 'v:' + v.slice(0, 64) : conn(req); };
// the site's own pages: this Worker's address, the short Pages address and the Vercel copy
const ORIGINS = ['https://5829-sim.pages.dev', 'https://drive-trainer-5829.vercel.app'];
// writes per player per minute, counted in this Worker instance: enough for any driver, too few to flood the free
// plan's daily writes (CONN_X times that per connection). robot: community robot submissions; robotUp: their model
// uploads (each can read a 7 MB body)
const LIMITS = { score: 30, replay: 10, room: 30, robot: 3, robotUp: 10 }, CONN_X = 20, hits = new Map();
function count(k) {
  const now = Date.now(), h = (hits.get(k) || []).filter(t => now - t < 60000);
  h.push(now); hits.set(k, h);
  return h.length;
}
function tooMany(req, kind) {
  if (hits.size > 5000) hits.clear();
  const byPlayer = count(kind + '|p|' + player(req)), byConn = count(kind + '|c|' + conn(req));
  return byPlayer > LIMITS[kind] || byConn > LIMITS[kind] * CONN_X;
}
// constant-time comparison of the owner key
function sameKey(a, b) {
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return d === 0;
}

// ---------- storage setup (once per Worker instance) ----------
let ready = null;
function init(env) {
  if (!ready) ready = setup(env).catch(e => { ready = null; throw e; });
  return ready;
}
async function setup(env) {
  await env.DB.batch([
    'CREATE TABLE IF NOT EXISTS scores (board TEXT NOT NULL, robot TEXT NOT NULL, name TEXT NOT NULL, lname TEXT NOT NULL, value REAL NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (board, robot, lname))',
    // the leaderboard's order (per robot, best first: points down, times up; team boards rank all teams together), so showing
    // a board reads the rows it shows and not every driver's (the free plan counts rows read)
    'CREATE INDEX IF NOT EXISTS scores_hi ON scores (board, robot, value DESC, ts)',
    'CREATE INDEX IF NOT EXISTS scores_lo ON scores (board, robot, value, ts)',
    'CREATE INDEX IF NOT EXISTS scores_all ON scores (board, value DESC, ts)',
    'CREATE TABLE IF NOT EXISTS reps (board TEXT NOT NULL, id TEXT NOT NULL, src TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (board, id))',
    'CREATE TABLE IF NOT EXISTS views (at INTEGER NOT NULL, board TEXT, robot TEXT, name TEXT, ts INTEGER, viewer TEXT)',
    'CREATE TABLE IF NOT EXISTS logs (at INTEGER NOT NULL, ev TEXT NOT NULL)',
    "CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, host TEXT, drivers INTEGER, robot TEXT, match INTEGER, hash TEXT, at INTEGER, privacy TEXT NOT NULL DEFAULT 'public')",
    'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)',
    'CREATE TABLE IF NOT EXISTS fails (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)',
    // community robots: profile and info are cleaned JSON; who is a keyed hash of the submitting player (for the
    // per-player limit, no address is stored); the model is in KV robot:<id>
    'CREATE TABLE IF NOT EXISTS robots (id TEXT PRIMARY KEY, team TEXT NOT NULL, name TEXT NOT NULL, author TEXT NOT NULL, kind TEXT NOT NULL, profile TEXT NOT NULL, info TEXT NOT NULL, size INTEGER NOT NULL, tris INTEGER NOT NULL, status TEXT NOT NULL, why TEXT, who TEXT NOT NULL, at INTEGER NOT NULL, decided INTEGER)',
  ].map(q => env.DB.prepare(q)));
  // server rooms (server/dedicated.mjs) carry the address of the server that hosts them; added to older tables
  try { await env.DB.prepare('ALTER TABLE rooms ADD COLUMN ws TEXT').run(); } catch (e) { /* already there */ }

  // Upgrade existing room listings without replacing them; legacy rooms remain public.
  const roomColumns = await env.DB.prepare('PRAGMA table_info(rooms)').all();
  if (!roomColumns.results.some(column => column.name === 'privacy')) {
    try { await env.DB.prepare("ALTER TABLE rooms ADD COLUMN privacy TEXT NOT NULL DEFAULT 'public'").run(); }
    catch (error) {
      // Another cold Worker may have performed the same migration concurrently.
      const columns = await env.DB.prepare('PRAGMA table_info(rooms)').all();
      if (!columns.results.some(column => column.name === 'privacy')) throw error;
    }
  }
  const seeded = await env.DB.prepare("SELECT v FROM meta WHERE k = 'seeded'").first();
  if (seeded) return;
  // scores and recordings saved from the Vercel store (cf/seed, copied to dist/cf/seed by build.py; public data only:
  // replay views and the activity log are private and are not in the repository)
  const r = await env.ASSETS.fetch(new Request('https://assets.local/seed/seed.json'));
  if (r.ok) {
    const S = await r.json(), st = [];
    for (const e of S.scores || []) {
      const name = cleanName(e.name);
      if (!BOARDS[e.board] || !ROBOTS.includes(e.robot) || !name) continue;
      st.push(env.DB.prepare('INSERT OR IGNORE INTO scores (board, robot, name, lname, value, ts) VALUES (?, ?, ?, ?, ?, ?)').bind(e.board, e.robot, name, name.toLowerCase(), +e.value, +e.ts));
    }
    for (const p of S.reps || []) st.push(env.DB.prepare("INSERT OR IGNORE INTO reps (board, id, src, at) VALUES (?, ?, 'seed', ?)").bind(p.board, p.id, Date.now()));
    if (st.length) await env.DB.batch(st);
  }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('seeded', ?)").bind(String(Date.now())).run();
}

// the upload key is an HMAC of the run, so only the page that posted it can attach a recording; the secret is made once
// and kept in the database. Community robots use the same secret for their upload keys and review tokens.
let hmacKey = null;
async function sign(env, msg) {
  if (!hmacKey) {
    let row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'repsecret'").first();
    if (!row) {
      const a = crypto.getRandomValues(new Uint8Array(32)), v = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
      await env.DB.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('repsecret', ?)").bind(v).run();
      row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'repsecret'").first();
    }
    hmacKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(row.v), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  }
  const sig = await crypto.subtle.sign('HMAC', hmacKey, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const repKey = (env, board, robot, name, ts) => sign(env, [board, robot, name.toLowerCase(), ts].join('|'));

// ---------- what is kept, and for how long ----------
// Activity-log entries and replay views: LOG_DAYS. Wrong owner keys: an hour (the lock they count toward). Rooms: until
// they close. Deleted once a day at most, on the first API request after a day in any Worker instance (free, no timer
// needed); it used to happen only when the owner opened the log, and never for views and wrong keys.
let swept = 0;
async function sweep(env, now = Date.now()) {
  if (now - swept < 3600e3) return;
  swept = now;
  const last = await env.DB.prepare("SELECT v FROM meta WHERE k = 'swept'").first();
  if (last && now - Number(last.v) < 864e5) return;
  const old = now - LOG_DAYS * 864e5;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM logs WHERE at < ?').bind(old),
    env.DB.prepare('DELETE FROM views WHERE at < ?').bind(old),
    env.DB.prepare('DELETE FROM fails WHERE at < ?').bind(now - 3600e3),
    env.DB.prepare('DELETE FROM rooms WHERE at < ?').bind(now - ROOM_TTL),
    env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('swept', ?)").bind(String(now)),
  ]);
}

const logEv = (env, ev) => env.DB.prepare('INSERT INTO logs (at, ev) VALUES (?, ?)').bind(Date.now(), JSON.stringify(ev)).run().catch(() => {});
// owner reads: the ADMIN_KEY secret (6+ characters), only from this site's own pages, and 10 wrong keys from one
// player (50 from one connection) lock owner reads from it for an hour
async function ownerOk(req, env, url) {
  if (!env.ADMIN_KEY || String(env.ADMIN_KEY).length < 6) return false;
  const origin = req.headers.get('Origin');
  if (origin && origin !== url.origin && !ORIGINS.includes(origin)) return false;
  // counted under a keyed code of the address (as robot submissions are): the address itself is not stored
  const now = Date.now(), ids = [[player(req), 10], ['c:' + conn(req), 50]], rows = [];
  for (const [who, max] of ids) {
    const id = await sign(env, 'fail|' + who), f = await env.DB.prepare('SELECT n, at FROM fails WHERE ip = ?').bind(id).first(), live = f && now - f.at < 3600e3;
    if (live && f.n >= max) return false;
    rows.push([id, live ? f.n + 1 : 1]);
  }
  if (sameKey(req.headers.get('X-Admin-Key'), env.ADMIN_KEY)) return true;
  for (const [id, n] of rows) await env.DB.prepare('INSERT OR REPLACE INTO fails (ip, n, at) VALUES (?, ?, ?)').bind(id, n, now).run();
  return false;
}

// a board in order (the table keeps each driver's best per robot): one robot's, or every robot's with robot null; the first
// n rows, or all of them without n. Each row gets its rank among its robot's drivers (a row's betters come before it, so the
// first n rows are enough to know it); top: the runs in a robot's top 10. Team boards rank every team together.
async function ranked(env, board, robot, n) {
  const B = BOARDS[board], one = robot && !B.team;
  const { results } = await env.DB.prepare(`SELECT robot, name, value, ts FROM scores WHERE board = ?${one ? ' AND robot = ?' : ''} ORDER BY value ${B.hi ? 'DESC' : 'ASC'}, ts ASC${n ? ' LIMIT ' + n : ''}`)
    .bind(...(one ? [board, robot] : [board])).all();
  const per = {}, top = new Set();
  for (const r of results) { const k = B.team ? '*' : r.robot; per[k] = (per[k] || 0) + 1; r.rank = per[k]; if (r.rank <= TOP) top.add(repId(r.robot, r.name, r.ts)); }
  return { all: results, top };
}
// this robot's recordings whose run left its top 10 (or was beaten by the same driver) are deleted
async function pruneReps(env, board, robot, top) {
  const { results } = await env.DB.prepare('SELECT id, src FROM reps WHERE board = ?').bind(board).all();
  for (const r of results) {
    if (!r.id.startsWith(robot + '_') || top.has(r.id)) continue;
    await env.DB.prepare('DELETE FROM reps WHERE board = ? AND id = ?').bind(board, r.id).run();
    if (r.src === 'kv') await env.REPLAYS.delete(`rep:${board}:${r.id}`).catch(() => {});
  }
}

async function leaderboard(req, env, url) {
  const q = url.searchParams, m = req.method;
  if (m === 'POST' && q.get('import')) return importOld(req, env, url);
  if (m === 'GET' && (q.get('logs') || q.get('views') || q.get('relay'))) {
    if (!(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
    if (q.get('relay')) return relayUsage(env);
    if (q.get('logs')) {
      const { results } = await env.DB.prepare('SELECT at, ev FROM logs ORDER BY at DESC LIMIT 2000').all();
      const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM logs').first()).n;
      return json({ logs: results.map(r => ({ at: new Date(r.at).toISOString(), ...JSON.parse(r.ev) })), total });
    }
    const { results } = await env.DB.prepare('SELECT at, board, robot, name, ts, viewer FROM views ORDER BY at DESC LIMIT 1000').all();
    const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM views').first()).n;
    return json({ views: results.map(r => ({ at: new Date(r.at).toISOString(), board: r.board, run: { robot: r.robot, name: r.name, ts: r.ts }, viewer: r.viewer })), total });
  }
  if (m === 'GET') {
    const board = String(q.get('board') || 'match'), B = BOARDS[board];
    if (!B) return json({ error: 'unknown board' }, 400);
    if (q.get('rep')) {   // one recording; every fetch leaves a view record for the owner
      const id = String(q.get('rep')), row = await env.DB.prepare('SELECT src FROM reps WHERE board = ? AND id = ?').bind(board, id).first();
      if (!row) return json({ error: 'no such replay' }, 404);
      let body = null;
      if (row.src === 'seed') { const r = await env.ASSETS.fetch(new Request(`https://assets.local/seed/rep/${board}/${id}.dtreplay`)); if (r.ok) body = await r.arrayBuffer(); }
      else body = await env.REPLAYS.get(`rep:${board}:${id}`, 'arrayBuffer');
      if (!body) return json({ error: 'no such replay' }, 404);
      const p = id.split('_'), viewer = cleanName(q.get('by')) || '(no name)';
      let runName = '';
      try { runName = new TextDecoder().decode(new Uint8Array((p[1].match(/../g) || []).map(h => parseInt(h, 16)))); } catch (e) {}
      await env.DB.prepare('INSERT INTO views (at, board, robot, name, ts, viewer) VALUES (?, ?, ?, ?, ?, ?)').bind(Date.now(), board, p[0], runName, +p[2] || 0, viewer).run().catch(() => {});
      return new Response(body, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', ...CORS } });
    }
    // every entry for the owner page (all=1, owner key), so any name the public boards can show can be found and removed
    const every = !!q.get('all');
    if (every && !(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
    const rb = String(q.get('robot') || 'all'), { all, top } = await ranked(env, board, rb === 'all' ? null : rb, every ? 0 : 50);
    const { results: reps } = await env.DB.prepare('SELECT id FROM reps WHERE board = ?').bind(board).all(), have = new Set(reps.map(r => r.id));
    const entries = all.map(e => {
      const id = repId(e.robot, e.name, e.ts), o = { value: e.value, robot: e.robot, name: e.name, ts: e.ts };
      return have.has(id) && top.has(id) ? { ...o, rep: id } : o;
    });
    return json({ board, entries });
  }
  // owner only: remove one entry (its score and its recording), e.g. a name that should not be on the board. The entry is
  // named by board, robot and driver name, and its time: a driver's newer best posted since the owner page loaded is not
  // removed by mistake (409, reload).
  if (m === 'DELETE') {
    if (!(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
    const board = String(q.get('board') || ''), robot = String(q.get('robot') || '').slice(0, 60), name = String(q.get('name') || '').slice(0, 80), ts = Number(q.get('ts'));
    if (!BOARDS[board] || !robot || !name || !Number.isFinite(ts)) return json({ error: 'invalid entry' }, 400);
    const row = await env.DB.prepare('SELECT name, value, ts FROM scores WHERE board = ? AND robot = ? AND lname = ?').bind(board, robot, name.toLowerCase()).first();
    if (!row) return json({ error: 'no such entry' }, 404);
    if (row.ts !== ts) return json({ error: 'this driver posted a newer score: reload' }, 409);
    const id = repId(robot, row.name, row.ts), rep = await env.DB.prepare('SELECT src FROM reps WHERE board = ? AND id = ?').bind(board, id).first();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM scores WHERE board = ? AND robot = ? AND lname = ? AND ts = ?').bind(board, robot, name.toLowerCase(), ts),
      env.DB.prepare('DELETE FROM reps WHERE board = ? AND id = ?').bind(board, id),
    ]);
    if (rep && rep.src === 'kv') await env.REPLAYS.delete(`rep:${board}:${id}`).catch(() => {});
    await logEv(env, { k: 'score removed', board, robot, name: row.name, value: row.value, ts: row.ts, rep: !!rep });
    return json({ ok: true, removed: { board, robot, name: row.name, value: row.value, ts: row.ts, rep: !!rep } });
  }
  if (m === 'PUT') {
    if (tooMany(req, 'replay')) return json({ error: 'too many requests' }, 429);
    const board = String(q.get('board') || ''), B = BOARDS[board], robot = String(q.get('robot') || ''), name = cleanName(q.get('name')), ts = Number(q.get('ts'));
    const refuse = async (code, why) => { await logEv(env, { k: 'replay refused', board, robot, name, ts, why }); return json({ error: why }, code); };
    if (!B || !(await boardRobot(env, robot)) || !name || !Number.isFinite(ts)) return refuse(400, 'invalid run');
    if (String(q.get('key') || '') !== await repKey(env, board, robot, name, ts)) return refuse(403, 'not your run');
    const buf = await readBody(req, REP_MAX);
    if (!buf) return refuse(413, 'too large');
    if (!buf.length || !((buf[0] === 0x1f && buf[1] === 0x8b) || new TextDecoder().decode(buf.slice(0, 4)) === 'DTR1')) return refuse(400, 'not a replay');
    const id = repId(robot, name, ts), { top } = await ranked(env, board, robot, TOP);
    if (!top.has(id)) return refuse(409, 'not in the top 10');
    await env.REPLAYS.put(`rep:${board}:${id}`, buf);
    await env.DB.prepare("INSERT OR REPLACE INTO reps (board, id, src, at) VALUES (?, ?, 'kv', ?)").bind(board, id, Date.now()).run();
    await pruneReps(env, board, robot, top);
    await logEv(env, { k: 'replay posted', board, robot, name, ts, kb: Math.round(buf.length / 1024) });
    return json({ ok: true, rep: id });
  }
  if (m === 'POST') {
    if (tooMany(req, 'score')) return json({ error: 'too many requests' }, 429);
    const raw = await readBody(req, JSON_MAX);
    if (!raw) return json({ error: 'too large' }, 413);
    const body = parseJson(raw) || {};
    const board = String(body.board || ''), B = BOARDS[board], v = Number(body.value);
    let name = cleanName(body.name), robot = null;
    if (B && B.team) {   // a team: every driver's name and robot, sorted by name ("Alice + Bob", "5829+9995")
      const names = Array.isArray(body.names) ? body.names.map(cleanName) : [], robs = Array.isArray(body.robots) ? await Promise.all(body.robots.map(r => boardRobot(env, r))) : [];
      const pairs = names.map((n, i) => [n, robs[i]]).sort((a, b) => a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1);
      const ok = names.length === B.team && robs.length === B.team && pairs.every(p => p[0] && p[1]) && new Set(names.map(n => n.toLowerCase())).size === B.team;
      name = ok ? pairs.map(p => p[0]).join(' + ') : ''; robot = ok ? pairs.map(p => p[1]).join('+') : null;
    } else robot = await boardRobot(env, body.robot);
    const ev = { board, robot: robot || String(body.robot || '').slice(0, 12), name, value: v, page: Number(body.rv) || 0, cfg: cleanCfg(body.cfg) };
    const refuse = async (code, why) => { await logEv(env, { k: 'score refused', ...ev, why }); return json({ error: why }, code); };
    if (!B || !name || !Number.isFinite(v) || v < B.min || v > B.max) return refuse(400, 'invalid score');
    if (!robot) return refuse(400, 'unknown robot');   // not built in, not a published community robot
    // Ranked runs use driver-station view, and a practice match must come from a page that can
    // post its recording (an old open tab is told to reload)
    if (body.view !== 'ds') return refuse(400, 'driver station view only');
    if (board === 'match' && !(Number(body.rv) >= 3)) return refuse(409, 'reload the page to post scores');
    const value = B.hi ? Math.round(v) : Math.round(v * 100) / 100;
    const ts = Date.now();
    // D1 batches run as one transaction: the previous best and the conditional write stay consistent even when two
    // tabs post together. The comparison belongs in SQL, so a later, worse post cannot replace a better score.
    const [before, saved] = await env.DB.batch([
      env.DB.prepare('SELECT name, value, ts FROM scores WHERE board = ? AND robot = ? AND lname = ?').bind(board, robot, name.toLowerCase()),
      env.DB.prepare(`INSERT INTO scores (board, robot, name, lname, value, ts) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (board, robot, lname) DO UPDATE SET name = excluded.name, value = excluded.value, ts = excluded.ts
        WHERE excluded.value ${B.hi ? '>' : '<'} scores.value`).bind(board, robot, name, name.toLowerCase(), value, ts),
    ]);
    const mine = before.results[0];
    if (!saved.meta.changes) { await logEv(env, { k: 'score kept', ...ev, value, best: mine.value }); return json({ ok: true, best: mine.value, improved: false }); }
    const { all, top } = await ranked(env, board, robot), me = all.find(e => e.robot === robot && e.ts === ts && e.name === name && e.value === value), rank = me ? me.rank : 0;
    if (mine) await pruneReps(env, board, robot, top);
    await logEv(env, { k: 'new best', ...ev, value, ts, rank, was: mine ? mine.value : null });
    return json({ ok: true, best: value, improved: true, rank, ts, ...(rank > 0 && rank <= TOP && !B.team ? { repKey: await repKey(env, board, robot, name, ts) } : {}) });
  }
  return json({ error: 'method' }, 405);
}

// owner only, once: the activity log and replay views saved from the old Vercel store. They are private, so they are
// not in the public repository; the owner page uploads the saved file. Every field is cleaned like a live event.
const KINDS = ['new best', 'score kept', 'score refused', 'replay posted', 'replay refused'];
async function importOld(req, env, url) {
  if (!(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
  if (await env.DB.prepare("SELECT v FROM meta WHERE k = 'oldlogs'").first()) return json({ error: 'already imported' }, 409);
  const body = await readBody(req, JSON_MAX);
  if (!body) return json({ error: 'too large' }, 413);
  const d = parseJson(body);
  if (!d || !Array.isArray(d.logs) || !Array.isArray(d.views)) return json({ error: 'not an owner backup' }, 400);
  const t = v => { const x = Date.parse(v); return Number.isFinite(x) ? x : 0; }, n = v => typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  const s = v => typeof v === 'string' ? v.replace(/[^\w .#-]/g, '').slice(0, 40) : undefined, st = [];
  let nl = 0, nv = 0;
  for (const e of d.logs.slice(0, 5000)) {
    if (!e || !t(e.at) || !KINDS.includes(e.k)) continue;
    const ev = { k: e.k, board: s(e.board), robot: s(e.robot), name: cleanName(e.name), value: n(e.value), page: n(e.page), cfg: cleanCfg(e.cfg), ts: n(e.ts),
      rank: n(e.rank), was: e.was === null ? null : n(e.was), best: n(e.best), kb: n(e.kb), why: s(e.why), from: 'vercel' };
    st.push(env.DB.prepare('INSERT INTO logs (at, ev) VALUES (?, ?)').bind(t(e.at), JSON.stringify(ev)));nl++;
  }
  for (const v of d.views.slice(0, 5000)) {
    const r = (v && v.run) || {};
    if (!v || !t(v.at)) continue;
    st.push(env.DB.prepare('INSERT INTO views (at, board, robot, name, ts, viewer) VALUES (?, ?, ?, ?, ?, ?)').bind(t(v.at), s(v.board) || 'match', s(r.robot) || '', cleanName(r.name), n(r.ts) || 0, cleanName(v.viewer) || '(no name)'));nv++;
  }
  st.push(env.DB.prepare("INSERT INTO meta (k, v) VALUES ('oldlogs', ?)").bind(String(Date.now())));
  await env.DB.batch(st);
  return json({ ok: true, logs: nl, views: nv });
}

// ---------- open rooms: one row per listed room; a room not refreshed for ROOM_TTL drops off ----------
async function keyHash(k) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(k)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
const validCode = c => /^[A-Z]{4}$/.test(c);
// a server room's address: a Cloudflare quick tunnel only (a room in the list must not point players at any other site)
const validWs = w => /^https:\/\/[a-z0-9-]{3,80}\.trycloudflare\.com$/.test(w);
// Pass upgrades through the existing site Worker. The edge owns the WebSocket plumbing; no per-frame JS relay,
// paid service or arbitrary upstream URL is involved. Only a currently listed server room can be reached.
async function roomLink(req, env, url) {
  if (req.method !== 'GET') return json({ error: 'method' }, 405);
  if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ error: 'WebSocket required' }, 426);
  const code = url.searchParams.get('code') || '';
  if (!validCode(code)) return json({ error: 'invalid room' }, 400);
  const room = await env.DB.prepare('SELECT ws, at, privacy FROM rooms WHERE code = ?').bind(code).first();
  if (!room || room.privacy === 'private' || Date.now() - room.at >= ROOM_TTL || !validWs(room.ws)) return json({ error: 'room unavailable' }, 404);
  try {
    const response = await fetch(room.ws + '/ws?room=' + code, { headers: { Upgrade: 'websocket' }, redirect: 'manual' });
    if (response.status === 101) return response;
    return json({ error: 'server connection unavailable' }, 502);
  } catch (e) { return json({ error: 'server connection unavailable' }, 502); }
}
async function rooms(req, env, url) {
  const now = Date.now(), m = req.method;
  if (m === 'GET') {
    await env.DB.prepare('DELETE FROM rooms WHERE at < ?').bind(now - ROOM_TTL).run();
    const { results } = await env.DB.prepare('SELECT code, host, drivers, robot, match, privacy, at, ws FROM rooms').all();
    const out = results.filter(r => r.privacy !== 'private').map(r => ({ code: r.code, host: r.host, drivers: r.drivers, max: ROOM_MAX, robot: r.robot, match: !!r.match, privacy: 'public', age: Math.round((now - r.at) / 1000), ...(r.ws && validWs(r.ws) ? { ws: r.ws } : {}) }))
      .sort((a, b) => (a.drivers >= ROOM_MAX) - (b.drivers >= ROOM_MAX) || a.host.localeCompare(b.host));
    return json({ rooms: out });
  }
  if (m === 'POST' || m === 'DELETE') { if (tooMany(req, 'room')) return json({ error: 'too many requests' }, 429); }
  if (m === 'POST') {
    const raw = await readBody(req, JSON_MAX);
    if (!raw) return json({ error: 'too large' }, 413);
    const body = parseJson(raw) || {};
    const code = String(body.code || ''), key = String(body.key || ''), host = cleanName(body.host) || 'Host';
    const ws = typeof body.ws === 'string' && validWs(body.ws) ? body.ws : null;
    const drivers = Math.max(ws ? 0 : 1, Math.min(ROOM_MAX, Math.round(Number(body.drivers) || 0)));   // a server room can be empty, waiting for drivers
    const robot = ROBOTS.includes(String(body.robot)) ? String(body.robot) : 'mk5n', match = body.match ? 1 : 0;
    const privacy = body.privacy === 'private' ? 'private' : 'public';
    if (!validCode(code) || key.length < 16 || key.length > 64) return json({ error: 'invalid room' }, 400);
    const h = await keyHash(key), cur = await env.DB.prepare('SELECT hash, at FROM rooms WHERE code = ?').bind(code).first();
    if (cur && cur.hash !== h && now - cur.at < ROOM_TTL) return json({ error: 'code in use' }, 409);
    // Private rooms use a shared code over the host's browser link, never the public directory.
    if (privacy === 'private') {
      await env.DB.prepare('DELETE FROM rooms WHERE code = ? AND hash = ?').bind(code, h).run();
      return json({ ok: true, listed: false });
    }
    await env.DB.prepare('INSERT OR REPLACE INTO rooms (code, host, drivers, robot, match, hash, at, privacy, ws) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(code, host, drivers, robot, match, h, now, privacy, ws).run();
    return json({ ok: true });
  }
  if (m === 'DELETE') {
    const code = String(url.searchParams.get('code') || ''), key = String(url.searchParams.get('key') || '');
    if (!validCode(code)) return json({ error: 'invalid room' }, 400);
    await env.DB.prepare('DELETE FROM rooms WHERE code = ? AND hash = ?').bind(code, await keyHash(key)).run();
    return json({ ok: true });
  }
  return json({ error: 'method' }, 405);
}

// ---------- community robots (docs/CAD_IMPORT.md, "Robots API") ----------
// A robot made in the import editor is submitted (profile and card info as JSON), then its GLB is uploaded with the
// upload key the submit returned. The owner approves or rejects it on /admin (a review token opens it in the sim while
// it waits); approved robots are listed for everyone. Status: uploading -> pending -> approved | rejected; removed is
// final (unpublished by the owner, withdrawn by the submitter, or an upload not finished within ROBOT_UPLOAD_TTL).
const ROBOT_MAX = 7e6, ROBOT_TRIS = 350000, ROBOT_PENDING = 3, ROBOT_DAY = 40, ROBOT_UPLOAD_TTL = 3600e3, ROBOT_KEEP_DAYS = 30;
const ROBOT_KINDS = ['turret', 'dumper', 'none'], ROBOT_DROP = ['model', 'key', 'recolor'];
// values every profile must have, with their sane range (kg, m): the sim cannot drive a robot without them
const ROBOT_NEED = { mass: [20, 80], modX: [0.1, 0.6], modY: [0.1, 0.6], hx: [0.2, 0.7], hy: [0.2, 0.7] };
const validRobotId = s => /^c[0-9a-f]{8}$/.test(s);   // no '_': replay ids split on it
const robotKey = (env, id) => sign(env, 'robot|up|' + id), reviewToken = (env, id) => sign(env, 'robot|review|' + id);
const robotRow = (env, id) => validRobotId(id) ? env.DB.prepare('SELECT * FROM robots WHERE id = ?').bind(id).first() : null;
const robotEv = r => ({ id: r.id, robot: r.team, rname: r.name, name: r.author, kind: r.kind });
// a profile value (same shape as a ROBOTS entry in src/sim_src.html): finite numbers (|x| <= 1e5, to 1e-5), booleans,
// short plain strings, and objects / arrays (first 64 items) nested at most 4 deep counting the profile itself
// (shot.hubHood[i] is level 4). Anything else is left out, and so is an array with a bad item, so a table never loses
// one coordinate of a point. model / key / recolor are not taken (the page derives the model from the id), and neither
// is any key that does not start with a letter (no private _ fields).
function cleanProfile(v, lvl = 1) {
  if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= 1e5 ? Math.round(v * 1e5) / 1e5 : undefined;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.replace(/[^A-Za-z0-9 ._-]/g, '').slice(0, 24);
  if (!v || typeof v !== 'object' || lvl > 4) return undefined;
  if (Array.isArray(v)) { const a = v.slice(0, 64).map(x => cleanProfile(x, lvl + 1)); return a.includes(undefined) ? undefined : a; }
  const o = {};
  for (const [k, x] of Object.entries(v)) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(k) || ROBOT_DROP.includes(k)) continue;
    const c = cleanProfile(x, lvl + 1);
    if (c !== undefined) o[k] = c;
  }
  return o;
}
// card text and the owner's reason: the page writes some of it into HTML, so only plain text characters are kept
const plainText = (s, n) => typeof s === 'string' || typeof s === 'number'
  ? String(s).replace(/'/g, '\u2019').replace(/[^\p{L}\p{N} .,:;!?()/#+\u00b7\u2013\u2019-]/gu, '').replace(/ +/g, ' ').trim().slice(0, n) : '';
function cleanInfo(i, team, name) {
  i = i && typeof i === 'object' ? i : {};
  return { num: plainText(i.num, 8) || team, name: plainText(i.name, 40) || name, loc: plainText(i.loc, 60),
    tags: (Array.isArray(i.tags) ? i.tags : []).slice(0, 6).map(t => plainText(t, 24)).filter(Boolean) };
}
// the request body, or null when it is longer than max (read in pieces, so a body sent without a length cannot fill
// the Worker's memory)
async function readBody(req, max) {
  if (!req.body) return new Uint8Array(0);
  const rd = req.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await rd.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out;
}
const parseJson = b => { try { const d = JSON.parse(new TextDecoder().decode(b)); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; } };
// a GLB the sim loads from this one file, checked without a full parse: 'glTF' magic, version 2, the header's length
// equal to the body's, a JSON first chunk, no uri on buffers or images (their data must be in the binary chunk), and
// at most ROBOT_TRIS triangles (index count, or POSITION count without indices; a mesh counts once per node drawing it)
function checkGlb(b) {
  if (b.length < 20) return { why: 'not a GLB' };
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) return { why: 'not a GLB' };
  if (dv.getUint32(4, true) !== 2) return { why: 'not glTF 2' };
  if (dv.getUint32(8, true) !== b.length) return { why: 'GLB length does not match' };
  const jl = dv.getUint32(12, true);
  if (dv.getUint32(16, true) !== 0x4e4f534a || jl > b.length - 20) return { why: 'no JSON chunk' };
  const g = parseJson(b.subarray(20, 20 + jl)), list = v => Array.isArray(v) ? v : [];
  if (!g) return { why: 'bad JSON chunk' };
  if ([...list(g.buffers), ...list(g.images)].some(x => x && typeof x === 'object' && 'uri' in x)) return { why: 'external files (uri) are not allowed' };
  const acc = list(g.accessors), count = i => { const a = Number.isInteger(i) && acc[i]; return a && Number.isInteger(a.count) && a.count > 0 ? a.count : 0; };
  const meshTris = list(g.meshes).map(m => list(m && m.primitives).reduce((s, p) => {
    if (!p || typeof p !== 'object') return s;
    const n = p.indices !== undefined ? count(p.indices) : count(p.attributes && p.attributes.POSITION), mode = p.mode === undefined ? 4 : p.mode;
    return s + (mode === 4 ? Math.floor(n / 3) : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0);
  }, 0));
  const drawn = list(g.nodes).reduce((s, nd) => s + (nd && Number.isInteger(nd.mesh) ? meshTris[nd.mesh] || 0 : 0), 0);
  const tris = Math.max(drawn, meshTris.reduce((s, t) => s + t, 0));
  return tris > ROBOT_TRIS ? { why: 'too many triangles' } : { tris };
}
// uploads that never arrived free their player's slot after an hour
const expireUploads = env => { const now = Date.now();
  return env.DB.prepare("UPDATE robots SET status = 'removed', why = 'upload not finished', decided = ? WHERE status = 'uploading' AND at < ?").bind(now, now - ROBOT_UPLOAD_TTL).run(); };
const robotPublic = r => ({ id: r.id, team: r.team, name: r.name, kind: r.kind, info: JSON.parse(r.info), profile: JSON.parse(r.profile), size: r.size, at: r.at });
const notFound = () => json({ error: 'no such robot' }, 404);

async function robotSubmit(req, env) {
  if (tooMany(req, 'robot')) return json({ error: 'too many requests' }, 429);
  const body = await readBody(req, JSON_MAX), b = body && parseJson(body), now = Date.now();
  const team = b ? String(b.team ?? '').trim() : '', name = b ? cleanName(b.name) : '', by = b ? cleanName(b.by) : '', kind = b ? String(b.kind || '') : '';
  const ev = { robot: team.slice(0, 8), rname: name, name: by, kind: kind.slice(0, 8) };
  const refuse = async (code, why) => { await logEv(env, { k: 'robot refused', ...ev, why }); return json({ error: why }, code); };
  if (!body) return refuse(413, 'too large');
  if (!b) return refuse(400, 'invalid robot');
  if (!/^\d{1,5}$/.test(team)) return refuse(400, 'invalid team number');
  if (!name) return refuse(400, 'invalid name');
  if (!ROBOT_KINDS.includes(kind)) return refuse(400, 'invalid kind');
  const size = Number(b.size), tris = b.tris === undefined ? 0 : Number(b.tris);
  if (!Number.isFinite(size) || size <= 0) return refuse(400, 'invalid size');
  if (size > ROBOT_MAX) return refuse(413, 'model too large');
  if (!Number.isFinite(tris) || tris < 0) return refuse(400, 'invalid triangle count');
  if (tris > ROBOT_TRIS) return refuse(400, 'too many triangles');
  if (!b.profile || typeof b.profile !== 'object' || Array.isArray(b.profile)) return refuse(400, 'invalid profile');
  const profile = cleanProfile(b.profile);
  profile.kind = kind;
  for (const [k, [lo, hi]] of Object.entries(ROBOT_NEED)) { const v = profile[k]; if (typeof v !== 'number' || v < lo || v > hi) return refuse(400, 'invalid profile: ' + k); }
  const pj = JSON.stringify(profile), info = JSON.stringify(cleanInfo(b.info, team, name));
  if (pj.length > JSON_MAX) return refuse(413, 'profile too large');
  // limits: 40 a day in total (rows stay for ROBOT_KEEP_DAYS, so every submission of the last day is counted), 3 waiting
  // per player
  await expireUploads(env);
  if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM robots WHERE at > ?').bind(now - 864e5).first()).n >= ROBOT_DAY) return refuse(429, 'too many robots today');
  const who = await sign(env, 'robot|who|' + player(req));
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM robots WHERE who = ? AND status IN ('uploading', 'pending')").bind(who).first()).n >= ROBOT_PENDING) return refuse(429, 'too many robots waiting for approval');
  await env.DB.prepare("DELETE FROM robots WHERE status IN ('removed', 'rejected') AND at < ?").bind(now - ROBOT_KEEP_DAYS * 864e5).run();
  let id = null;
  for (let i = 0; i < 5 && !id; i++) {
    const c = 'c' + [...crypto.getRandomValues(new Uint8Array(4))].map(x => x.toString(16).padStart(2, '0')).join('');
    const r = await env.DB.prepare("INSERT OR IGNORE INTO robots (id, team, name, author, kind, profile, info, size, tris, status, who, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploading', ?, ?)")
      .bind(c, team, name, by, kind, pj, info, Math.round(size), Math.round(tris), who, now).run();
    if (r.meta.changes) id = c;
  }
  if (!id) return json({ error: 'server' }, 500);
  await logEv(env, { k: 'robot submitted', ...ev, id, kb: Math.round(size / 1024) });
  return json({ ok: true, id, upKey: await robotKey(env, id), status: 'uploading' });
}

async function robotUpload(req, env, url) {
  if (tooMany(req, 'robotUp')) return json({ error: 'too many requests' }, 429);
  const q = url.searchParams, id = String(q.get('id') || '');
  await expireUploads(env);
  const r = await robotRow(env, id);
  if (!r) return notFound();
  if (!sameKey(q.get('key'), await robotKey(env, id))) return json({ error: 'not your robot' }, 403);
  if (r.status !== 'uploading') return json({ error: r.status === 'removed' ? 'robot removed' : 'already uploaded' }, 409);
  const refuse = async (code, why) => { await logEv(env, { k: 'robot refused', ...robotEv(r), why }); return json({ error: why }, code); };
  const buf = await readBody(req, ROBOT_MAX);
  if (!buf) return refuse(413, 'model too large');
  const g = checkGlb(buf);
  if (g.why) return refuse(400, g.why);
  await env.REPLAYS.put('robot:' + id, buf);
  await env.DB.prepare("UPDATE robots SET status = 'pending', size = ?, tris = ? WHERE id = ? AND status = 'uploading'").bind(buf.length, g.tris, id).run();
  await logEv(env, { k: 'robot uploaded', ...robotEv(r), kb: Math.round(buf.length / 1024), tris: g.tris });
  return json({ ok: true, id, status: 'pending', size: buf.length, tris: g.tris });
}

// the GLB: anyone for an approved robot; a pending one with its review token (t), its upload key or the owner key
async function robotModel(req, env, url) {
  const q = url.searchParams, id = String(q.get('model') || ''), r = await robotRow(env, id);
  if (!r || (r.status !== 'approved' && r.status !== 'pending')) return notFound();
  const ok = r.status === 'approved' || (q.get('t') && sameKey(q.get('t'), await reviewToken(env, id))) ||
    (q.get('key') && sameKey(q.get('key'), await robotKey(env, id))) || (req.headers.get('X-Admin-Key') && await ownerOk(req, env, url));
  if (!ok) return notFound();
  const body = await env.REPLAYS.get('robot:' + id, 'arrayBuffer');
  if (!body) return notFound();
  return new Response(body, { headers: { 'Content-Type': 'model/gltf-binary', 'Cache-Control': r.status === 'approved' ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff', ...CORS } });
}

// owner: approve or reject ({why}, shown to the submitter; the model is deleted)
async function robotDecide(req, env, url) {
  if (!(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
  const q = url.searchParams, approve = q.has('approve'), id = String(q.get(approve ? 'approve' : 'reject') || ''), r = await robotRow(env, id), now = Date.now();
  if (!r || r.status === 'removed') return notFound();
  if (approve) {
    if (r.status !== 'pending') return json({ error: 'not waiting for approval' }, 409);
    await env.DB.prepare("UPDATE robots SET status = 'approved', why = NULL, decided = ? WHERE id = ?").bind(now, id).run();
    await logEv(env, { k: 'robot approved', ...robotEv(r) });
    return json({ ok: true, id, status: 'approved' });
  }
  const body = await readBody(req, JSON_MAX), d = body && parseJson(body), why = plainText(d && d.why, 120);
  if (!why) return json({ error: 'give a reason' }, 400);
  if (r.status !== 'pending' && r.status !== 'uploading') return json({ error: 'not waiting for approval' }, 409);
  await env.REPLAYS.delete('robot:' + id).catch(() => {});
  await env.DB.prepare("UPDATE robots SET status = 'rejected', why = ?, decided = ? WHERE id = ?").bind(why, now, id).run();
  await logEv(env, { k: 'robot rejected', ...robotEv(r), why });
  return json({ ok: true, id, status: 'rejected', why });
}

// owner (?remove=, any robot) or submitter (?id=&key=, one not published yet): the robot is removed and its model deleted
async function robotRemove(req, env, url) {
  const q = url.searchParams, owner = q.has('remove'), id = String(q.get(owner ? 'remove' : 'id') || '');
  if (owner && !(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
  const r = await robotRow(env, id);
  if (!r) return notFound();
  if (!owner && !sameKey(q.get('key'), await robotKey(env, id))) return json({ error: 'not your robot' }, 403);
  if (r.status === 'removed') return json({ error: 'already removed' }, 409);
  if (!owner && r.status === 'approved') return json({ error: 'published robots are removed by the owner' }, 409);
  const why = owner ? 'removed by the owner' : 'withdrawn by the submitter';
  await env.REPLAYS.delete('robot:' + id).catch(() => {});
  await env.DB.prepare("UPDATE robots SET status = 'removed', why = ?, decided = ? WHERE id = ?").bind(why, Date.now(), id).run();
  await logEv(env, { k: 'robot removed', ...robotEv(r), why, was: r.status });
  return json({ ok: true, id, status: 'removed' });
}

async function robots(req, env, url) {
  const q = url.searchParams, m = req.method;
  if (m === 'GET') {
    if (q.has('model')) return robotModel(req, env, url);
    if (q.has('review')) {   // the owner's review link: the robot in test mode, whatever its status
      const id = String(q.get('review')), r = await robotRow(env, id);
      if (!r || r.status === 'removed' || !sameKey(q.get('t'), await reviewToken(env, id))) return notFound();
      return json({ id: r.id, team: r.team, name: r.name, kind: r.kind, info: JSON.parse(r.info), profile: JSON.parse(r.profile), status: r.status });
    }
    if (q.has('status')) {   // the submitter's view: waiting, published, or rejected with the owner's reason
      await expireUploads(env);
      const id = String(q.get('status')), r = await robotRow(env, id);
      if (!r) return notFound();
      if (!sameKey(q.get('key'), await robotKey(env, id))) return json({ error: 'not your robot' }, 403);
      return json({ id, status: r.status, why: r.why || '' });
    }
    if (q.has('pending')) {  // owner: every robot that is not removed, waiting ones first, with a review token each
      if (!(await ownerOk(req, env, url))) return json({ error: 'not found' }, 404);
      await expireUploads(env);
      const { results } = await env.DB.prepare("SELECT id, team, name, author, kind, info, profile, size, tris, status, why, at, decided FROM robots WHERE status != 'removed' ORDER BY status != 'pending', at DESC").all();
      // what the robot editor found for the game's size rules (R102-R107, the submitted profile's rules), if it checked
      const rulesOf = p => { try { const x = JSON.parse(p || '{}').rules; return x && typeof x === 'object' ? x : null; } catch (e) { return null; } };
      const list = [];
      for (const r of results) list.push({ id: r.id, team: r.team, name: r.name, by: r.author, kind: r.kind, info: JSON.parse(r.info), size: r.size, tris: r.tris,
        status: r.status, why: r.why || '', at: r.at, decided: r.decided, rules: rulesOf(r.profile), t: await reviewToken(env, r.id) });
      return json({ robots: list });
    }
    const { results } = await env.DB.prepare("SELECT * FROM robots WHERE status = 'approved' ORDER BY CAST(team AS INTEGER), name").all();
    return json({ robots: results.map(robotPublic) });
  }
  if (m === 'PUT') return robotUpload(req, env, url);
  if (m === 'POST') return q.has('approve') || q.has('reject') ? robotDecide(req, env, url) : robotSubmit(req, env);
  if (m === 'DELETE') return robotRemove(req, env, url);
  return json({ error: 'method' }, 405);
}

// ---------- TURN relay logins (same providers and variables as deploy/api/turn.js, plus Turnix) ----------
// Turnix (TURNIX_API_TOKEN secret; region TURNIX_REGION, default us-west: Portland, a free-plan region): logins asked for with the token, near the
// players (the free ExpressTURN relay is in Paris and the Netherlands: about 300 ms from Houston). Its servers are listed
// first and the other provider's after them, so a browser whose network blocks Turnix's ports still has that relay.
// Logins are kept an hour here and asked for with a 4 h lifetime (a page keeps them up to an hour more).
let turnCache = null;
async function turnixServers(E) {
  const api = (E.TURNIX_API || 'https://turnix.io/api/v1').replace(/\/$/, '');
  const r = await fetch(api + '/credentials/ice', { method: 'POST', headers: { Authorization: `Bearer ${E.TURNIX_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: 4 * 3600, preferred_region: E.TURNIX_REGION || 'us-west' }) });
  if (!r.ok) throw new Error('turnix ' + r.status);
  const d = await r.json();
  return (Array.isArray(d) ? d : Array.isArray(d.iceServers) ? d.iceServers : []).filter(s => s && s.username && s.credential);   // relays only (STUN is in the page)
}
// owner page: this month's Turnix relay use (GET /usage/current), kept 5 minutes so refreshing the page does not ask
// Turnix every time. Only relayed connections count; players who connect directly use none.
let relayCache = null;
async function relayUsage(E) {
  if (!E.TURNIX_API_TOKEN) return json({ relay: null, why: 'no Turnix token set' });
  if (relayCache && Date.now() - relayCache.at < 300e3) return json(relayCache.body);
  try {
    const api = (E.TURNIX_API || 'https://turnix.io/api/v1').replace(/\/$/, '');
    const r = await fetch(api + '/usage/current', { headers: { Authorization: `Bearer ${E.TURNIX_API_TOKEN}` } });
    if (!r.ok) return json({ relay: null, why: 'Turnix answered ' + r.status });
    const d = await r.json(), n = v => (Number.isFinite(+v) ? +v : null);
    const body = { relay: { plan: String(d.current_plan || ''), start: d.current_period_start || null, end: d.current_period_end || null,
      usedGb: n(d.current_period_usage_gb), limitGb: n(d.limit_before_avarage_gb ?? d.limit_before_average_gb), overage: !!d.is_overage_available } };
    relayCache = { at: Date.now(), body };
    return json(body);
  } catch (e) { return json({ relay: null, why: 'could not reach Turnix' }); }
}
async function turn(env) {
  const E = env, turnix = !!E.TURNIX_API_TOKEN, provider = E.CF_TURN_KEY_ID && E.CF_TURN_KEY_API_TOKEN ? 'cloudflare'
    : E.METERED_DOMAIN && E.METERED_API_KEY ? 'metered' : E.TURN_URLS && E.TURN_USERNAME && E.TURN_CREDENTIAL ? 'static' : null;
  if (!provider && !turnix) return json({ iceServers: [], provider: null });
  try {
    if (!turnCache || Date.now() - turnCache.at > 3600e3) {
      let list = [];
      if (provider === 'static') list = [{ urls: E.TURN_URLS.split(',').map(u => u.trim()).filter(Boolean), username: E.TURN_USERNAME, credential: E.TURN_CREDENTIAL }];
      else if (provider) {
        const r = provider === 'cloudflare'
          ? await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(E.CF_TURN_KEY_ID)}/credentials/generate-ice-servers`, {
            method: 'POST', headers: { Authorization: `Bearer ${E.CF_TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) })
          : await fetch(`https://${E.METERED_DOMAIN.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}/api/v1/turn/credentials?apiKey=${encodeURIComponent(E.METERED_API_KEY)}`);
        if (r.ok) { const d = await r.json(); list = Array.isArray(d) ? d : Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers]; }
      }
      let near = [];
      if (turnix) { try { near = await turnixServers(E); } catch (e) { console.error(e.message); } }
      // browsers refuse port 53, so drop those URLs
      // Cloudflare's relay answers from the nearest city (anycast: Houston's is a few ms away), so it goes first when set
      const iceServers = (provider === 'cloudflare' ? list.concat(near) : near.concat(list)).filter(Boolean).map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
      if (!iceServers.length) return json({ iceServers: [], provider: null, error: 'turn' });
      turnCache = { at: Date.now(), body: { iceServers, provider: [near.length ? 'turnix' : '', provider || ''].filter(Boolean).join('+') } };
    }
    return json(turnCache.body);
  } catch (e) {
    return json({ iceServers: [], provider: null, error: 'server' });
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    // Authentication is same-origin, credentialed and never uses the public API CORS headers or activity logs.
    if (p === '/api/auth' || p.startsWith('/api/auth/')) return handleAuth(req, env);
    if (!p.startsWith('/api/') && p !== '/admin') return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    // bodies: JSON up to 16 KB; uploads (PUT) up to a recording or, on /api/robots, a robot model. The handlers that read
    // a body check its real length too (a body can come without a Content-Length).
    const size = Number(req.headers.get('Content-Length') || 0);
    if (size > (req.method !== 'PUT' ? JSON_MAX : p === '/api/robots' ? ROBOT_MAX : REP_MAX)) return json({ error: 'too large' }, 413);
    if (p === '/admin') return new Response(ADMIN_PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'" } });
    if (p === '/api/turn') return turn(env);
    try {
      await init(env);
      const tidy = sweep(env).catch(e => console.error('sweep', e.message));
      if (ctx) ctx.waitUntil(tidy);   // after the answer: no player waits for it
      if (p === '/api/lb') return await leaderboard(req, env, url);
      if (p === '/api/rooms') return await rooms(req, env, url);
      if (p === '/api/room-link') return await roomLink(req, env, url);
      if (p === '/api/robots') return await robots(req, env, url);
      return json({ error: 'not found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
};
