// Random use of an online room by three real pages (2026-12-22). They join, watch, take seats, change robots, settings and names, start and end
// matches, leave, get removed and reload in any order; after many of the steps every page must agree with the host: who sits where with which robot,
// who watches or waits, whether a match runs and in which mode, and where each robot stands. A difference counts only if it is still there seconds
// later (this computer draws three pages at once). It found nothing on the day it was written; the faults of that week (a robot nobody drove, a
// match that went on after its host had left, two drivers in one seat) are the kind it is for.
//   node tests/roomfuzz.mjs <dist> [seed] [seconds]             room hosted by the first page (the pages find each other through PeerJS: needs the internet)
//   node tests/roomfuzz.mjs <dist> [seed] [seconds] --server    room of the room server (server/dedicated.mjs on this computer, no tunnel, no internet)
// The seed fixes the choice of actions, not their timing. The last actions are printed with every fault.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serveSite } from './support/static-site.mjs';
const ROOT = new URL('..', import.meta.url).pathname, VENDOR = path.join(ROOT, 'tests/vendor'), args = process.argv.slice(2), SERVER = args.includes('--server'),
  [dist = 'dist', seed0 = '1', secs = '45'] = args.filter(a => a !== '--server'), DIST = path.resolve(dist), SECONDS = +secs, proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
if (SERVER && !fs.existsSync(path.join(ROOT, 'server/node_modules/ws'))) { console.log('SKIP: run npm install in server/ first\nERRORS []'); process.exit(0); }
const random = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rnd = random(+seed0 | 0), pick = a => a[Math.floor(rnd() * a.length)], sleep = ms => new Promise(r => setTimeout(r, ms));
const start = Date.now(), at = () => ((Date.now() - start) / 1000).toFixed(1), errs = [], faults = [], done = [];

/* ---- the room server, and what the site's API says about its room ---- */
let code = '', site = null, srv = null, srvLog = '', RELAY = '';
async function startServer() {
  site = await serveSite(DIST); const port = 9100 + (process.pid % 400) * 2; RELAY = 'http://127.0.0.1:' + port;
  srv = spawn(process.execPath, ['dedicated.mjs'], { cwd: path.join(ROOT, 'server'), stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SITE: site.origin, PORT: String(port), TUNNEL: '0', MAX_ROOMS: '1', TEST_VENDOR: VENDOR, NAME: 'Test server' } });
  srv.stdout.on('data', d => { srvLog += d; }); srv.stderr.on('data', d => { srvLog += d; }); process.on('exit', () => { try { srv.kill('SIGTERM'); } catch (e) {} });
  for (let k = 0; k < 150 && !code; k++) { try { code = (await (await fetch(RELAY + '/status')).json()).rooms.find(r => r.ready)?.code || ''; } catch (e) {} if (!code) await sleep(1000); }
  if (!code) throw Error('the room server opened no room: ' + srvLog.slice(-400)); }
const hostEval = async f => { const r = await (await fetch(RELAY + '/test/eval?room=' + code, { method: 'POST', headers: { 'X-Test-Eval': '1' }, body: '(' + f + ')()' })).json(); if (!r.ok) throw Error('server page: ' + r.error); return r.value; };

