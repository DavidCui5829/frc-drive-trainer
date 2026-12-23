// A driver whose link drops in the middle of a match gets the robot back (2026-12-22). It was taken off the field at once: the driver, back two seconds later, watched until the end of
// the match, and in a private room stood outside. Now the robot stays, stopped, and waits 30 s for its driver, as a real one that lost its radio; everyone else plays on.
//   node tests/netreturn.mjs [dist]
// One browser, three pages, the site's own host and join code over a stand-in for the connection service (tests/support/fakepeer.mjs); netrejoin.mjs does the same through a room server.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { serve } from './pagelink.mjs';
import { fakePeer } from './support/fakepeer.mjs';
const DIST = path.resolve(process.argv[2] || 'dist'), VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [];let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const site = await serve(DIST), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 420, height: 260 } });
await ctx.route('**/*', r => { const u = r.request().url(); if (/\/api\/turn/.test(u)) return r.fulfill({ contentType: 'application/json', body: '{"iceServers":[]}' }); if (/\/api\//.test(u)) return r.fulfill({ contentType: 'application/json', body: '{"rooms":[],"robots":[]}' });
  for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
  return u.startsWith(site.origin) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
async function open(name, robot, alliance, station) { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); await p.addInitScript(fakePeer, { name });
  await p.addInitScript(s => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify(s)); }, { _v: 3, _mv: 2, _rb1: 1, _set2: 1, netRoomRollback: true, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'off', driverName: name, robot, alliance, station });
  await p.goto(site.origin + '/index.html', { waitUntil: 'commit' }); return p; }
const [H, A, B] = await Promise.all([open('Host', 'mk5n', 'blue', 2), open('Ann', '5829', 'red', 2), open('Bob', 'mk5n', 'blue', 1)]), all = [H, A, B];
await Promise.all(all.map(p => p.waitForFunction(() => (window.__robotLoaded || window.__cadLoaded) && FMAP.ready && LD.done, null, { timeout: 180000 })));
const until = (p, f, a, s = 40) => p.waitForFunction(f, a, { timeout: s * 1000, polling: 50 }).then(() => true, () => false), wait = s => new Promise(r => setTimeout(r, s * 1000));
// drives small circles (half a metre: clear of the field's posts) with the intake on, so the robot never stands still by itself
const drive = p => p.evaluate(() => { paused = false; window.__ap = () => { const t = performance.now() / 250; RS.want = true; return { lx: .25 * Math.sin(t), ly: .25 * Math.cos(t), rx: .3 }; }; if (menuOpen) closeMenu(); });
// the longest time the match clock stood still on this page
const watchClock = p => p.evaluate(() => { const g = window.__still = { t: match.t, at: performance.now(), max: 0 }, f = () => { if (window.__still !== g) return; const n = performance.now(); if (match.t !== g.t) { g.max = Math.max(g.max, n - g.at); g.t = match.t; g.at = n; } requestAnimationFrame(f); }; f(); }), still = p => p.evaluate(() => { const g = __still; window.__still = null; return g.max / 1000; });
const seat = id => H.evaluate(id => { const c = SPLIT.c.find(c => c.netId === id); if (!c) return null; const P = c === CUR ? player : c.player; return { robot: c.S.robot, st: c.S.alliance + c.S.station, away: !!c.away, watch: !!c.watch, x: P.x, y: P.y, v: Math.hypot(P.vx, P.vy), fuel: (c === CUR ? RS : c.RS).held }; }, id);
const own = p => p.evaluate(() => ({ role: ONL.role, me: ONL.me, watch: !!ONL.watch, st: S.alliance + S.station, robot: S.robot, x: player.x, y: player.y, fuel: RS.held, rb: NETROOM?.phase || '', wrong: NETROOM?.mismatches || 0, menu: menuOpen, on: match.on, t: match.t, robots: SPLIT ? SPLIT.c.filter(c => !c.ghost).length : 0 }));
const clock = () => H.evaluate(() => ({ t: match.t, on: match.on, over: match.over, rb: NETROOM?.phase || '', roster: netRosterNow().map(r => r.name + (r.away ? ' away' : '')), text: document.getElementById('netRoster')?.innerText || document.getElementById('netList')?.innerText || '' }));
const travel = async (id, s) => { let d = 0, a = await seat(id); for (let k = 0; k < s * 10; k++) { await wait(.1); const n = await seat(id); d += Math.hypot(n.x - a.x, n.y - a.y); a = n; } return d; };

