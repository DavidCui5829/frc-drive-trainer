// Leaderboard API (Vercel serverless function, Node).
// Every score is its own tiny blob whose path carries the data: lb/<board>/<value>_<robot>_<name hex>_<time>.txt
// so reads are one list() call and two drivers submitting at once never overwrite each other.
// GET  /api/lb?board=match&robot=all   -> { board, entries:[{name,robot,value,ts,rep?}] } (best per driver + robot)
// POST /api/lb {board,value,name,robot} -> keeps only the driver's best per board and robot; a new best in that robot's
//      top 10 also gets { rank, ts, repKey }, the key for uploading the run's recording
// PUT  /api/lb?board&robot&name&ts&key  (body: the .dtreplay file) -> stores the recording of that top-10 run
// GET  /api/lb?board=match&rep=<id>     -> the recording (rep ids come with the entries)
// Recordings are kept only while their run is in its robot's top 10 (lbrep/<board>/<robot>_<name hex>_<ts>.dtreplay).
// Each replay fetch also leaves a view record for the site owner: views/<board>/<time>_<replay id>_<viewer name hex>
// (the viewer's driver name or "(no name)"; no address or anything else). The public site never returns them:
// GET /api/lb?views=1 answers only on the owner's protected addresses (_owner.js), which Vercel keeps behind the owner's
// Vercel login (Deployment Protection), so only the project owner can read the list.
// Activity log for the owner: every score post (saved, kept, refused and why) and every recording upload leaves
// log/<time>_<event json hex>; GET /api/lb?logs=1 (owner addresses only) lists them, newest first. 90 days are kept.
const { put, list, del } = require('@vercel/blob');
const ownerHost = require('./_owner.js');
const crypto = require('crypto');
const TOP = 10, REP_MAX = 4e6;
// the upload key is an HMAC of the run, so only the page that posted it can attach a recording (no extra storage)
const repKey = (board, robot, name, ts) => crypto.createHmac('sha256', process.env.BLOB_READ_WRITE_TOKEN || 'local')
  .update([board, robot, name.toLowerCase(), ts].join('|')).digest('hex').slice(0, 32);
