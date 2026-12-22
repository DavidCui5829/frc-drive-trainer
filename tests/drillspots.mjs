// Every drill can be done by every kind of robot (2026-12-22): each target, pickup pad, scoring spot, aim ring, snap zone and gate is
// a place the robot can stand (the field does not push it off), and a gate lap can be driven to its end. The tall dumper (74.5 cm)
// does not fit under the 56.5 cm trenches: its lap, targets and coach calls use the bumps (it could never finish any of them).
//   node tests/drillspots.mjs <dist> [robots, comma separated]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all((process.argv[3] || 'tall:blue,5829:red,kitbot:blue').split(',').map(async spec => { const [robot, alliance = 'blue'] = spec.split(':');
  const page = await b.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errs.push(spec + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(set => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, field: 'rebuilt', autoMode: 'off', askedName: true, quality: 'low', pieces: false, ...set })); }, { robot, alliance });
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done, null, { timeout: 150000 });
  const r = await page.evaluate(() => { startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; balls = []; const P = player, bad = [], run = s => { for (let i = 0; i < s * 4000; i++) __sim.step(); }; let ap = { lx: 0, ly: 0, rx: 0 }; window.__ap = () => ap; run(0.5);
    const hold = (n, p) => { Object.assign(P, { x: p.x, y: p.y, th: p.th, vx: 0, vy: 0, w: 0 }); run(0.3); const d = Math.hypot(P.x - p.x, P.y - p.y) * 100, a = Math.abs(wrapPi(P.th - p.th)) * 180 / Math.PI; if (d > 3 || a > 2) bad.push(n + ' ' + p.x.toFixed(2) + ',' + p.y.toFixed(2) + ': pushed ' + d.toFixed(1) + ' cm, ' + a.toFixed(1) + ' deg'); };
    const T = targetCandidates(); for (const t of T) hold('target ' + t.label, t); for (const t of loadStations()) hold('pickup', t); for (const t of scorePoses()) hold('score', t); hold('snaps', { ...snapZone(), th: 0 });
    startAim(); const h = ownHub(); aimState.rings.forEach((q, i) => hold('ring ' + i, { x: q.x, y: q.y, th: Math.atan2(h.y - q.y, h.x - q.x) })); aimState = null;
    setMode('gates'); GATES.forEach((g, i) => hold('gate ' + i, { x: g.c[0], y: g.c[1], th: Math.atan2(g.dir[1], g.dir[0]) }));
    // drive a lap: which way each stick axis moves this robot is measured first (field-oriented for swerve; a tank turns to the next point)
    const tank = !!(RP.drive && RP.drive.type === 'tank'), start = GATES[0]; const back = (g, d) => [g.c[0] - g.dir[0] * d, g.c[1] - g.dir[1] * d];
    const at = (q, th) => { Object.assign(P, { x: q[0], y: q[1], th, vx: 0, vy: 0, w: 0 }); if (P.mods) for (const m of P.mods) m.w = 0; }; const th0 = Math.atan2(start.dir[1], start.dir[0]); let ax1 = null, ay1 = null;
    if (!tank) { at([L / 2, W / 2], th0); ap = { lx: 0.6, ly: 0, rx: 0 }; run(0.3); ax1 = [P.vx, P.vy]; at([L / 2, W / 2], th0); ap = { lx: 0, ly: 0.6, rx: 0 }; run(0.3); ay1 = [P.vx, P.vy]; ap = { lx: 0, ly: 0, rx: 0 }; const n = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; }; ax1 = n(ax1); ay1 = n(ay1); }
    let lap = null, stuck = ''; if (!tank) { at(back(start, 0.9), th0); gateState = { i: 0, t: 0, running: false, penalty: 0, laps: [] }; prevPos = null; let leg = 0, way = 0;
      for (let k = 0; k < 60 * 40; k++) { const G = gateState; if (G.laps.length) { lap = G.laps[0]; break; } if (G.i !== leg) { leg = G.i; way = 0; } const g = GATES[G.i], q = way ? [g.c[0] + g.dir[0] * 0.9, g.c[1] + g.dir[1] * 0.9] : back(g, 0.9), dx = q[0] - P.x, dy = q[1] - P.y, d = Math.hypot(dx, dy); if (!way && d < 0.25) way = 1;
        const s = Math.min(0.55, 0.12 + d * 0.4) / (d || 1); ap = { lx: (dx * ax1[0] + dy * ax1[1]) * s, ly: (dx * ay1[0] + dy * ay1[1]) * s, rx: 0 }; for (let i = 0; i < 100; i++) __sim.step(); stepGates(0.025); stuck = 'gate ' + G.i + ' at ' + P.x.toFixed(1) + ',' + P.y.toFixed(1); } }
    setMode('calls'); const calls = (GD.calls ? GD.calls(CALLS) : CALLS).map(c => c.id); return { fits: bodyHeight() <= FL.trenchClear + 1e-4, key: GATES.key, trench: T.filter(t => t.label === 'Trench').length, spots: T.length, calls, bad, tank, lap, stuck }; });
  console.log(spec, JSON.stringify({ ...r, bad: r.bad.length }));
  ok(!r.bad.length, spec + ' cannot stand at ' + r.bad.slice(0, 4).join('; ')); ok(r.tank || r.lap > 0, spec + ' cannot finish a gate lap: stopped at ' + r.stuck);
  if (r.fits) ok(r.key === 'trench' && r.trench === 4 && r.calls.includes('lt'), spec + ' fits under the trench but is kept out of it'); else ok(r.key === 'bump' && !r.trench && r.calls.includes('lb') && !r.calls.includes('lt'), spec + ' does not fit under the trench but is sent there'); await page.close(); }));
await b.close(); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join(' | ') : 'PASS every drill can be done by every robot'); process.exit(ck.length || errs.length ? 1 : 0);
