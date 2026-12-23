// A robot turning beside a trench is never held fast (2026-12-22). The trench's sides are a 2 cm panel with a hollow behind it below 17 cm. To a robot that low (the MK5n base, a flat
// import) they were thinner than its bumper gives: the bumper went through unfelt, until the panel stood under the frame and the rule against sinking into walls (2026-12-19) undid every
// step whole: as long as the driver kept turning, the robot could not be driven away either. In 34 of 135 tries of 8 s it stood still through a whole circle of the sticks.
// And fuel that fell onto a trench's side dropped through its top and lay in the hollow for the rest of the match: 34 of 140 falling straight down, 9 of 140 at up to 6 m/s.
//   node tests/trenchside.mjs [dist]
import { chromium } from 'playwright';
import path from 'node:path';
const URL0 = 'file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [];let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 420, height: 280 } }); p.on('pageerror', e => errs.push(e.message));
await p.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await p.addInitScript(() => localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, _mv: 2, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'off', driverName: 'x', robot: 'mk5n', alliance: 'blue', station: 1 })));
await p.goto(URL0, { waitUntil: 'commit' }); await p.waitForFunction(() => (window.__robotLoaded || window.__cadLoaded) && FMAP.ready && LD.done, null, { timeout: 180000 });
const r = await p.evaluate(() => { window.__noDraw = true; paused = true; if (menuOpen) closeMenu(); let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, out = { height: bodyHeight() }, FL_ = [16.54, 8.07];
  const put = (x, y, th) => { Object.assign(player, { x, y, th, vx: 0, vy: 0, w: 0 }); player.sdfSafe = null; }, moved = f => { const X = player.x, Y = player.y, T = player.th; f(); return [Math.hypot(player.x - X, player.y - Y), Math.abs(player.th - T)]; };
  // 1. the map a robot of 17 cm meets: the hollows in the trench sides are solid, the way through the trench is open
  out.hollow = [[4.34, 6.63], [4.9, 6.63], [4.34, 1.43], [4.9, 1.43], [12.2, 6.63], [11.64, 6.63], [12.2, 1.43], [11.64, 1.43]].map(q => +sdfAt(FMAP.sdfP, ...q).toFixed(2)); out.way = [[4.62, 7.45], [4.62, .62], [11.92, 7.45], [11.92, .62]].map(q => +sdfAt(FMAP.sdfP, ...q).toFixed(2));
  // 2. circles of the sticks while turning, started beside each trench side: longer than a whole circle without moving 2 cm or turning 2 degrees is a robot held fast
  out.held = []; out.tries = 0; for (let k = 0; k < 48; k++) { const left = k & 1, low = k & 2; let x = 3.75 + rnd() * 1.7, y = 7.22 + rnd() * .35; if (low) y = FL_[1] - y; if (left) x = FL_[0] - x; put(x, y, rnd() * 6.28); if (sdfAt(FMAP.sdfP, x, y) < .44) continue; out.tries++;
    const A = .2 + rnd() * .3, W = (1.5 + rnd() * 3) * (rnd() < .5 ? -1 : 1), R = (.3 + rnd() * .6) * (rnd() < .5 ? -1 : 1), ph = rnd() * 6.28, full = 2 * Math.PI / Math.abs(W); let t = 0, ax = x, ay = y, ath = player.th, since = 0; window.__ap = () => ({ lx: A * Math.sin(W * t + ph), ly: A * Math.cos(W * t + ph), rx: R });
    for (let i = 0; i < 6 * 4000; i++) { t = i / 4000; step(); if (i % 200) continue; if (Math.hypot(player.x - ax, player.y - ay) > .02 || Math.abs(player.th - ath) > .035) { ax = player.x; ay = player.y; ath = player.th; since = t; } else if (t - since > full * 1.15) { out.held.push([player.x, player.y, player.th * 57.3].map(v => +v.toFixed(2)).join(' ')); break; } } }
  // 3. fuel that falls onto a trench's side (a missed shot), ten at a time, straight down and with sideways speed: it lands, bounces or rolls off, and none ends up in the hollow inside
  const HOLES = [4.34, 4.9].map(x => [x, 6.63]), U = (a, b) => a + (b - a) * rnd(); put(8, 4, 0); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); out.fell = 0; out.lost = 0;
  for (const speed of [.2, .2, .2, .2, .2, 3, 3, 6]) { const G = balls.filter(o => (o.st || 'floor') === 'floor').slice(0, 10); for (const o of G) { const z = U(1.2, 2.4), vx = U(-speed, speed), vy = U(-speed, speed), t = Math.sqrt(2 * (z - .4) / 9.81);
      Object.assign(o, { st: 'air', x: U(4.1, 5.15) - vx * t, y: U(6.5, 6.78) - vy * t, z, vx, vy, vz: 0, sl: 0, shot: false, inHub: null, rvx: 0, rvy: 0 }); if (o.y < .2 || o.y > 7.95) { o.y = 6.64; o.vy = 0; } }
    for (let i = 0; i < 2.5 * 4000; i++) step(); for (const o of G) { out.fell++; if (o.z < .3 && HOLES.some(([x, y]) => Math.abs(o.x - x) < .19 && Math.abs(o.y - y) < .14)) out.lost++; Object.assign(o, { st: 'floor', x: 8 + U(-1, 1), y: 1.5 + U(-.5, .5), z: .075, vx: 0, vy: 0, vz: 0 }); } }
  // 4. the rule itself, on a map with the hollows left open, from a place where the live site held a robot fast (a panel's cell stands at the frame's corner): the driver goes on turning
  //    it into the panel and pushes in each of 8 directions
  if (typeof fillHollows === 'function') { fillHollows = () => {}; SDFS.clear(); rebuildSDFs(); } out.away = []; for (let q = 0; q < 8; q++) { put(4.407398465648755, 7.201775256365263, 5.11402591413416); const c = { lx: .6 * Math.sin(q * Math.PI / 4), ly: .6 * Math.cos(q * Math.PI / 4), rx: .6 }; window.__ap = () => c;
    const [d, h] = moved(() => { for (let i = 0; i < 2800; i++) step(); }); out.away.push(d > .05 || h > .09 ? 1 : 0); }
  return out; });
ok(r.height < .2, 'a low robot (' + r.height + ' m)'); ok(r.hollow.every(d => d < -.05), 'the hollows in the trench sides are solid to it (' + r.hollow + ')'); ok(r.way.every(d => d > .4), 'the way through the trenches is open (' + r.way + ')');
ok(r.tries > 30 && !r.held.length, 'turning beside the trenches: held fast in ' + r.held.length + ' of ' + r.tries + ' tries' + (r.held.length ? ' (' + r.held.slice(0, 3).join('; ') + ')' : '')); ok(!r.lost, 'fuel falling onto a trench side: ' + r.lost + ' of ' + r.fell + ' disappear inside it');
const n = r.away.reduce((a, v) => a + v, 0); ok(n >= 4, 'even with a panel at its frame, a robot that goes on turning into it can be driven away: in ' + n + ' of 8 directions');
console.log('ERRORS', JSON.stringify(errs)); await b.close(); console.log(bad || errs.length ? 'FAIL ' + bad + ' checks' : 'PASS no robot is held fast beside a trench, no fuel disappears into one ERRORS []'); process.exit(bad || errs.length ? 1 : 0);
