// Leaderboard API (Vercel serverless function, Node).
// Every score is its own tiny blob whose path carries the data: lb/<board>/<value>_<robot>_<name hex>_<time>.txt
// so reads are one list() call and two drivers submitting at once never overwrite each other.
// GET  /api/lb?board=match&robot=all   -> { board, entries:[{name,robot,value,ts}] } (best per driver + robot)
// POST /api/lb {board,value,name,robot} -> keeps only the driver's best per board and robot
const { put, list, del } = require('@vercel/blob');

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

async function entries(board) {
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const board = String(req.query.board || 'match'), B = BOARDS[board];
      if (!B) return res.status(400).json({ error: 'unknown board' });
      let e = await entries(board); const rb = String(req.query.robot || 'all');
      if (rb !== 'all') e = e.filter(x => x.robot === rb);
      return res.status(200).json({ board, entries: bestPer(e, !!B.hi).slice(0, 50).map(({ url, ...r }) => r) });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const board = String(body.board || ''), B = BOARDS[board], name = cleanName(body.name), v = Number(body.value);
      const robot = ROBOTS.includes(String(body.robot)) ? String(body.robot) : 'mk5n';
      if (!B || !name || !Number.isFinite(v) || v < B.min || v > B.max) return res.status(400).json({ error: 'invalid score' });
      // ranked runs are driven in driver-station view the whole way (the page checks; older pages without the check are refused)
      if (body.view !== 'ds') return res.status(400).json({ error: 'driver station view only' });
      const value = B.hi ? Math.round(v) : Math.round(v * 100) / 100;
      const mine = (await entries(board)).filter(x => x.name.toLowerCase() === name.toLowerCase() && x.robot === robot);
      const keep = mine.find(x => (B.hi ? x.value >= value : x.value <= value));
      if (keep) return res.status(200).json({ ok: true, best: keep.value, improved: false });
      await put(`lb/${board}/${value}_${robot}_${hex(name)}_${Date.now()}.txt`, '1', { access: 'public', addRandomSuffix: false, contentType: 'text/plain' });
      if (mine.length) await del(mine.map(x => x.url));
      return res.status(200).json({ ok: true, best: value, improved: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server' });
  }
};
