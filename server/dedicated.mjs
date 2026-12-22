// FRC Drive Trainer: server rooms. Hosts online rooms 24/7 from this computer.
//
// It runs the trainer site in a hidden browser, one page per room. Each page hosts its room the way a player's page does
// (it runs the whole match) but has no driver of its own. Players reach the rooms through a free Cloudflare quick
// tunnel (an ordinary https address, so school networks let it through); nothing on this computer is opened to the
// internet except this relay. The rooms appear in the trainer's room list by themselves.
//
//   npm start                  start the server (see README.md)
//   npm run bench              find how many full rooms this computer can run
//
// Settings (environment variables): NAME (shown in the room list), MAX_ROOMS (default: from npm run bench, saved in
// bench.json, else 2), SITE (the trainer site), PORT (local port, default 8790), TUNNEL=0 (no tunnel: local testing).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ARGS = process.argv.slice(2), BENCH = ARGS.includes('--bench');
const SITE = (process.env.SITE || 'https://frc-drive-trainer.davidcuizhh1.workers.dev').replace(/\/$/, '');
const PORT = +process.env.PORT || 8790;
const NAME = String(process.env.NAME || 'Home server').replace(/[^A-Za-z0-9 _.\-]/g, '').slice(0, 20) || 'Home server';
const TUNNEL = process.env.TUNNEL !== '0' && !BENCH;
const BENCH_FILE = path.join(HERE, 'bench.json');
const savedMax = (() => { try { return JSON.parse(fs.readFileSync(BENCH_FILE, 'utf8')).maxRooms | 0; } catch { return 0; } })();
const MAX_ROOMS = Math.max(1, +process.env.MAX_ROOMS || savedMax || 2);
const IDLE_CLOSE_MS = 5 * 60 * 1000;   // an extra empty room closes after 5 minutes (one empty room always waits)
const PEERJS_RE = /^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/peerjs\/|cdn\.jsdelivr\.net\/npm\/peerjs@|[0-9a-z-]+\.peerjs\.com\/)/;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- the relay: players (WebSocket /ws?room=CODE) <-> the room's page ----------
// From a player: one binary frame per message. To the page: [u32 player id][message]. From the page: [u32 player id]
// [u8 droppable][message]; a droppable one (a snapshot between keyframes) is skipped while that player's link is backed up.
const rooms = new Map();   // code -> room
let nextPlayer = 1;
// Tests only (TEST_VENDOR set and no tunnel, so never reachable from the internet): evaluate an expression in a room's
// page, so a test can read the host side of a room (tests/rbtrace.mjs). POST /test/eval?room=CODE, body: a JS expression.
const TEST_EVAL = !!process.env.TEST_VENDOR && process.env.TUNNEL === '0' && !BENCH;
async function testEval(req, res) {
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 1 << 20) { res.writeHead(413); res.end(); return; } }
  const room = rooms.get(String(new URL(req.url, 'http://x').searchParams.get('room') || '').toUpperCase());
  let out;
  try { if (!room?.page) throw Error('no such room'); out = { ok: true, value: await room.page.evaluate(body) }; } catch (e) { out = { ok: false, error: String(e.message || e).slice(0, 500) }; }
  res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
}
const server = http.createServer((req, res) => {
  // the custom header makes a browser ask first (CORS preflight, never granted), so no web page can post here
  if (TEST_EVAL && req.method === 'POST' && req.url.startsWith('/test/eval') && req.headers['x-test-eval'] === '1') { testEval(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }); return; }
  if (req.url === '/' || req.url.startsWith('/status')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ name: NAME, rooms: [...rooms.values()].map(r => ({ code: r.code, ready: r.ready, drivers: r.drivers, match: r.match, rate: r.rate })) }));
    return;
  }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
