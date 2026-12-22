// Random use of the whole interface on one page (2026-12-22): any visible button, slider, list, text field or key, in any order, with menus, drills, matches,
// splitscreen and replays running into each other. All the time the page must be free of errors, impossible numbers and texts such as "undefined",
// and what it shows must be what it does: the settings and the game, the pressed buttons and the mode, camera and station, the open panels and their
// flags, the saved settings and the ones in use, the Settings panel and the setup screen. A state that is only passing (gone after 0.6 s) is let go.
// In its first week it found: another field driving the old field's robot, splitscreen on the practice field stopping half way, a side changed in
// Settings that the setup screen did not show, and Reset to defaults that never reached the game.
//   node tests/uifuzz.mjs <dist> [seed] [seconds] [robot] [field: rebuilt, cu23, practice] [WIDTHxHEIGHT]
// The seed fixes the choices, not their timing. Every fault is printed with the actions before it.
import { chromium } from 'playwright';
import path from 'node:path';
const [dist = 'dist', seed0 = '1', secs = '60', robot = '5829', field = 'rebuilt', size = '1366x768'] = process.argv.slice(2), VENDOR = new URL('./vendor/', import.meta.url).pathname, URL0 = 'file://' + path.resolve(dist) + '/index.html', [width, height] = size.split('x').map(Number);
const random = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rnd = random(+seed0 | 0), pick = a => a[Math.floor(rnd() * a.length)];
const errs = [], faults = new Map(), done = [], places = new Map(), used = new Set(); let steps = 0, loads = 0;
const fault = m => { if (!faults.has(m)) faults.set(m, done.slice(-8).join(' > ')); };

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await browser.newContext({ viewport: { width, height } }), page = await ctx.newPage();
page.on('pageerror', e => { errs.push(e.message); fault('error: ' + e.message + ' ' + (String(e.stack).split('\n')[1] || '').trim().slice(0, 140)); });
page.on('dialog', d => d.dismiss().catch(() => {})); page.on('popup', p => p.close().catch(() => {})); page.on('framenavigated', () => loads++);
await page.route('**/*', r => { const u = r.request().url(), json = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(o) });
  if (/\/api\/rooms/.test(u)) return json({ rooms: [{ code: 'BCDF', host: 'Koal', drivers: 2, max: 6, robot: '5829', match: false, privacy: 'public', age: 3 }] }); if (/\/api\//.test(u)) return json({ entries: [], robots: [], user: null, providers: [], iceServers: [] });
  for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await page.addInitScript(s => { if (!localStorage.getItem('drivetrainer5829')) localStorage.setItem('drivetrainer5829', JSON.stringify(s)); window.__noDraw = true; /* the 3D view is not looked at here: many times more steps */ window.open = () => null; HTMLAnchorElement.prototype.click = function () {}; addEventListener('pointerdown', () => { window.__touched = true; }, true); },
  { _set3: 1, _v: 3, robot, field, alliance: 'blue', autoMode: 'drive', quality: 'low', gfx: 'low', askedName: true });
const ready = () => page.waitForFunction(() => typeof LD !== 'undefined' && LD.done && typeof player !== 'undefined' && (window.__robotLoaded === true || window.__cadLoaded === true) && (S.field === 'practice' || FMAP.ready), null, { timeout: 200000 });
await page.goto(URL0, { waitUntil: 'commit', timeout: 120000 }); await ready();

/* ---- one random action on whatever can be reached now ---- */
const act = r => page.evaluate(([r, random]) => { const rnd = (0, eval)(random)(r), shown = [...document.querySelectorAll('button,input,select,textarea,[role=button],summary,.mitem,label.sw,a[href]')].filter(e => e.type !== 'file' && e.getClientRects().length);
  const reach = e => { if (e.disabled || e.hidden) return false; const at = () => { const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return q.width < 6 || q.height < 6 ? null : x < 0 || y < 0 || x >= innerWidth || y >= innerHeight ? 'out' : document.elementFromPoint(x, y); }; let t = at(); if (t === 'out') { e.scrollIntoView({ block: 'nearest' }); t = at(); } return !!t && t !== 'out' && (t === e || e.contains(t) || t.contains(e)); };
  let e = null; for (let i = 0; i < 40 && !e; i++) { const c = shown[Math.floor(rnd() * shown.length)]; if (c && reach(c)) e = c; } if (!e) return ''; const send = () => { for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); };
  const name = ((e.id ? '#' + e.id + ' ' : '') + (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30).replace(/\s+/g, ' ') + ' <' + e.tagName.toLowerCase() + '>').trim();
  if (e.tagName === 'A' && !/^#|^javascript/.test(e.getAttribute('href') || '')) return 'left alone: ' + name;
  if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(rnd() * e.options.length); send(); }
  else if (e.type === 'range') { const lo = +e.min || 0, hi = +e.max || 100; e.value = lo + (hi - lo) * [0, 1, rnd(), rnd()][Math.floor(rnd() * 4)]; send(); }
  else if (e.tagName === 'TEXTAREA' || e.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(e.type)) { e.focus(); e.value = ['', 'BCDF', '5829', '-1', '99999999', '<b>x</b>', 'ünï 🤖', '0.5'][Math.floor(rnd() * 8)]; send(); }
  else e.click(); return name; }, [r, '(' + random + ')']);
