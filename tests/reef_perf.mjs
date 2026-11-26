// REEFSCAPE M3 simulation cost (run alone, after the suite). Computer time per simulated second, not a frame rate:
//   A: REBUILT, robot 5829, default fuel, driving a circle.
//   B: REEFSCAPE, 2910 driving the same circle with the full layout and live coral stations: 10 s cycling stow <-> L4
//      with a coral held, then 10 s with the intake held (the capture search runs every step).
// Both pages stay open in one browser and are measured alternately, 5 runs each (after a 2 s warm-up); the median of each
// and the ratio B / A are reported. Pass: B / A <= 1.10. Also the cost per call of the REEFSCAPE steps.
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const ROUNDS = 5, SIM_S = 20;
const pa = await openPage(browser, '', { robot: '5829' }, errs), pb = await openPage(browser, '?game=reefscape', {}, errs);
for (const p of [pa, pb]) await p.evaluate(() => { window.__noDraw = 1; window.__ap = () => ({ lx: 0.4, ly: -0.6, rx: 0.3 }); });
const runA = s => pa.evaluate(s => { const t0 = performance.now(); for (let i = 0, n = 4000 * s; i < n; i++)__sim.step(); return performance.now() - t0; }, s);
const runB = s => pb.evaluate(s => { const H = __R, B = H.B; let ms = 0;
  const seg = (secs, fn) => { for (let k = 0; k < secs / 0.02; k++) { fn(k); const t0 = performance.now(); for (let i = 0; i < 80; i++)__sim.step(); ms += performance.now() - t0; } };
  const half = s / 2; if (RS.ss.hc < 0) reefGive('coral');
  seg(half, k => { if (k % 25 === 0) H.tap = B.L4; });                                              // stow <-> L4 every 0.5 s, coral held
  H.stash('hc'); H.intake(true); seg(half, () => { if (RS.ss.hc >= 0) H.stash('hc'); if (RS.ss.ha >= 0) H.stash('ha'); }); H.intake(false);   // intake held: search every step
  return ms; }, s);
await runA(2); await runB(2);
const A = [], B = [];
for (let r = 0; r < ROUNDS; r++) { A.push(await runA(SIM_S) / SIM_S); B.push(await runB(SIM_S) / SIM_S); }
const med = x => { const s = [...x].sort((a, b) => a - b); return s[s.length >> 1]; };
const R = { A_msPerSimS: A.map(x => +x.toFixed(2)), B_msPerSimS: B.map(x => +x.toFixed(2)), medianA: +med(A).toFixed(2), medianB: +med(B).toFixed(2) };
R.ratio = +(R.medianB / R.medianA).toFixed(3);
R.perCallUs = await pb.evaluate(() => { const t = (f, n = 2000) => { const t0 = performance.now(); for (let i = 0; i < n; i++)f(); return +((performance.now() - t0) / n * 1000).toFixed(2); };
  if (RS.ss.hc < 0) reefGive('coral'); const o = { pieces: REEFP.pieces.length };
  REEFP.stations.forEach(q => q.tm = -1e9);   // no new coral while timing (the piece count stays the same for every figure)
  o.reefSSPhysAll = t(() => reefSSPhysAll(0.004)); o.reefScoreSlow = t(() => reefScoreSlow()); o.reefTally = t(() => reefTally(), 500);
  const ss = RS.ss, w = (on, n) => { RS.ss = on ? ss : null; return t(() => reefStep(0.004), n); }; w(true, 500); w(false, 500);   // warm both paths
  const a = [], b = []; for (let k = 0; k < 3; k++) { a.push(w(true)); b.push(w(false)); } RS.ss = ss; a.sort((x, y) => x - y); b.sort((x, y) => x - y); o.reefStep = a[1]; o.reefStepNoSS = b[1]; return o; });
ok(R.ratio <= 1.10, `REEFSCAPE (2910, scoring live) costs at most 1.10 x REBUILT per simulated second: ${R.medianB} vs ${R.medianA} ms (x${R.ratio})`);
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