// a player whose link died without closing (a laptop lid shut, Wi-Fi dropped, a tunnel that never passed the close on) stays
// seated in its room for good: every 15 s each link is pinged, and one that did not answer the last ping is closed
setInterval(() => { for (const ws of wss.clients) { if (ws.isAlive === false) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch {} } }, 15000).unref?.();
server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => {});
  let u; try { u = new URL(req.url, 'http://x'); } catch { sock.destroy(); return; }   // "GET //": not an address. It threw here and took every room down with it
  if (u.pathname !== '/ws') { sock.destroy(); return; }
  wss.handleUpgrade(req, sock, head, ws => playerJoined(ws, String(u.searchParams.get('room') || '').toUpperCase()));
});
const MAX_LINKS = 40;   // links to one room: 6 drivers, 6 watchers, and room for people reconnecting. The page decides who gets a seat
function playerJoined(ws, code) {
  const room = rooms.get(code);
  if (!room || !room.ready || !room.link) { ws.close(4004, 'no such room'); return; }
  if (room.players.size >= MAX_LINKS) { ws.close(4008, 'too many connections'); return; }
  const id = nextPlayer++;
  room.players.set(id, ws);
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  room.link.send(JSON.stringify({ t: 'open', id }));
  ws.on('message', (data, binary) => {
    if (!binary || !room.link) return;
    const head = Buffer.alloc(4); head.writeUInt32BE(id, 0);
    room.link.send(Buffer.concat([head, Buffer.isBuffer(data) ? data : Buffer.from(data)]));
  });
  ws.on('close', () => { if (room.players.delete(id) && room.link) room.link.send(JSON.stringify({ t: 'close', id })); });
  ws.on('error', () => {});
}
function fromPage(room, msg) {
  if (typeof msg === 'string') {
    let m; try { m = JSON.parse(msg); } catch { return; }
    if (m.t === 'ready') { room.ready = true; log('room', room.code, 'open'); }
    else if (m.t === 'status') { room.drivers = m.drivers | 0; room.match = !!m.match; room.rate = +m.rate || 0; if (room.drivers > 0) room.emptySince = 0; else if (!room.emptySince) room.emptySince = Date.now(); }
    else if (m.t === 'kick') { const ws = room.players.get(m.id); if (ws) { room.players.delete(m.id); ws.close(); } }
    return;
  }
  const buf = Buffer.isBuffer(msg) ? msg : Buffer.from(msg);
  if (buf.length < 5) return;
  const ws = room.players.get(buf.readUInt32BE(0));
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  if (buf[4] === 1 && ws.bufferedAmount > 256 * 1024) return;   // backed up: this snapshot is skipped, a newer one follows
  ws.send(buf.subarray(5), { binary: true });
}

