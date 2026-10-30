// Relay logins on the Cloudflare Worker (/api/turn) with Turnix and the static relay together, against a stand-in Turnix
// API: the Worker asks with its token for 4 h logins in us-west (a free-plan region); Turnix's relay comes first and the
// static one after it; if Turnix fails, the static relay is still handed out.   node tests/cfturn.test.mjs
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), CF = path.join(ROOT, 'cf');
if (!fs.existsSync(path.join(ROOT, 'dist', 'cf', 'index.html'))) execSync('python3 build.py', { cwd: ROOT, stdio: 'ignore' });
let fail = false;const asked = [];
const mock = http.createServer((req, res) => { let b = '';req.on('data', d => b += d);req.on('end', () => {
  asked.push({ path: req.url, auth: req.headers.authorization, body: b });
  if (fail) { res.writeHead(500);res.end('down');return; }
  if (req.url.endsWith('/usage/current')) { res.writeHead(200, { 'Content-Type': 'application/json' });res.end(JSON.stringify({ current_plan: 'FREE', current_period_start: '2026-10-09T00:00:00Z', current_period_end: '2026-11-09T00:00:00Z', current_period_usage_gb: 1.37, is_overage_available: false, limit_before_avarage_gb: 10 }));return; }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ iceServers: [{ urls: ['stun:stun.turnix.io:3478'] }, { username: 'u1', credential: 'c1', urls: ['turn:us-west.turnix.io:3478?transport=udp', 'turn:us-west.turnix.io:3478?transport=tcp'] }] })); }); });
await new Promise(ok => mock.listen(0, '127.0.0.1', ok));const MP = mock.address().port;
async function worker(vars) {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'cfturn-')), PORT = 8990 + Math.floor(Math.random() * 100);
  const args = ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', state];for (const [k, v] of Object.entries(vars)) args.push('--var', k + ':' + v);
  const dev = spawn(path.join(CF, 'node_modules', '.bin', 'wrangler'), args, { cwd: CF, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';dev.stdout.on('data', d => log += d);dev.stderr.on('data', d => log += d);
  for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise(r => setTimeout(r, 500));
  const d = await fetch(`http://127.0.0.1:${PORT}/api/turn`).then(r => r.json()).catch(e => ({ err: e.message, log: log.slice(-800) }));
  // owner page relay use: refused without the owner key, Turnix's numbers with it
  const u = `http://127.0.0.1:${PORT}/api/lb?relay=1`;
  d.relayNoKey = await fetch(u).then(r => r.status).catch(() => 0);
  d.relay = await fetch(u, { headers: { 'X-Admin-Key': 'owner-key-1' } }).then(r => r.json()).catch(e => ({ err: e.message }));
  dev.kill('SIGTERM');await new Promise(r => setTimeout(r, 1500));fs.rmSync(state, { recursive: true, force: true });return d;
}
const vars = { TURNIX_API: `http://127.0.0.1:${MP}/api/v1`, TURNIX_API_TOKEN: 'test-token', TURN_URLS: 'turns:free.example.com:443?transport=tcp', TURN_USERNAME: 'su', TURN_CREDENTIAL: 'sc', ADMIN_KEY: 'owner-key-1' };
const R = {};
R.ok = await worker(vars);R.asked = asked.find(a => a.path.endsWith('/credentials/ice'));R.usageAsk = asked.find(a => a.path.endsWith('/usage/current'));
fail = true;R.down = await worker(vars);
mock.close();
const urls = d => (d.iceServers || []).map(s => [].concat(s.urls)[0]);
console.log(JSON.stringify({ ok: { provider: R.ok.provider, urls: urls(R.ok) }, asked: R.asked && { path: R.asked.path, auth: R.asked.auth, body: JSON.parse(R.asked.body || '{}') }, down: { provider: R.down.provider, urls: urls(R.down) }, relay: { noKey: R.ok.relayNoKey, ok: R.ok.relay, down: R.down.relay, auth: R.usageAsk && R.usageAsk.auth } }));
const ok = R.ok.provider === 'turnix+static' && urls(R.ok).join() === 'turn:us-west.turnix.io:3478?transport=udp,turns:free.example.com:443?transport=tcp' &&
  R.asked.path === '/api/v1/credentials/ice' && R.asked.auth === 'Bearer test-token' && JSON.parse(R.asked.body).ttl === 14400 && JSON.parse(R.asked.body).preferred_region === 'us-west' &&
  R.down.provider === 'static' && urls(R.down).join() === 'turns:free.example.com:443?transport=tcp' &&
  R.ok.relayNoKey === 404 && R.ok.relay.relay && R.ok.relay.relay.usedGb === 1.37 && R.ok.relay.relay.limitGb === 10 && R.ok.relay.relay.plan === 'FREE' &&
  R.usageAsk && R.usageAsk.auth === 'Bearer test-token' && R.down.relay.relay === null && /500/.test(R.down.relay.why);
console.log(ok ? 'PASS' : 'FAIL');process.exit(ok ? 0 : 1);
