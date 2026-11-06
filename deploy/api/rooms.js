// Open online rooms (Vercel serverless function, Node, same Blob store as the leaderboard).
// One blob per listed room; its path carries the data, so a read is one list() call:
//   rooms/<CODE>_<host name hex>_<drivers>_<robot>_<match 0|1>_<private 0|1>_<key hash>.txt
// Legacy six-part paths are public rooms. Admission approval stays on the host's peer link.
// A hosting page re-registers every 20 s; a room not refreshed for 60 s is gone (the host closed the tab or lost the
// connection). Only the page that opened a room (it holds the key) can refresh or remove it.
// GET    /api/rooms                                   -> { rooms:[{code,host,drivers,max,robot,match,age}] }
// POST   /api/rooms {code,host,drivers,robot,match,key} -> { ok } (409 if another page holds that code)
// DELETE /api/rooms?code=ABCD&key=...                  -> { ok }
const { put, list, del } = require('@vercel/blob');
const crypto = require('crypto');

const MAX = 6, TTL = 150000, ROBOTS = ['5829', '9995', 'mk5n'];
const cleanName = s => String(s || '').replace(/[^A-Za-z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const hex = s => Buffer.from(s, 'utf8').toString('hex');
const unhex = s => Buffer.from(s, 'hex').toString('utf8');
const keyHash = k => crypto.createHash('sha256').update(String(k)).digest('hex').slice(0, 16);
const validCode = c => /^[A-Z]{4}$/.test(c);

// list() is one of the store's scarce "advanced operations" (2,000 a month on the free plan): the listing is kept in this
// instance for CACHE_MS and this instance's writes update it at once; GET answers are also cached by the CDN for 10 s
const CACHE_MS = 8000;let memo = null;
async function rooms(fresh) { if (!fresh && memo && Date.now() - memo.at < CACHE_MS) return memo.v; const v = await roomsRaw(); memo = { at: Date.now(), v }; return v; }
const remember = v => { memo = { at: memo ? memo.at : Date.now(), v }; };
async function roomsRaw() {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: 'rooms/', limit: 1000, cursor });
    for (const b of r.blobs) {
      const p = b.pathname.split('/').pop().replace(/\.txt$/, '').replace(/-[A-Za-z0-9]+$/, '').split('_');
      if (![6, 7].includes(p.length) || !validCode(p[0])) continue;
      out.push({ code: p[0], host: unhex(p[1]), drivers: +p[2], robot: p[3], match: p[4] === '1', privacy: p.length === 7 && p[5] === '1' ? 'private' : 'public', hash: p[p.length - 1],
        at: new Date(b.uploadedAt).getTime(), url: b.url });
    }
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const now = Date.now();
    if (req.method === 'GET') {
      const all = await rooms(), live = [], stale = [];
      for (const r of all) (now - r.at < TTL ? live : stale).push(r);
      if (stale.length) { await del(stale.slice(0, 50).map(r => r.url)).catch(() => {}); remember(all.filter(r => !stale.includes(r))); }
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=20');
      // newest registration per code (a refresh puts the new blob before removing the old one)
      const by = new Map();for (const r of live) { const o = by.get(r.code); if (!o || r.at > o.at) by.set(r.code, r); }
      const out = [...by.values()].filter(r => r.privacy !== 'private').sort((a, b) => (a.drivers >= MAX) - (b.drivers >= MAX) || a.host.localeCompare(b.host))
        .map(r => ({ code: r.code, host: r.host, drivers: r.drivers, max: MAX, robot: r.robot, match: r.match, privacy: r.privacy || 'public', age: Math.round((now - r.at) / 1000) }));
      return res.status(200).json({ rooms: out });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const code = String(body.code || ''), key = String(body.key || ''), host = cleanName(body.host) || 'Host';
      const drivers = Math.max(1, Math.min(MAX, Math.round(Number(body.drivers) || 1)));
      const robot = ROBOTS.includes(String(body.robot)) ? String(body.robot) : 'mk5n', match = body.match ? 1 : 0;
      const privacy = body.privacy === 'private' ? 'private' : 'public';
      if (!validCode(code) || key.length < 16 || key.length > 64) return res.status(400).json({ error: 'invalid room' });
      const h = keyHash(key), mine = (await rooms()).filter(r => r.code === code);
      if (mine.some(r => r.hash !== h && now - r.at < TTL)) return res.status(409).json({ error: 'code in use' });
      // Private hosts are reachable by their shared code, not by public Blob listings.
      if (privacy === 'private') {
        const owned = mine.filter(r => r.hash === h);
        if (owned.length) await del(owned.map(r => r.url));
        remember((await rooms()).filter(r => !owned.includes(r)));
        return res.status(200).json({ ok: true, listed: false });
      }
      const nb = await put(`rooms/${code}_${hex(host)}_${drivers}_${robot}_${match}_${privacy === 'private' ? 1 : 0}_${h}.txt`, '1',
        { access: 'public', addRandomSuffix: true, contentType: 'text/plain' });
      if (mine.length) await del(mine.map(r => r.url)).catch(() => {});
      remember((await rooms()).filter(r => r.code !== code).concat([{ code, host, drivers, robot, match: !!match, privacy, hash: h, at: now, url: nb && nb.url }]));
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      const code = String(req.query.code || ''), key = String(req.query.key || '');
      if (!validCode(code)) return res.status(400).json({ error: 'invalid room' });
      const h = keyHash(key);let mine = (await rooms()).filter(r => r.code === code && r.hash === h);if (!mine.length) mine = (await rooms(true)).filter(r => r.code === code && r.hash === h);
      if (mine.length) { await del(mine.map(r => r.url)); remember((await rooms()).filter(r => !mine.includes(r))); }
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server' });
  }
};