async function room(what, rollback, visibility) { console.log('— ' + what);
  await H.evaluate(([rb, v]) => { S.netRoomRollback = rb; RoomAccess.setVisibility(v); netHost(); }, [rollback, visibility]); await until(H, () => ONL.role === 'host' && ONL.code.length === 4); const code = await H.evaluate(() => ONL.code);
  for (const p of [A, B]) { await p.evaluate(c => netJoin(c), code); if (visibility === 'private') { await until(H, () => RoomAccess.pendingCount === 1); await H.evaluate(() => { RoomAccess.openRequests(); document.querySelector('[data-request-action="Approve"]').click(); }); } ok(await until(p, () => ONL.role === 'client'), 'joined'); }
  await until(H, () => SPLIT.c.length === 3);
  // the match starts in TELEOP: a drive of 2 s must not fall into the pause after AUTO, when no robot moves
  await H.evaluate(rb => { const tele = () => { match.phase = 'teleop'; match.t = 130; match.ph = 1; }; if (rb) { const P = window.netRoomPrepare; window.netRoomPrepare = async R => { window.netRoomPrepare = P; await P(R); tele(); }; } nav('online'); netStartRoomMatch(); if (!rb) tele(); }, rollback);
  for (const p of all) { ok(await until(p, rb => match.on && (rb ? NETROOM?.phase === 'running' && NETROOM.session.head > 40 : SPLIT.c.length === 3), rollback), 'in the match'); await drive(p); }
  await wait(3); return code; }
/* the link of Ann's page dies without a goodbye, and the page gets back in `out` seconds later */
async function drop(what, out, rollback) { const was = await own(A), before = await clock(); await watchClock(B); await A.evaluate(() => { __net.cut(); __net.offline = true; });
  ok(await until(H, id => SPLIT.c.find(c => c.netId === id)?.away, was.me, 5), what + ': the robot stays on the field and waits for its driver'); await wait(1.2); const a = await seat(was.me), bobs = await travel(await B.evaluate(() => ONL.me), out - 1.2), c = await seat(was.me), mid = await clock();
  ok(a && c && c.v < .05 && Math.hypot(a.x - c.x, a.y - c.y) < .05, what + ': it stands still meanwhile (' + (c && c.v.toFixed(2)) + ' m/s)'); ok(bobs > .3, what + ': the other driver plays on (' + bobs.toFixed(1) + ' m)');
  ok(mid.on && before.t - mid.t > out * .5, what + ': the match clock runs on (' + (before.t - mid.t).toFixed(1) + ' s)'); ok(mid.roster.includes('Ann away'), what + ': the list of drivers says so (' + mid.roster + ')');
  const t0 = Date.now(); await A.evaluate(() => { __net.offline = false; }); const back = await until(A, rb => ONL.role === 'client' && !ONL.watch && match.on && (!rb || NETROOM?.phase === 'running' && NETROOM.session.head > 5), rollback, 30), n = await own(A), h = await seat(was.me);
  ok(back && n.me === was.me && n.st === was.st && n.robot === was.robot && !n.watch, what + ': back in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s with the same robot and station (' + JSON.stringify([n.role, n.me, n.st, n.robot, n.watch, n.rb]) + ')');
  if (!h) { ok(false, what + ': no robot on the host'); return; } ok(!h.away && Math.hypot(h.x - n.x, h.y - n.y) < .6 && !n.menu, what + ': the page shows the match, the robot where the host has it (' + Math.hypot(h.x - n.x, h.y - n.y).toFixed(2) + ' m apart)');
  ok(Math.abs(h.fuel - c.fuel) < 4, what + ': the fuel is still in the robot (' + c.fuel + ' then ' + h.fuel + ')'); const m = await travel(was.me, 2); ok(m > .3, what + ': the driver drives it again (' + m.toFixed(1) + ' m)'); const p = await still(B); ok(p < 6, what + ': the match stood still for the others for ' + p.toFixed(2) + ' s at most');
  if (rollback) { const s = await Promise.all(all.map(own)); ok(s.every(x => x.rb === 'running' && x.robots === 3 && !x.wrong), what + ': rollback runs on every page, without a difference (' + s.map(x => x.rb + ' ' + x.wrong) + ')'); } }