// ---------- rooms: one hidden page each ----------
let browser = null, tunnelUrl = '', siteVersion = '';
const letters = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXYZ'[Math.floor(Math.random() * 21)]).join('');   // no vowels, as netCode in sim_src.html: a code must not spell a word
async function startBrowser() {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  browser.on('disconnected', () => { log('the hidden browser closed; restarting it'); browser = null; for (const r of [...rooms.values()]) closeRoom(r, 'browser closed'); setTimeout(() => startBrowser().catch(e => log('browser:', e.message)), 3000); });
}
async function openRoom() {
  if (!browser) return null;
  let code; do code = letters(); while (rooms.has(code));
  const room = { code, page: null, link: null, ready: false, players: new Map(), drivers: 0, match: false, rate: 0, emptySince: Date.now(), opened: Date.now(), version: siteVersion };
  rooms.set(code, room);
  try {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
    await ctx.addInitScript(name => { try { localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, _mv: 2, field: 'rebuilt', askedName: true, driverName: name, quality: 'low', arena: false, robot: '5829', sound: false })); } catch (e) {} }, NAME);
    if (process.env.TEST_VENDOR) await ctx.route('**/*', r => {   // tests only: local copies of the 3D libraries, nothing else leaves the computer
      const u = r.request().url();
      for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: path.join(process.env.TEST_VENDOR, f), contentType: 'application/javascript' });
      return u.startsWith(SITE) || /^(data|blob):/.test(u) || PEERJS_RE.test(u) ? r.continue() : r.abort();   // PeerJS: the route for networks that block the WebSocket
    });
    const page = await ctx.newPage();
    room.page = page; room.ctx = ctx;
    page.on('crash', () => { log('room', code, 'page crashed'); closeRoom(room, 'crash'); });
    page.on('pageerror', e => log('room', code, 'page error:', String(e.message || e).slice(0, 200)));
    await page.routeWebSocket('wss://relay.local/**', link => {
      room.link = link;
      link.onMessage(m => fromPage(room, m));
      link.onClose(() => { if (room.link === link) { room.link = null; closeRoom(room, 'link closed'); } });
    });
    const q = new URLSearchParams({ serverRoom: code, relay: 'wss://relay.local/host/' + code });
    if (tunnelUrl) q.set('ws', tunnelUrl);
    await page.goto(SITE + '/?' + q.toString(), { timeout: 120000 });
    return room;
  } catch (e) { log('room', code, 'could not open:', e.message); closeRoom(room, 'open failed'); return null; }
}
async function closeRoom(room, why) {
  if (!rooms.has(room.code)) return;
  rooms.delete(room.code);
  log('room', room.code, 'closed' + (why ? ' (' + why + ')' : ''));
  for (const ws of room.players.values()) try { ws.close(4000, 'room closed'); } catch {}
  room.players.clear();
  try { await room.page?.evaluate(() => { try { netLeave(true); } catch (e) {} }); } catch {}   // takes it off the room list
  try { await room.ctx?.close(); } catch {}
}
// keep one empty room waiting; open more as rooms fill, up to MAX_ROOMS; close extra empty ones; reload empty rooms
// after the site updates
let opening = false;
async function manage() {
  if (opening || !browser || (TUNNEL && !tunnelUrl)) return;
  const list = [...rooms.values()], empty = list.filter(r => r.drivers === 0);
  for (const r of empty) if (r.ready && siteVersion && r.version && r.version !== siteVersion) { await closeRoom(r, 'site updated'); return; }
  if (empty.length > 1) { const old = empty.filter(r => r.ready && r.emptySince && Date.now() - r.emptySince > IDLE_CLOSE_MS).sort((a, b) => a.opened - b.opened)[0]; if (old) await closeRoom(old, 'empty'); }
  if (!list.some(r => r.drivers === 0) && rooms.size < MAX_ROOMS) { opening = true; try { await openRoom(); } finally { opening = false; } }
}
async function checkVersion() {
  try { const r = await fetch(SITE + '/version.json', { cache: 'no-store' }); if (r.ok) { const v = (await r.json()).build || ''; if (v && v !== siteVersion) { if (siteVersion) log('site updated: empty rooms reload'); siteVersion = v; } } } catch {}
}

// ---------- the tunnel ----------
let tunnelProc = null;
function startTunnel() {
  const bin = process.env.CLOUDFLARED || 'cloudflared';
  tunnelProc = spawn(bin, ['tunnel', '--no-autoupdate', '--url', 'http://localhost:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'] });
  const seen = d => { const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(d)); if (m && m[0] !== tunnelUrl) { const was = tunnelUrl; tunnelUrl = m[0]; log('players reach this server at', tunnelUrl); if (was) for (const r of [...rooms.values()]) closeRoom(r, 'new tunnel address'); } };
  tunnelProc.stdout.on('data', seen); tunnelProc.stderr.on('data', seen);
  tunnelProc.on('error', e => { log(e.code === 'ENOENT' ? "cloudflared isn't installed. Install it (see README.md), then start again." : 'tunnel: ' + e.message); process.exit(1); });
  tunnelProc.on('exit', code => { log('the tunnel stopped (' + code + '); restarting it'); tunnelUrl = ''; setTimeout(startTunnel, 3000); });
}

