// TURN relay credentials for online play (Vercel serverless function, Node).
// School and work Wi-Fi usually block direct links between computers (and the UDP that WebRTC normally uses), so two
// drivers on such a network can find each other's room but cannot open the game link. A TURN relay on port 443 (TLS)
// gets through, because to the firewall it looks like ordinary HTTPS. This function hands the pages short-lived
// credentials for Cloudflare's TURN service (free tier), made from a long-term TURN key that stays on the server:
//   Vercel project env:  CF_TURN_KEY_ID, CF_TURN_KEY_API_TOKEN   (Cloudflare dashboard -> Realtime -> TURN Server)
// GET /api/turn -> { iceServers:[...], provider:'cloudflare' }   or { iceServers:[], provider:null } when not set up
let cache = null; // { at, body } (credentials last 24 h; hand out the same ones for an hour)

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const id = process.env.CF_TURN_KEY_ID, token = process.env.CF_TURN_KEY_API_TOKEN;
  if (!id || !token) return res.status(200).json({ iceServers: [], provider: null });
  try {
    if (!cache || Date.now() - cache.at > 3600e3) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) });
      if (!r.ok) { console.error('turn', r.status); return res.status(200).json({ iceServers: [], provider: null, error: 'turn ' + r.status }); }
      const d = await r.json(), list = Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers];
      // browsers refuse port 53, so drop those URLs
      const iceServers = list.filter(Boolean).map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
      cache = { at: Date.now(), body: { iceServers, provider: 'cloudflare' } };
    }
    return res.status(200).json(cache.body);
  } catch (err) {
    console.error(err);
    return res.status(200).json({ iceServers: [], provider: null, error: 'server' });
  }
};
