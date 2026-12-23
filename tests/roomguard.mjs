// What belongs to an online room stays the room's (2026-12-22). In a room, the station keys put two drivers in one seat; the Singleplayer screen and
// Settings changed the side on one page only (its sticks then drove the other way round for the host); a joiner's fuel slider ended rollback for
// the whole room; and starting another mode left the room half alive for everybody else. A join still being made took a singleplayer game over.
//   node tests/roomguard.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, URL0 = 'file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', proxy = process.env.HTTPS_PROXY || process.env.https_proxy, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
async function mk(cfg) { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'], ...(proxy ? { proxy: { server: proxy } } : {}) }), ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 900, height: 600 } });
  await ctx.route('**/*', r => { const u = r.request().url(), json = body => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body });
    if (/\/api\/turn/.test(u)) return json('{"iceServers":[]}'); if (/\/api\//.test(u)) return json('{"rooms":[],"robots":[]}');
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' });
    return /fonts\.(googleapis|gstatic)/.test(u) ? r.abort() : r.continue(); });
  await ctx.addInitScript(c => { localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ _v: 3, _set3: 1, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'drive' }, c))); }, cfg);
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(cfg.driverName + ': ' + e.message)); await page.goto(URL0, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 300000 }); await page.evaluate(() => { paused = false; }); return { b, page }; }
const H = await mk({ driverName: 'Host', robot: '5829', alliance: 'blue', station: 1 }), J = await mk({ driverName: 'J1', robot: '9995', alliance: 'blue', station: 2 });
await H.page.evaluate(() => { nav('online'); $('netHost').click(); }); await H.page.waitForFunction(() => ONL.role === 'host' && ONL.code.length === 4, null, { timeout: 60000 }); const code = await H.page.evaluate(() => ONL.code);
const join = () => J.page.evaluate(c => { openMenu(); nav('online'); $('netCodeIn').value = c; $('netJoin').click(); }, code);
/* a join given up for a singleplayer game does not come back later */
await join(); await J.page.evaluate(() => startFromMenu('free')); await J.page.waitForTimeout(8000); const solo = await J.page.evaluate(() => ({ role: ONL.role, pend: ONL.pend, room: netRoomOn(), menu: menuOpen })); console.log('join given up', JSON.stringify(solo));
ok(!solo.role && !solo.pend && !solo.room && !solo.menu, 'a join given up took the singleplayer game over: ' + JSON.stringify(solo)); await H.page.waitForTimeout(500);
await join(); await J.page.waitForFunction(() => ONL.role === 'client' && SPLIT, null, { timeout: 120000 }); await H.page.waitForFunction(() => SPLIT && SPLIT.c.length === 2, null, { timeout: 60000 }); await J.page.waitForTimeout(800);
const see = async () => { const f = () => ({ room: netRoomOn(), al: S.alliance, st: S.station, seats: netRosterNow().map(r => r.name + ' ' + r.al + ' ' + r.st).sort().join(), match: match.on, scr: mScreen, field: S.field, fuel: S.fuelCount, rollback: !!NETROOM && NETROOM.phase === 'running' }); return [await H.page.evaluate(f), await J.page.evaluate(f)]; };
const poke = () => { const F = k => SCHEMA.find(f => f.k === k), said = [], t0 = toast; window.toast = (m, w, ms) => { said.push(m); return t0(m, w, ms); };
  setStation(3); setVal(F('alliance'), 'red'); setVal(F('autoMode'), 'pp'); openMenu(); for (const s of ['single', 'multi', 'drills', 'autos', 'plan']) nav(s); document.querySelector('#spAll [data-al="red"]').click();
  startFromMenu('match'); startSplit('free'); setMode('gates'); $('b-def').click(); if (ONL.role === 'client') setVal(F('fuelCount'), 96); window.toast = t0; nav('online'); return { said, mode, def: defOn }; };
const before = await see(); for (const [who, p] of [['host', H.page], ['joiner', J.page]]) { const r = await p.evaluate(poke); await p.waitForTimeout(900); const now = await see(); console.log(who, 'between matches', JSON.stringify([r.said.length, now[0].seats, now[1].seats]));
  ok(JSON.stringify(now) === JSON.stringify(before.map((x, i) => ({ ...x, scr: now[i].scr }))), who + ' changed the room: ' + JSON.stringify(before) + ' to ' + JSON.stringify(now)); ok(r.said.length >= 12 && r.mode === 'free' && !r.def, who + ' is not told why: ' + JSON.stringify(r)); }
/* the same in a running rollback match */
await H.page.evaluate(() => { netStartRoomMatch(); }); await J.page.waitForFunction(() => NETROOM?.phase === 'running' && match.on, null, { timeout: 120000 }); await J.page.waitForTimeout(1500); const live = await see();
for (const [who, p] of [['host', H.page], ['joiner', J.page]]) { await p.evaluate(poke); await p.evaluate(() => { closeMenu(); }); await p.keyboard.press('3'); await p.waitForTimeout(1500); const now = await see(); console.log(who, 'in a match', JSON.stringify(now.map(x => [x.seats, x.rollback, x.match])));
  ok(now.every((x, i) => x.room && x.match && x.rollback && x.al === live[i].al && x.st === live[i].st && x.seats === live[i].seats), who + ' disturbed the match: ' + JSON.stringify(live) + ' to ' + JSON.stringify(now)); }
/* the host leaves in the middle of the match: it ends for both (it went on alone on the host's page, with everybody's score, and was ranked) */
await H.page.evaluate(() => { GAME.score.blue = 300; netLeave(); }); await J.page.waitForFunction(() => !ONL.role, null, { timeout: 20000 }); await H.page.waitForTimeout(800); const left = []; for (const p of [H.page, J.page]) left.push(await p.evaluate(() => ({ role: ONL.role, room: netRoomOn(), match: match.on, score: GAME.score.blue, clock: $('b-match').getAttribute('aria-pressed') })));
console.log('the host left', JSON.stringify(left)); /* the match's 300 are gone; in the free practice that follows the human player may have scored one or two already */
ok(left.every(x => !x.role && !x.room && !x.match && x.score < 10 && x.clock === 'false'), 'the match went on after the room closed: ' + JSON.stringify(left));
await H.b.close(); await J.b.close(); for (const e of [...errs, ...ck]) console.log('FAIL', e); if (errs.length || ck.length) process.exit(1); console.log('PASS: a room keeps its seats, sides and match\nERRORS []');