/* ---- three players ---- */
const NAMES = ['Ana', 'Jo', 'Wes'], ROBOTS = ['5829', '9995', 'tall'];
if (SERVER) await startServer();
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], ...(proxy && !SERVER ? { proxy: { server: proxy } } : {}) });
async function player(i) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 700, height: 460 } }), room = () => ({ code, host: 'Test server', drivers: 0, max: 6, robot: '5829', match: false, age: 1, ws: RELAY });
  await ctx.route('**/*', r => { const u = r.request().url(), json = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(o) });
    if (/\/api\//.test(u)) return json({ iceServers: [], robots: [], rooms: SERVER ? [room()] : [] });
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: 'application/javascript' });
    return /fonts\.(googleapis|gstatic)/.test(u) || SERVER && /^https:/.test(u) ? r.abort() : r.continue(); });
  await ctx.addInitScript(c => { if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify(c)); }, { _v: 3, _set3: 1, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'drive', driverName: NAMES[i], robot: ROBOTS[i], alliance: 'blue', station: i + 1 });
  const p = await ctx.newPage(), x = { p, name: NAMES[i] }; p.on('dialog', d => d.accept()); p.on('pageerror', e => errs.push(at() + ' ' + x.name + ': ' + e.message + ' ' + (String(e.stack).split('\n')[1] || '').trim().slice(0, 120)));
  x.load = async () => { await p.goto(SERVER ? site.origin : 'file://' + DIST + '/index.html', { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 200000 }); await p.evaluate(() => { paused = false; }); };
  await x.load(); return x; }
const P = await Promise.all([0, 1, 2].map(player)), H = SERVER ? null : P[0], guests = SERVER ? P : P.slice(1);
const hostRoom = async () => { await H.p.evaluate(() => { if (!menuOpen) openMenu(); nav('online'); netHost(); }); await H.p.waitForFunction(() => ONL.role === 'host' && ONL.code.length === 4, null, { timeout: 60000 }); code = await H.p.evaluate(() => ONL.code); };
if (H) await hostRoom();

/* ---- what a page knows ---- */
const STATE = () => { const f = v => +(+v || 0).toFixed(2), on = !!ONL.role; return { role: ONL.role, pend: ONL.pend, stage: ONL.stage, code: ONL.code, me: ONL.me, watch: !!ONL.watch, match: match.on, lead: on && netAmLead(), robot: S.robot, driven: RP.key, al: S.alliance, st: S.station, menu: menuOpen, x: f(player.x), y: f(player.y),
  rollback: NETROOM ? NETROOM.phase : '', seats: (on ? netRosterNow() : []).map(r => [r.name, r.robot, r.al, r.st, r.lead ? 'lead' : ''].join(' ').trim()).sort(), look: on ? netLookers().slice().sort() : [], wait: on ? netWaiting().slice().sort() : [],
  bots: SPLIT ? SPLIT.c.map(c => ({ id: c.netId, robot: c.S.robot, driven: c.RP.key, al: c.S.alliance, st: c.S.station, ghost: !!c.ghost, shown: c.mesh ? c.mesh.visible : null, x: f(c.player.x), y: f(c.player.y) })) : [] }; };
const state = x => x.p.evaluate(STATE), hostState = () => H ? state(H) : hostEval(STATE);
const leader = async () => { if (H) return H; for (const x of P) if ((await state(x)).lead) return x; return null; };