/* the network is gone for good and a new one takes its place (Wi-Fi changed): the browser goes on calling the old link open. The page finds out by itself */
async function dead(what, rollback) { const was = await own(A); await A.evaluate(() => { const t = window.__toast = window.__toast || toast; window.toast = (...a) => { __said.push(a[0]); return t(...a); }; window.__said = []; __net.offline = true; }); const t0 = Date.now(), s = () => ((Date.now() - t0) / 1000).toFixed(1);
  await until(A, () => __said.some(x => /^No answer from the host/.test(x)), null, 6); ok(+s() > 2 && +s() < 5, what + ': a dead link the browser calls open: the page says so after ' + s() + ' s'); ok(await until(A, () => ONL.pend === 'join' && menuOpen, null, 9), what + ': and tries to get back in after ' + s() + ' s (' + await A.evaluate(() => ONL.stageMsg) + ')');
  ok((await clock()).roster.includes('Ann away') && (await seat(was.me)).v < .05, what + ': the host lists the driver as gone, and the robot waits'); await A.evaluate(() => { __net.offline = false; });
  const back = await until(A, rb => ONL.role === 'client' && !ONL.watch && match.on && (!rb || NETROOM?.phase === 'running' && NETROOM.session.head > 5), rollback, 20), n = await own(A); ok(back && n.me === was.me && !n.menu && (await H.evaluate(() => SPLIT.c.length)) === 3 && await travel(was.me, 2) > .3, what + ': back over the new network ' + s() + ' s after the old one went: the same robot, and it drives');
  ok(!(await clock()).roster.includes('Ann away'), what + ': and the list of drivers is right again'); }
await room('a rollback room', true, 'public');
await drop('out for 3 s', 3, true);
// the page is back before the host noticed that the old link is dead
{ const was = await own(A); await A.evaluate(() => { __net.offline = true; __net.cut(); __net.offline = false; }); ok(await until(A, () => ONL.role === 'client' && !ONL.watch && NETROOM?.phase === 'running' && NETROOM.session.head > 5, null, 30) && (await own(A)).me === was.me && (await H.evaluate(() => SPLIT.c.length)) === 3, 'back before the host noticed: the same seat, no copy of the driver'); }
// the network stops for 2 s and comes back: the same link goes on, nobody is sent anywhere
{ const was = await own(A), ep = await H.evaluate(() => NETROOM.epoch); await A.evaluate(() => { __net.offline = true; }); await wait(2); await A.evaluate(() => { __net.offline = false; }); await wait(2.5); const m = await travel(was.me, 2), n = await own(A);
  ok(m > .3 && n.rb === 'running' && !n.menu && n.role === 'client' && await H.evaluate(() => NETROOM?.epoch) === ep, '2 s without a network: the same link and room go on, the driver drives (' + m.toFixed(1) + ' m)'); }
// the host's page is busy for 10 s, the link itself is alive: nobody is thrown out, and the match goes on afterwards
{ const was = await own(A); await A.evaluate(() => { window.__said = []; const t = window.__toast = window.__toast || toast; window.toast = (...a) => { __said.push(a[0]); return t(...a); }; }); await H.evaluate(() => { const e = performance.now() + 10000; while (performance.now() < e); }); await wait(.5); const n = await own(A), said = await A.evaluate(() => __said);
  ok(n.role === 'client' && !n.menu && n.me === was.me && said.some(x => /^Still no answer/.test(x)) && said.some(x => /is back/.test(x)), "the host's page stands still for 10 s on a live link: the driver is told and stays (" + said.length + ' messages)'); await until(A, () => match.on && !NETROOM?.recoveryPending, null, 8); ok(await travel(was.me, 2) > .3, 'and drives on afterwards'); }