// ---------- bench: full rooms of fake drivers until the computer can't keep up ----------
// a fake driver speaks the trainer's message format (wsPack in sim_src.html): [u32 head length][JSON [message, sizes]]
const pack = m => { const head = Buffer.from(JSON.stringify([m, []])), out = Buffer.alloc(4 + head.length); out.writeUInt32BE(head.length, 0); head.copy(out, 4); return out; };
let benchBytes = 0;
function fakeDriver(code, i) {
  const ws = new WebSocket('ws://localhost:' + PORT + '/ws?room=' + code);
  let q = 0, t = 0;
  ws.on('open', () => {
    ws.send(pack({ t: 'hello', v: 7, auto: 'drive', name: 'Bench ' + (i + 1), robot: ['5829', '9995'][i % 2], alliance: i < 3 ? 'blue' : 'red', station: i % 3 + 1, start: { x: null, y: [1, 4, 7][i % 3], th: 0, free: false, under: false } }));
    const timer = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) { clearInterval(timer); return; }
      t += 0.05; q++;
      ws.send(pack({ t: 'in', q, ct: Date.now(), lx: Math.sin(t * 0.7 + i), ly: Math.cos(t * 0.5 + i * 2), rx: Math.sin(t * 0.3 + i) * 0.5, a: false, b: false, w: Math.sin(t + i) > 0, s: Math.sin(t * 0.4 + i) > 0.6, e: false, r: false }));
    }, 50);
  });
  ws.on('message', d => { benchBytes += d.length || d.byteLength || 0; });
  ws.on('error', () => {});
  return ws;
}
async function bench() {
  log('bench: rooms with 6 drivers each, driving and intaking, until the match runs slower than real time');
  const drivers = [];
  let good = 0;
  for (let n = 1; n <= 8; n++) {
    const room = await openRoom();
    if (!room) break;
    for (let k = 0; k < 600 && !room.ready; k++) await new Promise(r => setTimeout(r, 200));
    if (!room.ready) { log('bench: room', n, "didn't open"); break; }
    for (let i = 0; i < 6; i++) drivers.push(fakeDriver(room.code, i));
    await new Promise(r => setTimeout(r, 15000));
    await room.page.evaluate(() => { try { if (!match.on) $('b-match').click(); } catch (e) {} });   // a running match: the full load
    const b0 = benchBytes, w0 = Date.now();
    await new Promise(r => setTimeout(r, 20000));
    const perDriver = (benchBytes - b0) / ((Date.now() - w0) / 1000) / drivers.length / 1024, joined = [...rooms.values()].map(r => r.drivers).join('/');
    const rates = [...rooms.values()].map(r => r.rate), worst = Math.min(...rates), load = os.loadavg()[0] / os.cpus().length;
    log(`bench: ${n} room(s) (drivers ${joined}): slowest room runs at ${(worst * 100).toFixed(0)} % of real time; CPU load ${(load * 100).toFixed(0)} %; ${perDriver.toFixed(0)} KB/s to each player`);
    if (worst < 0.98 || load > 0.9) break;   // not keeping up, or no CPU left for the operating system and the tunnel
    good = n;
  }
  for (const ws of drivers) try { ws.close(); } catch {}
  const max = Math.max(1, good);
  fs.writeFileSync(BENCH_FILE, JSON.stringify({ maxRooms: max, at: new Date().toISOString(), cpus: os.cpus().length, cpu: os.cpus()[0]?.model }, null, 1));
  log(`bench: this computer runs ${max} full room(s) smoothly. Saved to bench.json: npm start uses it.`);
  process.exit(0);
}

// ---------- start ----------
server.listen(PORT, '127.0.0.1', async () => {
  log(`${NAME}: relay on localhost:${PORT}, site ${SITE}`);
  await checkVersion();
  await startBrowser();
  if (BENCH) { await bench(); return; }
  log(`up to ${MAX_ROOMS} room(s) at once` + (savedMax ? ' (from bench.json)' : ' (run npm run bench to measure this computer)'));
  if (TUNNEL) startTunnel(); else log('no tunnel (TUNNEL=0): local testing only');
  setInterval(() => manage().catch(e => log('manage:', e.message)), 3000);
  setInterval(checkVersion, 5 * 60 * 1000);
});
const quit = async () => { log('stopping'); for (const r of [...rooms.values()]) await closeRoom(r, 'server stopping'); try { tunnelProc?.kill(); } catch {} try { await browser?.close(); } catch {} process.exit(0); };
process.on('SIGINT', quit); process.on('SIGTERM', quit);