/* ---- the actions: [how often, on whom, what]; 'no' means it was not possible now and does not count ---- */
const inRoomScreen = (x, f) => x.p.evaluate(([f, r]) => { if (!ONL.role) return 'no'; toRoom(); return (0, eval)('(' + f + ')')(r); }, [String(f), rnd()]);
const byLeader = async f => { const x = await leader(); return x ? inRoomScreen(x, f) : 'no'; };
const ACT = {
  join: [9, guests, async x => { const s = await state(x); if (s.role || s.pend) return 'no'; const watch = rnd() < 0.3; await x.p.evaluate(([c, w]) => { netWatchSet(w); if (!menuOpen) openMenu(); nav('online-menu'); $('netCodeIn').value = c; $('netJoin').click(); }, [code, watch]); return watch ? 'to watch' : ''; }],
  leave: [2, guests, x => x.p.evaluate(() => { if (!ONL.role) return 'no'; netLeave(); return ''; })],
  seat: [4, P, x => inRoomScreen(x, r => { const L = [...document.querySelectorAll('.lby-slot.open:not(:disabled)')], b = L[Math.floor(r * L.length)]; if (!b) return 'none open'; b.click(); return b.dataset.al + b.dataset.st; })],
  sides: [2, P, x => inRoomScreen(x, () => { if ($('netSwitch').disabled) return 'off'; $('netSwitch').click(); return ''; })],
  robot: [3, P, x => inRoomScreen(x, r => { const L = [...document.querySelectorAll('#lbyRobs button:not(:disabled)')].filter(b => b.offsetParent), b = L[Math.floor(r * L.length)]; if (!b) return 'locked'; b.click(); return b.dataset.k; })],
  start: [4, P, () => byLeader(() => { if ($('netMatch').hidden) return 'running'; $('netMatch').click(); return ''; })],
  end: [2, P, async () => { const x = await leader(); return x ? x.p.evaluate(() => { if (!match.on) return 'no'; closeMenu(); openPause(); if (!$('pmEnd').hidden) $('pmEnd').click(); return ''; }) : 'no'; }],
  fouls: [1, P, () => byLeader(() => { if ($('netFouls').disabled) return 'locked'; $('netFouls').click(); return ''; })],
  orders: [1, guests, async x => { const s = await state(x); if (s.role !== 'client' || s.lead) return 'no'; await x.p.evaluate(() => { for (const a of ['start', 'end', 'kick']) netSend({ t: 'lead', a, id: 1 }); }); return 'from someone who does not lead'; }],
  drive: [5, P, async x => { const k = pick(['w', 'a', 's', 'd', 'e', 'q']); await x.p.evaluate(() => { if (menuOpen) closeMenu(); if (pmOpen) closePause(); }); await x.p.keyboard.down(k); await sleep(500); await x.p.keyboard.up(k); return k; }],
  key: [3, P, async x => { const k = pick(['Escape', 'Enter', 'c', 'Tab', 'h', 'p', 'r', '2', '3']); await x.p.keyboard.press(k); return k; }],
  setting: [3, P, x => inRoomScreen(x, r => { const F = [['speedLimit', 60], ['speedLimit', 100], ['fieldCentric', false], ['fieldCentric', true], ['autoAlign', false], ['mass', 50], ['fov', 80], ['deadband', 8], ['maxRot', 1], ['alliance', 'red'], ['fuelCount', 96], ['tol', 'easy']], [k, v] = F[Math.floor(r * F.length)]; setVal(SCHEMA.find(f => f.k === k), v); return k + ' ' + v; })],
  name: [1, P, x => inRoomScreen(x, r => { S.driverName = S.driverName.replace(/\d*$/, '') + Math.floor(r * 90); netNameChanged(); return S.driverName; })],
  reload: [1, guests, async x => { await x.load(); return ''; }],
  drop: [2, guests, x => x.p.evaluate(() => { if (ONL.role !== 'client') return 'no'; const h = ONL.host; if (h.shut) h.shut(); else h.close(); return match.on ? 'the link, in a match' : 'the link'; })],   /* the page gets back in by itself */
  ...(H ? { 'another room': [0.5, [H], async () => { await H.p.evaluate(() => netLeave()); await hostRoom(); return code; }] } : {}), };
const total = Object.values(ACT).reduce((a, [w]) => a + w, 0);

/* ---- do they agree? ---- */
async function settled() { let h, all; for (let i = 0; i < 14; i++) { [h, ...all] = await Promise.all([hostState(), ...P.map(state)]);
    const busy = all.some(s => s.pend) || h.rollback && h.rollback !== 'running' || all.some(s => s.role === 'client' && (s.match !== h.match || !s.watch && !!s.rollback !== !!h.rollback || String(s.seats) !== String(h.seats))); if (!busy && i > 1) break; await sleep(500); } return [h, all]; }