const KEYS = ['Escape', 'Enter', 'Tab', 'h', 'r', 'c', 'n', 'm', 'p', 'v', 'g', 'b', 'f', '1', '2', '3', 'Space', 'Shift', 'w', 'a', 's', 'd', 'q', 'e', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F2', 'Backspace'];

/* ---- what must hold at any time ---- */
const broken = () => page.evaluate(() => { const out = [], P = player, num = (n, x) => { if (!Number.isFinite(x)) out.push(n + ' is ' + x); }; for (const k of ['x', 'y', 'th', 'vx', 'vy', 'w']) num('player.' + k, P[k]); num('mass', S.mass); num('battery', battery.V); num('camera', camera.position.x + camera.position.y + camera.position.z);
  if (P.x < -1 || P.x > L + 1 || P.y < -1 || P.y > W + 1) out.push('the robot is outside the field'); if (balls.some(o => !Number.isFinite(o.x + o.y + (o.z || 0)))) out.push('fuel at an impossible place');
  const t = document.body.innerText, m = /\b(NaN|undefined|\[object Object\]|Infinity)\b/.exec(t); if (m) out.push('the page says "' + t.slice(Math.max(0, m.index - 40), m.index + 20).replace(/\s+/g, ' ') + '"'); return out; });
const mismatches = () => page.evaluate(() => { const out = [], $ = id => document.getElementById(id), say = (c, m) => { if (!c) out.push(m); }, on = e => (typeof e === 'string' ? $(e) : e)?.getAttribute('aria-pressed') === 'true', B = document.body.classList, room = !!(SPLIT && SPLIT.online);
  /* settings and the game */
  say(piecesOn === (S.pieces !== false), 'pieces: setting ' + S.pieces + ', game ' + piecesOn); say(defOn === !!S.defender, 'defender: setting ' + S.defender + ', game ' + defOn); say(soundOn === !!S.sound || !window.__touched, 'sound: setting ' + S.sound + ', game ' + soundOn);   /* a page may only sound after a real click */
  say(B.contains('no-tools') === (S.hud !== 'full'), 'panels: setting ' + S.hud); say(RP.key === S.robot || !!swapWait || !ROBOTS[S.robot], 'robot: setting ' + S.robot + ', game ' + RP.key);
  /* pressed buttons */
  for (const c of CAM_ORDER) say(on('c-' + c) === (c === camMode), 'camera button ' + c + ' in ' + camMode); for (const n of [1, 2, 3]) say(on('s-' + n) === (S.station === n), 'station button ' + n + ' with station ' + S.station);
  for (const m of ['free', 'targets', 'gates', 'aim', 'snaps', 'cycles', 'calls']) say(on('m-' + m) === (m === mode), 'mode button ' + m + ' in ' + mode); say(REP.on || room || on('b-match') === !!match.on, 'match button ' + on('b-match') + ', match ' + match.on);
  /* panels and their flags */
  say(menuOpen === !$('menu').hidden, 'menu flag'); say(helpOpen === !$('help').hidden, 'help flag'); say(planOpen === !$('plan').hidden, 'plan flag'); say(pmOpen === !$('pauseMenu').hidden, 'pause menu flag'); say(!(menuOpen && pmOpen), 'menu and pause menu both open');
  say(!$('pausedTag').hidden === (paused && !pmOpen), 'paused sign ' + !$('pausedTag').hidden + ', paused ' + paused + ', pause menu ' + pmOpen); say(!B.contains('results-on') || match.over, 'results without a finished match'); say(!!REP.on === B.contains('replay'), 'replay flag'); say(!!SPLIT === B.contains('split') || REP.on || room, 'splitscreen flag');
  /* modes */
  if (SPLIT && !REP.on && !room) say(SPLIT.c.length === 2 && CUR === SPLIT.c[0], 'splitscreen without two players'); say(mode !== 'snaps' || snapState, 'heading snaps without a state'); say(mode !== 'cycles' || cycleState, 'cycles without a state'); say(!planTask || planTask.mode === mode, 'plan task ' + planTask?.mode + ' in ' + mode);
  /* what is saved, what Settings shows, what the setup screen shows */
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('drivetrainer5829') || '{}'); } catch (e) {} for (const k of ['robot', 'alliance', 'station', 'hud', 'volume', 'speedLimit', 'autoMode', 'fuelCount', 'mass']) say(saved[k] === undefined || JSON.stringify(saved[k]) === JSON.stringify(S[k]), 'saved ' + k + ' ' + saved[k] + ', in use ' + S[k]);
  if ($('drawer').classList.contains('open')) for (const f of SCHEMA) { const e = f.k && $('f-' + f.k), v = S[f.k]; if (!e) continue; if (f.t === 'range') say(Math.abs(+e.value - v) <= (f.step || 1) + 1e-9, 'Settings shows ' + f.k + ' ' + e.value + ', it is ' + v); else if (f.t === 'check') say(on(e.querySelector('[data-v="1"]')) === !!v, 'Settings shows ' + f.k + ' wrong, it is ' + v);
    else if (f.t === 'select') { const o = f.o.find(x => String(x[0]) === String(v)); say(o && e.querySelector('span').textContent === String(o[1]), 'Settings shows ' + f.k + ' "' + e.querySelector('span').textContent + '", it is ' + v); } }
  if (menuOpen && mScreen === 'single') { const al = S.alliance === 'red' ? 'red' : 'blue'; for (const b of document.querySelectorAll('#spAll [data-al]')) say(on(b) === (b.dataset.al === al), 'the setup screen shows side ' + b.dataset.al); for (const b of document.querySelectorAll('#spSt [data-st]')) say(on(b) === (+b.dataset.st === S.station), 'the setup screen shows station ' + b.dataset.st + ', it is ' + S.station);
    for (const b of document.querySelectorAll('#spView [data-cam]')) say(on(b) === (b.dataset.cam === camMode), 'the setup screen shows view ' + b.dataset.cam + ', it is ' + camMode); say($('spNum').textContent === RINFO[rkey()].num, 'the setup screen shows robot ' + $('spNum').textContent + ', it is ' + rkey()); }
  return { out, t: simTime, runs: !paused && !menuOpen && !helpOpen && !planOpen && !REP.on && !B.contains('results-on') && !(CDOWN.t > 0), where: (menuOpen ? 'menu ' + mScreen : (paused ? 'paused ' : 'play ') + mode + (match.on ? ' match' : '') + (SPLIT ? ' split' : '') + (REP.on ? ' replay' : '')) }; });