await dead('rollback', true);
// the page itself goes away: a reload by accident. The tab goes back into the room by itself
{ const was = await own(A), t0 = Date.now(); await A.reload({ waitUntil: 'commit' }); ok(await until(H, id => SPLIT.c.find(c => c.netId === id)?.away, was.me, 3), 'a reload in the middle of the match: the robot waits');
  const back = await until(A, () => typeof ONL !== 'undefined' && ONL.role === 'client' && !ONL.watch && typeof NETROOM !== 'undefined' && NETROOM?.phase === 'running' && NETROOM.session.head > 5, null, 30); ok(back, 'and the page is back in the match by itself after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, loading included');
  if (back) { await drive(A); const n = await own(A); ok(n.me === was.me && n.st === was.st && await travel(was.me, 2) > .3, 'with the same robot, and it drives'); } }
// the browser asks the host before a closed tab ends the room for everybody in it, and only then
const asks = () => H.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true }))); ok(await asks(), 'the host is asked before the page goes away with drivers in the room');
// leaving on purpose frees the seat at once, and coming back during the match is a late join
await B.evaluate(() => netLeave()); ok(await until(H, () => SPLIT.c.length === 2, null, 3) && !(await clock()).roster.some(r => /Bob|away/.test(r)), 'leaving on purpose takes the robot off at once'); ok(await B.evaluate(() => sessionStorage.getItem('drivetrainer5829seat')) === null, 'and a reload then stays on the home screen');
const code = await H.evaluate(() => ONL.code); await B.evaluate(c => netJoin(c), code); ok(await until(B, () => ONL.role === 'client' && ONL.watch && ONL.late), 'joining again during the match: watches until the next one');
// a driver who never comes back
{ const me = await A.evaluate(() => ONL.me); await H.evaluate(() => { ONL.awayMs = 1500; }); await A.evaluate(() => { __net.cut(); __net.offline = true; }); ok(await until(H, id => SPLIT.c.find(c => c.netId === id)?.away, me, 5) && await until(H, id => !SPLIT.c.some(c => c.netId === id), me, 8), 'a driver who does not come back: the robot leaves the field after the wait'); await A.evaluate(() => { netLeave(true); __net.offline = false; }); }
await B.evaluate(() => netLeave()); await until(H, () => !ONL.conns.size, null, 5); ok(!await asks(), 'an empty room closes without a question'); await H.evaluate(() => { ONL.awayMs = 0; netLeave(); }); await wait(1);
// Ann comes with a robot of her own from the importer: its model travels to the others over the links, never over her own dead one
{ const glb = fs.readFileSync(new URL('./fixtures/optimizeglb/twin.glb', import.meta.url)).toString('base64'); const key = await A.evaluate(async b => { nav('robots'); $('rImport').click(); await __ri.readFiles([new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'twin.glb')]); __ri.go(3); Object.assign(RI_EDITOR.vals, { team: '7777', name: 'Own robot' }); if (!await __ri.saveDraft()) throw new Error($('riStatus').textContent); const k = RI_EDITOR.draft.key; await new Promise(ok => swapRobot(k, ok)); return S.robot === k ? k : ''; }, glb); ok(key, 'an imported robot (' + key + ')'); }
await room('a private room on host snapshots', false, 'private'); { const r = (await seat(await A.evaluate(() => ONL.me))).robot; ok(await B.evaluate(r => SPLIT.c.some(c => c.S.robot === r && c.mesh && c.ROBOT3D), r), 'the others see the imported robot (' + r.slice(0, 10) + '…)'); }
await dead('private room', false);   /* first: once Ann has come back, her link counts as having her own robot's model */
await drop('private room', 3, false); ok(await H.evaluate(() => RoomAccess.pendingCount) === 0, 'private room: let in without asking the host again');
console.log('ERRORS', JSON.stringify(errs)); await b.close(); site.close(); console.log(bad || errs.length ? 'FAIL ' + bad + ' checks' : 'PASS a dropped driver gets the robot back ERRORS []'); process.exit(bad || errs.length ? 1 : 0);