async function differences() { const [h, all] = await settled(), out = [], say = (m, ...x) => out.push(m + ' ' + JSON.stringify(x).slice(0, 700)); if (h.role !== 'host') { say('the host has no room', h); return out; }
  const seats = h.seats.map(s => /(red|blue) \d/.exec(s)[0]); if (new Set(seats).size < seats.length) say('two drivers in one seat', h.seats); if (SERVER && h.seats.length && h.seats.filter(s => / lead$/.test(s)).length !== 1) say('not one leader', h.seats);
  let inside = 0; for (const [i, s] of all.entries()) { const n = P[i].name; if (P[i] === H) continue; if (s.pend) { say(n + ' is still joining', s.pend, s.stage); continue; } if (!s.role) continue; inside++;
    if (s.code !== h.code) say(n + ' is in another room', s.code, h.code); if (String(s.seats) !== String(h.seats)) say(n + ' sees other seats', s.seats, h.seats); if (String([s.look, s.wait]) !== String([h.look, h.wait])) say(n + ' sees others watching or waiting', s.look, h.look, s.wait, h.wait); if (s.match !== h.match) say(n + ' and the match', s.match, h.match);
    const mine = h.bots.find(b => b.id === s.me); if (!mine) { say(n + ' has no place at the host', s.me, h.bots); continue; } if (s.watch !== mine.ghost) say(n + ' watches or drives', s.watch, mine);
    if (!s.watch) { if (new Set([mine.robot, mine.driven, s.robot, s.driven]).size > 1) say(n + ' and the robot', mine, s.robot, s.driven); if (mine.al !== s.al || mine.st !== s.st) say(n + ' and the seat', mine, s.al, s.st); if (!s.bots[0].shown) say(n + ' does not see their own robot', s.bots);
      if (!!s.rollback !== !!h.rollback) say(n + ' and rollback', s.rollback, h.rollback); if (!s.menu && Math.hypot(mine.x - s.x, mine.y - s.y) > 0.4) say(n + ' stands somewhere else', mine, s.x, s.y); }
    const others = h.bots.filter(b => b.id !== s.me && (!b.ghost || SERVER && s.rollback && b.id === 0)).length; if (s.bots.length - 1 !== others) say(n + ' draws other robots', s.bots, h.bots); }   /* in a rollback match every page also holds the server's own empty slot */
  if (h.bots.length - 1 !== inside) say('the host keeps a place for someone who left', h.bots, all.map(s => [s.role, s.me])); if (!inside && SERVER && h.match) say('a match with nobody in it', h.seats); return out; }
async function check(after) { let d = await differences(); for (let i = 0; i < 12 && d.length; i++) { await sleep(500); d = await differences(); } for (const m of d) faults.push(at() + ' after ' + after + ': ' + m); }

const t1 = Date.now(); let steps = 0;
while ((Date.now() - t1) / 1000 < SECONDS && faults.length < 4) {
  let r = rnd() * total, name = 'join'; for (const [k, [w]] of Object.entries(ACT)) if ((r -= w) < 0) { name = k; break; }
  const x = pick(ACT[name][1]); let said; try { said = await ACT[name][2](x); } catch (e) { said = e.message.split('\n')[0]; if (!/Execution context was destroyed/.test(said)) faults.push(at() + ' ' + x.name + ' ' + name + ': ' + said); }
  if (said === 'no') continue; steps++; done.push([at(), x.name, name, said].join(' ').trim()); await sleep(rnd() < 0.4 ? 120 : 700); if (rnd() < 0.45) await check(name + ' (' + x.name + ')'); }
await check('the last step'); if (srv && srv.exitCode !== null) faults.push('the room server stopped: ' + srvLog.slice(-300));
console.log((SERVER ? 'server room' : 'hosted room') + ', seed ' + seed0 + ': ' + steps + ' steps'); for (const e of [...errs, ...faults]) console.log('FAIL', e); if (errs.length || faults.length) console.log('last steps: ' + done.slice(-10).join('; '));
await browser.close(); if (srv) srv.kill('SIGTERM'); await site?.close?.(); if (errs.length || faults.length) process.exit(1); console.log('PASS: every page agrees with the host\nERRORS []'); process.exit(0);
