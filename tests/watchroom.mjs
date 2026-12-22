// Watching a room, from the menus (2026-12-22). The Watch button had been lost when the Online screen was redesigned, so nobody could watch a room;
// a spectator who clicked an open station put a robot there that nobody drove; and Cancel did not stop the search for a server room (a room opened
// seconds later). Two real pages and a real room (the connection server is on the internet).
//   node tests/watchroom.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, URL0 = 'file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', proxy = process.env.HTTPS_PROXY || process.env.https_proxy, errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
let wait = 0;
async function mk(cfg) { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'], ...(proxy ? { proxy: { server: proxy } } : {}) }), ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } });
  await ctx.route('**/*', async r => { const u = r.request().url(), json = body => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body }).catch(() => {});
    if (/\/api\/turn/.test(u)) return json('{"iceServers":[]}'); if (/\/api\/rooms/.test(u) && wait) await new Promise(k => setTimeout(k, wait)); if (/\/api\//.test(u)) return json(JSON.stringify({ robots: [], rooms: cfg.rooms || [] }));
    for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' });
    return /fonts\.(googleapis|gstatic)/.test(u) ? r.abort() : r.continue(); });
  await ctx.addInitScript(c => { localStorage.setItem('drivetrainer5829', JSON.stringify(Object.assign({ _v: 3, _set3: 1, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'drive' }, c))); }, cfg);
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(cfg.driverName + ': ' + e.message)); await page.goto(URL0, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 300000 }); await page.evaluate(() => { paused = false; }); return { b, page }; }
const [H, J] = await Promise.all([mk({ driverName: 'Host', robot: '5829', alliance: 'blue', station: 1 }), mk({ driverName: 'Wanda', robot: '9995', alliance: 'blue', station: 2, rooms: [{ code: 'KRTM', host: 'Maya', drivers: 6, max: 6 }] })]);
try {
  /* Cancel while the list of server rooms is still being read: no room opens afterwards, and the time shown is the search's own */
  wait = 2500; await H.page.evaluate(() => { nav('online'); $('netHost').click(); }); await H.page.waitForTimeout(400); const asked = await H.page.evaluate(() => ({ pend: ONL.pend, text: $('netWaitT').textContent }));
  await H.page.evaluate(() => $('netCancel').click()); await H.page.waitForTimeout(3600); const after = await H.page.evaluate(() => ({ pend: ONL.pend, role: ONL.role, scr: mScreen })); console.log('cancelled search', JSON.stringify([asked, after]));
  ok(asked.pend === 'host' && /^Looking for a server room…$/.test(asked.text), 'hosting: ' + JSON.stringify(asked)); ok(!after.pend && !after.role, 'Cancel did not stop hosting: ' + JSON.stringify(after)); wait = 0;
  await H.page.evaluate(() => { nav('online'); $('netHost').click(); }); await H.page.waitForFunction(() => ONL.role === 'host' && ONL.code.length === 4, null, { timeout: 60000 }); const code = await H.page.evaluate(() => ONL.code);
  /* the switch is on the screen, and what it changes there */
  await J.page.evaluate(() => { openMenu(); nav('online-menu'); }); await J.page.waitForSelector('[data-room-code=KRTM]', { timeout: 20000 });
  const sw = await J.page.evaluate(() => { const b = document.getElementById('netWatch'), r = b && b.getBoundingClientRect(), seen = () => { const x = document.querySelector('[data-room-code=KRTM]'); return x && [x.textContent, x.disabled]; }, off = seen(); if (b) b.click(); return { shown: !!(b && b.offsetParent && r.width > 60), off, on: seen(), pressed: b && b.getAttribute('aria-pressed'), lan: document.getElementById('lanWatch')?.getAttribute('aria-pressed') }; });
  console.log('switch', JSON.stringify(sw)); ok(sw.shown && sw.pressed === 'true' && sw.lan === 'true' && String(sw.off) === 'Full,true' && String(sw.on) === 'Watch,false', 'Just watch on the Online screen: ' + JSON.stringify(sw));
  await J.page.locator('#netCodeIn').focus(); await J.page.keyboard.type(code, { delay: 30 }); await J.page.waitForFunction(() => ONL.role === 'client' && SPLIT, null, { timeout: 90000 }); await J.page.waitForTimeout(900);
  const host = () => H.page.evaluate(() => ({ drivers: netRosterNow().map(r => [r.name, r.al, r.st, r.robot].join(' ')), look: netLookers(), text: (netUi(), [...document.querySelectorAll('.lby-wait')].map(e => e.textContent).join('|')) }));
  const h1 = await host(), w1 = await J.page.evaluate(() => { toRoom(); return { watch: ONL.watch, open: [...document.querySelectorAll('.lby-slot.open small')].map(e => e.textContent), hint: $('netLobbyHint').textContent, drive: $('netDrive').textContent, sides: $('netSwitch').disabled, look: netLookers() }; });
  console.log('watching', JSON.stringify([h1, w1])); ok(h1.drivers.length === 1 && String(h1.look) === 'Wanda' && /Watching: Wanda/.test(h1.text), 'the host does not see who watches: ' + JSON.stringify(h1));
  ok(w1.watch && w1.open.length === 5 && w1.open.every(t => t === 'Drive here') && /watching/.test(w1.hint) && w1.drive === 'Watch the field' && w1.sides && String(w1.look) === 'Wanda', 'the room screen of a spectator: ' + JSON.stringify(w1));
  /* what an older page sends when a spectator clicks a station: nothing changes on the field */
  await J.page.evaluate(() => { netSend({ t: 'pref', seat: ['red', 1], robot: '9995', start: { x: 2, y: 2, th: 0 } }); }); await H.page.waitForTimeout(1200); const h2 = await host(); ok(h2.drivers.length === 1 && String(h2.look) === 'Wanda', 'a robot nobody drives: ' + JSON.stringify(h2));
  /* an open station makes the spectator a driver there, with their own robot */
  await J.page.evaluate(() => document.querySelector('.lby-slot.open[data-al=red][data-st="2"]').click()); await J.page.waitForFunction(() => ONL.role === 'client' && !ONL.watch && SPLIT && ONL.roster.some(r => r.id === ONL.me), null, { timeout: 90000 }); await J.page.waitForTimeout(700);
  const h3 = await host(), w2 = await J.page.evaluate(() => ({ watch: ONL.watch, want: !!ONL.wantWatch, pressed: document.getElementById('netWatch').getAttribute('aria-pressed'), al: S.alliance, st: S.station, robot: S.robot, shown: playerMesh.visible, onField: player.x > 0, cls: document.body.classList.contains('net-watch') }));
  console.log('driving', JSON.stringify([h3, w2])); ok(h3.drivers.length === 2 && h3.drivers.includes('Wanda red 2 9995') && !h3.look.length && !h3.text, 'the host did not seat the spectator: ' + JSON.stringify(h3));
  ok(!w2.watch && !w2.want && w2.pressed === 'false' && w2.al === 'red' && w2.st === 2 && w2.robot === '9995' && w2.shown && w2.onField && !w2.cls, 'the spectator does not drive: ' + JSON.stringify(w2));
  /* who counts toward a full room: drivers and people waiting for a seat, never people watching */
  const full = await H.page.evaluate(() => { const c0 = SPLIT.c, k0 = ONL.conns, D = { ghost: false }, W = { ghost: true, watch: true }, L = { ghost: true, watch: true, late: true }, f = (...l) => { SPLIT.c = l; ONL.conns = new Map(l.map((c, i) => [i, c])); return [netFull({}), netFull({ watch: 1 })].map(x => +!!x).join(''); };
    try { return { three: f(D, D, D, W, W, W), six: f(D, D, D, D, D, D), late: f(D, D, D, D, D, L), watch: f(D, W, W, W, W, W, W) }; } finally { SPLIT.c = c0; ONL.conns = k0; } }); console.log('full', JSON.stringify(full));
  ok(JSON.stringify(full) === '{"three":"00","six":"10","late":"10","watch":"01"}', 'who fills a room: ' + JSON.stringify(full));
} finally { await H.b.close(); await J.b.close(); }
for (const e of [...errs, ...ck]) console.log('FAIL', e); if (errs.length || ck.length) process.exit(1); console.log('PASS: watching a room from the menus, and Cancel\nERRORS []');
