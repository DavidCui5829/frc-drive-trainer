// TURN relay credentials for online play (Vercel serverless function, Node).
// School and work Wi-Fi usually block direct links between computers (and the UDP that WebRTC normally uses), so two
// drivers on such a network can find each other's room but cannot open the game link. A TURN relay on port 443 (TLS)
// gets through, because to the firewall it looks like ordinary HTTPS. This function hands the pages short-lived
// credentials for a TURN service. Set ONE of these in the Vercel project's environment variables:
//   Cloudflare (Realtime -> TURN Server):     CF_TURN_KEY_ID, CF_TURN_KEY_API_TOKEN
//   Metered (metered.ca, free plan):          METERED_DOMAIN (e.g. myapp.metered.live), METERED_API_KEY
//   Any fixed login (e.g. ExpressTURN free):  TURN_URLS (comma separated, e.g. turns:host:443?transport=tcp,turn:host:3478),
//                                             TURN_USERNAME, TURN_CREDENTIAL
// GET /api/turn -> { iceServers:[...], provider }   or { iceServers:[], provider:null } when none is set up
let cache = null; // { at, body } (credentials last 24 h; hand out the same ones for an hour)

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const E = process.env, provider = E.CF_TURN_KEY_ID && E.CF_TURN_KEY_API_TOKEN ? 'cloudflare'
    : E.METERED_DOMAIN && E.METERED_API_KEY ? 'metered' : E.TURN_URLS && E.TURN_USERNAME && E.TURN_CREDENTIAL ? 'static' : null;
  if (!provider) return res.status(200).json({ iceServers: [], provider: null });
  try {
    if (!cache || Date.now() - cache.at > 3600e3) {
      let list;
      if (provider === 'static') list = [{ urls: E.TURN_URLS.split(',').map(u => u.trim()).filter(Boolean), username: E.TURN_USERNAME, credential: E.TURN_CREDENTIAL }];
      else {
        const r = provider === 'cloudflare'
          ? await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(E.CF_TURN_KEY_ID)}/credentials/generate-ice-servers`, {
            method: 'POST', headers: { Authorization: `Bearer ${E.CF_TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) })
          : await fetch(`https://${E.METERED_DOMAIN.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}/api/v1/turn/credentials?apiKey=${encodeURIComponent(E.METERED_API_KEY)}`);
        if (!r.ok) { console.error('turn', provider, r.status); return res.status(200).json({ iceServers: [], provider: null, error: 'turn ' + r.status }); }
        const d = await r.json();list = Array.isArray(d) ? d : Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers];
      }
      // browsers refuse port 53, so drop those URLs
      const iceServers = list.filter(Boolean).map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
      cache = { at: Date.now(), body: { iceServers, provider } };
    }
    return res.status(200).json(cache.body);
  } catch (err) {
    console.error(err);
    return res.status(200).json({ iceServers: [], provider: null, error: 'server' });
  }
};