const repId = (robot, name, ts) => `${robot}_${hex(name)}_${ts}`;
// Blob list() calls are the store's scarce "advanced operations" (2,000 a month on the free plan). Listings are kept in
// this function instance for CACHE_MS and reused; this instance's own writes update them at once, and a miss that
// matters (a replay id or a run that is not in the cached list) reads the store again before answering. GET board
// listings are also cached by Vercel's CDN for a few seconds (see the GET handler).
const CACHE_MS = 20000, memo = new Map();
async function cached(key, fn, fresh) { const c = memo.get(key); if (!fresh && c && Date.now() - c.at < CACHE_MS) return c.v; const v = await fn(); memo.set(key, { at: Date.now(), v }); return v; }
const replays = (board, fresh) => cached('r' + board, () => replaysRaw(board), fresh);
const entries = (board, fresh) => cached('e' + board, () => entriesRaw(board), fresh);
async function replaysRaw(board) {
  const out = new Map(); let cursor;
  do {
    const r = await list({ prefix: `lbrep/${board}/`, limit: 1000, cursor });
    for (const b of r.blobs) out.set(b.pathname.split('/').pop().replace(/\.dtreplay$/, ''), b.url);
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out;
}
// ids of the runs in each robot's top 10
function topIds(all, hi) {
  const ids = new Set();
  for (const robot of ROBOTS) bestPer(all.filter(e => e.robot === robot), hi).slice(0, TOP).forEach(e => ids.add(repId(e.robot, e.name, e.ts)));
  return ids;
}
// recordings whose run left the top 10 (or was replaced by a better one)
async function pruneReplays(board, all, hi) {
  const keep = topIds(all, hi), reps = await replays(board), gone = [...reps].filter(([id]) => !keep.has(id)).map(([, url]) => url);
  if (gone.length) { await del(gone).catch(() => {}); for (const [id, url] of [...reps]) if (gone.includes(url)) reps.delete(id); }
}

const BOARDS = {
  match:   { hi: true, min: 0,   max: 3000 }, // practice match points (single player, full speed); fuel recirculates, so no game cap
  targets: { min: 0.3, max: 60 },             // s per target
  gates:   { min: 3,   max: 300 },            // s per lap incl. contact penalties
  aim:     { min: 1,   max: 300 },            // s per lap
  snaps:   { min: 0.2, max: 30 },             // s per snap
  cycles:  { min: 2,   max: 120 },            // s per cycle
  calls:   { min: 0.2, max: 30 },             // s per call
};
const ROBOTS = ['5829', '9995', 'mk5n'];
const cleanName = s => String(s || '').replace(/[^A-Za-z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const hex = s => Buffer.from(s, 'utf8').toString('hex');
const unhex = s => Buffer.from(s, 'hex').toString('utf8');

// one activity record (never fails the request it describes)
// the settings a score was played with (sent by the page): known keys only, short plain values
const CFG_KEYS = ['auto', 'stock', 'mass', 'moi', 'bumperIn', 'mu', 'battR', 'speedAt12', 'rotCap', 'supplyLimit', 'slipCurrent', 'steerKP', 'steerKD', 'pro', 'speedLimit', 'fuelCount', 'pieces', 'net', 'tol'];
const cleanCfg = c => { if (!c || typeof c !== 'object') return null; const o = {};
  for (const k of CFG_KEYS) { const v = c[k]; if (typeof v === 'number' && Number.isFinite(v)) o[k] = Math.round(v * 1e4) / 1e4; else if (typeof v === 'boolean') o[k] = v; else if (typeof v === 'string') o[k] = v.slice(0, 12).replace(/[^\w.-]/g, ''); }
  return Object.keys(o).length ? o : null; };
const logEv = ev => put(`log/${Date.now()}_${hex(JSON.stringify(ev))}.txt`, '1', { access: 'public', addRandomSuffix: true, contentType: 'text/plain' }).catch(() => {});
async function listAll(prefix) {
  const out = []; let cursor;
  do { const r = await list({ prefix, limit: 1000, cursor }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : null; } while (cursor);
  return out;
}

async function entriesRaw(board) {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: `lb/${board}/`, limit: 1000, cursor });
    for (const b of r.blobs) {
      const p = b.pathname.split('/').pop().replace(/\.txt$/, '').split('_');
      if (p.length !== 4) continue;
      out.push({ value: +p[0], robot: p[1], name: unhex(p[2]), ts: +p[3], url: b.url });
    }
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out;
}
function bestPer(arr, hi) {
  const by = new Map();
  for (const e of arr) { const k = e.name.toLowerCase() + '|' + e.robot, o = by.get(k); if (!o || (hi ? e.value > o.value : e.value < o.value)) by.set(k, e); }
  return [...by.values()].sort((a, b) => (hi ? b.value - a.value : a.value - b.value) || a.ts - b.ts);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    // the owner page (deploy/api/admin.js) marks its reads with ap=2. An older copy of the page left open re-read
    // everything every minute (each read lists the store): its reads are answered without touching the store
    if (req.method === 'GET' && ownerHost(req) && req.query.ap !== '2' && (req.query.logs || req.query.views || /\/admin(\?|$)/.test(String((req.headers || {}).referer || ''))))
      return res.status(410).json({ error: 'reload this page' });
    if (req.method === 'GET' && req.query.logs) {
      if (!ownerHost(req)) return res.status(404).json({ error: 'not found' });
      const out = [], old = [], cut = Date.now() - 90 * 864e5;
      for (const b of await listAll('log/')) {
        const p = b.pathname.split('/').pop().replace(/-[A-Za-z0-9]+\.txt$|\.txt$/, '').split('_'), at = +p[0];
        if (p.length !== 2 || !Number.isFinite(at)) continue;
        if (at < cut) { old.push(b.url); continue; }
        try { out.push({ at: new Date(at).toISOString(), ...JSON.parse(unhex(p[1])) }); } catch (e) {}
      }
      if (old.length) await del(old).catch(() => {});
      out.sort((a, b) => (a.at < b.at ? 1 : -1));
      return res.status(200).json({ logs: out.slice(0, 2000), total: out.length });
    }
    if (req.method === 'GET' && req.query.views) {
      if (!ownerHost(req)) return res.status(404).json({ error: 'not found' });
      const out = []; let cursor;
      do {
        const r = await list({ prefix: 'views/', limit: 1000, cursor });
        for (const b of r.blobs) {
          const [board, f] = b.pathname.split('/').slice(1), p = f.replace(/-[A-Za-z0-9]+\.txt$|\.txt$/, '').split('_');
          if (p.length < 5) continue;   // <time>_<robot>_<name hex>_<run time>_<viewer hex>
          out.push({ at: new Date(+p[0]).toISOString(), board, run: { robot: p[1], name: unhex(p[2]), ts: +p[3] }, viewer: unhex(p[4]) });
        }
        cursor = r.hasMore ? r.cursor : null;
      } while (cursor);
      out.sort((a, b) => (a.at < b.at ? 1 : -1));
      return res.status(200).json({ views: out.slice(0, 1000), total: out.length });
    }
    if (req.method === 'GET') {
      const board = String(req.query.board || 'match'), B = BOARDS[board];
      if (!B) return res.status(400).json({ error: 'unknown board' });
      if (req.query.rep) {   // one recording, passed through so the page can read it from its own site
        const id = String(req.query.rep), url = (await replays(board)).get(id) || (await replays(board, true)).get(id);
        if (!url) return res.status(404).json({ error: 'no such replay' });
        const viewer = cleanName(req.query.by) || '(no name)';
        const [r] = await Promise.all([fetch(url), put(`views/${board}/${Date.now()}_${id}_${hex(viewer)}.txt`, '1', { access: 'public', addRandomSuffix: true, contentType: 'text/plain' }).catch(() => {})]);
        if (!r.ok) return res.status(404).json({ error: 'no such replay' });
        res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store');   // every view reaches the function
        return res.status(200).send(Buffer.from(await r.arrayBuffer()));
      }
      const [all, reps] = await Promise.all([entries(board), replays(board)]); const rb = String(req.query.robot || 'all');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
      const e = rb !== 'all' ? all.filter(x => x.robot === rb) : all, top = topIds(all, !!B.hi);
      return res.status(200).json({ board, entries: bestPer(e, !!B.hi).slice(0, 50).map(({ url, ...r }) => {
        const id = repId(r.robot, r.name, r.ts); return reps.has(id) && top.has(id) ? { ...r, rep: id } : r; }) });
    }
    if (req.method === 'PUT') {
      const board = String(req.query.board || ''), B = BOARDS[board], robot = String(req.query.robot || ''), name = cleanName(req.query.name), ts = Number(req.query.ts);
      const refuse = async (code, why) => { await logEv({ k: 'replay refused', board, robot, name, ts, why }); return res.status(code).json({ error: why }); };
      if (!B || !ROBOTS.includes(robot) || !name || !Number.isFinite(ts)) return refuse(400, 'invalid run');
      if (String(req.query.key || '') !== repKey(board, robot, name, ts)) return refuse(403, 'not your run');
      let buf = req.body;
      if (!Buffer.isBuffer(buf)) { const parts = []; for await (const c of req) parts.push(c); buf = Buffer.concat(parts); }
      if (!buf.length || buf.length > REP_MAX || !((buf[0] === 0x1f && buf[1] === 0x8b) || buf.slice(0, 4).toString() === 'DTR1')) return refuse(400, 'not a replay');
      const id = repId(robot, name, ts);let all = await entries(board);if (!topIds(all, !!B.hi).has(id)) all = await entries(board, true);
      if (!topIds(all, !!B.hi).has(id)) return refuse(409, 'not in the top 10');
      const up = await put(`lbrep/${board}/${id}.dtreplay`, buf, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/octet-stream' });
      (await replays(board)).set(id, up.url);await pruneReplays(board, all, !!B.hi);
      await logEv({ k: 'replay posted', board, robot, name, ts, kb: Math.round(buf.length / 1024) });
      return res.status(200).json({ ok: true, rep: id });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const board = String(body.board || ''), B = BOARDS[board], name = cleanName(body.name), v = Number(body.value);
      const robot = ROBOTS.includes(String(body.robot)) ? String(body.robot) : 'mk5n';
      const ev = { board, robot, name, value: v, page: Number(body.rv) || 0, cfg: cleanCfg(body.cfg) };
      const refuse = async (code, why) => { await logEv({ k: 'score refused', ...ev, why }); return res.status(code).json({ error: why }); };
      if (!B || !name || !Number.isFinite(v) || v < B.min || v > B.max) return refuse(400, 'invalid score');
      // ranked runs are driven in driver-station view the whole way (the page checks; older pages without the check are refused)
      if (body.view !== 'ds') return refuse(400, 'driver station view only');
      // a practice match in the top 10 must come with its recording: pages from before recordings (an old open tab) cannot
      // post one, so their match scores are refused until the page is reloaded
      if (board === 'match' && !(Number(body.rv) >= 1)) return refuse(409, 'reload the page to post scores');
      const value = B.hi ? Math.round(v) : Math.round(v * 100) / 100;
      const mine = (await entries(board)).filter(x => x.name.toLowerCase() === name.toLowerCase() && x.robot === robot);
      const keep = mine.find(x => (B.hi ? x.value >= value : x.value <= value));
      if (keep) { await logEv({ k: 'score kept', ...ev, value, best: keep.value }); return res.status(200).json({ ok: true, best: keep.value, improved: false }); }
      const ts = Date.now();
      const nb = await put(`lb/${board}/${value}_${robot}_${hex(name)}_${ts}.txt`, '1', { access: 'public', addRandomSuffix: false, contentType: 'text/plain' });
      if (mine.length) await del(mine.map(x => x.url));
      const was = await entries(board), now = was.filter(x => !mine.includes(x)).concat([{ value, robot, name, ts, url: nb && nb.url }]);memo.set('e' + board, { at: (memo.get('e' + board) || {}).at || Date.now(), v: now });
      // where the run now stands among that robot's drivers; the top 10 may attach their recording
      const all = now.filter((x, i, a) => a.findIndex(y => y.name === x.name && y.robot === x.robot && y.ts === x.ts) === i);
      const rank = bestPer(all.filter(x => x.robot === robot), !!B.hi).findIndex(x => x.ts === ts && x.name === name) + 1;
      if (mine.length) await pruneReplays(board, all.filter(x => !mine.some(m => m.ts === x.ts && m.name === x.name)), !!B.hi);
      await logEv({ k: 'new best', ...ev, value, ts, rank, was: mine.length ? (B.hi ? Math.max : Math.min)(...mine.map(x => x.value)) : null });
      return res.status(200).json({ ok: true, best: value, improved: true, rank, ts, ...(rank > 0 && rank <= TOP ? { repKey: repKey(board, robot, name, ts) } : {}) });
    }
    return res.status(405).json({ error: 'method' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server' });
  }
};