let last = null;
async function check() { for (const m of await broken()) fault(m); const a = await mismatches(); places.set(a.where, (places.get(a.where) || 0) + 1);
  if (a.out.length || last && a.runs && last.runs && a.t === last.t) { await page.waitForTimeout(600); const b = await mismatches(); for (const m of a.out) if (b.out.includes(m)) fault(m); if (a.runs && b.runs && a.t === b.t) fault('the game stands still'); } last = a; }

const t0 = Date.now(); while (Date.now() - t0 < +secs * 1000 && faults.size < 6) { steps++;
  try { if (rnd() < 0.2) { const k = pick(KEYS); done.push('key ' + k); await page.keyboard.down(k); await page.waitForTimeout(20 + rnd() * 120); await page.keyboard.up(k); } else { const what = await act(Math.floor(rnd() * 2 ** 31)); if (what) { done.push(what); used.add(what.replace(/\d+/g, '#')); } }
    if (steps % 4 === 0) { await page.waitForTimeout(60); await check(); } }
  catch (e) { const m = e.message.split('\n')[0]; if (!/Execution context|navigation|Target|not defined/.test(m)) { fault('script: ' + m); continue; } done.push('(page loaded again)'); if (!/index\.html/.test(page.url())) { fault('the page left for ' + page.url().slice(0, 100)); await page.goto(URL0).catch(() => {}); } await ready().catch(() => fault('the page did not come back')); last = null; } }
console.log('seed ' + seed0 + ', ' + robot + ' on ' + field + ' at ' + size + ': ' + steps + ' steps, ' + used.size + ' different controls, ' + places.size + ' different places, ' + loads + ' page loads');
for (const [m, before] of faults) console.log('FAIL ' + m + '\n     after: ' + before); await browser.close(); if (faults.size) process.exit(1); console.log('PASS: nothing out of step\nERRORS []');
