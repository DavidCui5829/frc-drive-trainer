// REEFSCAPE M3 practice match (2910, ?game=reefscape): phase times (AUTO 15 s, 3 s AUTO scoring, TELEOP 135 s, 3 s final
// scoring), robots disabled between, the HUD clock, the 0:20 cue, LEAVE / PARK / DEEP CAGE judging, coral scored during
// the AUTO grace and after 0:00, the results table and its totals; the REBUILT and practice Match buttons unchanged; and
// determinism (the same inputs twice, and a save / load in the middle, give the same pieces, superstructure and score).
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
const out = {};
// ---------------- match 1: natural timing, idle on the line ----------------
out.m1 = await page.evaluate(() => {
  const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, o = {}; let big = 1e9; const hud = () => { updateHud(big += 1000); return $('rfbClock').textContent; };
  REEFP.stations.forEach(s => s.tm = -1e9); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  $('b-match').click(); CDOWN.t = 0; o.start = { on: match.on, phase: match.phase, t: match.t, clock: hud(), mode: $('rfbPhase').textContent, x: +player.x.toFixed(3) };
  let sim = 0, prev = match.phase; const sw = {}, en = {}, t0 = simTime; let cue = null, clockDelay = '';   // sim = simulated time since the click
  const step = s => { for (let i = 0, n = Math.round(4000 * s); i < n && !match.over; i++) { __sim.step(); sim = simTime - t0;
    if (match.phase !== prev) { prev = match.phase; sw[prev] = +sim.toFixed(3); if (prev === 'delay') { clockDelay = hud(); en.delay = robotsEnabled(); } if (prev === 'post') en.post = robotsEnabled(); }
    if (cue === null && match.ph === 1) cue = +match.t.toFixed(3); } };
  step(16);   // into the AUTO scoring delay
  // a coral that reaches a branch during the 3 s AUTO grace scores at the AUTO value (blue D L4)
  const bD = V.br.find(b => b.al === 'blue' && b.letter === 'D' && b.lvl === 4), cd = { t: 'coral', st: 'air', x: bD.seat[0], y: bD.seat[1], z: bD.seat[2] + 0.02, vx: 0, vy: 0, vz: -0.3, ax: 0, ay: 0, az: 1, roll: 0 };
  P.push(cd); step(0.1); o.delayCoral = { phase: match.phase, st: cd.st, auto: cd.sc && cd.sc.auto };
  step(18 + 105 - sim);   // TELEOP at 0:30
  // in the BARGE ZONE at 0:30, then out again: no PARK
  const Z = V.bargeZone.blue, home = { x: player.x, y: player.y, th: player.th }; player.x = Z.x0 - 0.1; player.y = (Z.y0 + Z.y1) / 2; player.th = Math.PI; H.still(); step(1);
  o.zoneAt30 = { inZone: reefInZone(player, Z), t: +match.t.toFixed(2) }; Object.assign(player, home); H.still(); sim = simTime - t0;
  // the hook on the opponent's cage does not latch
  const rc = V.cage.find(c => c.al === 'red'); player.x = rc.x - (player.hx + 0.05); player.y = rc.y; player.th = Math.PI; H.still(); H.press(B.CLIMB); step(1.2);
  o.oppCage = { sp: RS.ss.sp, ph: RS.ss.climb.ph, cage: RS.ss.climb.cage, cl: +(RS.ss.j.cl / 0.0254).toFixed(2) }; H.press(B.CLIMB); H.press(B.CLIMB); Object.assign(player, home); H.still(); sim = simTime - t0;
  // a coral let go 0.2 s before 0:00 that lands on a trough after it still counts (blue face of E/F)
  step(153 - 0.2 - sim); o.dropT = +match.t.toFixed(3);
  const T = V.trough.find(x => x.al === 'blue' && x.face === 2), cl = { t: 'coral', st: 'air', x: T.cx - T.nx * 0.12, y: T.cy - T.ny * 0.12, z: 1.4, vx: 0, vy: 0, vz: 0, ax: -T.ny, ay: T.nx, az: 0, roll: 0 }; P.push(cl);
  step(160); o.lateCoral = { st: cl.st, k: cl.sc && cl.sc.k, auto: cl.sc && cl.sc.auto };
  o.sw = sw; o.en = en; o.cue = cue; o.clockDelay = clockDelay; o.over = match.over; o.game = JSON.parse(JSON.stringify(REEF_GAME)); o.score = { ...GAME.score };
  o.sum = reefSummary().pts; o.mode = (hud(), $('rfbPhase').textContent);
  return o; });
await page.waitForFunction(() => document.getElementById('results').classList.contains('on'), null, { timeout: 15000 }).catch(() => {});   // it opens 1.2 s after the end
out.r1 = await page.evaluate(() => ({ on: document.getElementById('results').classList.contains('on'), tab: document.getElementById('rsTab').innerText, b: document.getElementById('rsScB').textContent, r: document.getElementById('rsScR').textContent }));
// ---------------- match 2: LEAVE by driving 1 m toward the REEF, then a deep climb on an own cage ----------------
out.m2 = await page.evaluate(() => {
  clearTimeout(resultsTimer); const H = window.__R, B = H.B, V = REEF.vol, o = {}; hideResults();
  if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; REEFP.stations.forEach(s => s.tm = -1e9);
  const x0 = player.x, step = s => { for (let i = 0, n = Math.round(4000 * s); i < n && !match.over; i++)__sim.step(); };
  // which stick direction drives toward the blue REEF (-x)
  window.__ap = () => ({ lx: 0, ly: 1, rx: 0 }); step(0.1); const sg = player.x < x0 ? 1 : -1;
  window.__ap = () => ({ lx: 0, ly: sg, rx: 0 }); let k = 0; while (x0 - player.x < 1.0 && k++ < 400) step(0.01); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); step(0.5);
  o.moved = +(x0 - player.x).toFixed(3); o.phaseWhenMoved = match.phase;
  match.t = 0.01; step(0.05); o.leave = REEF_GAME.leave[0]; o.afterAuto = { ...GAME.score };
  match.t = 0.01; step(0.05);   // skip the AUTO scoring delay
  match.t = 6; step(0.05); o.phase = match.phase;
  const c = V.cage.find(x => x.al === 'blue' && Math.abs(x.y - V.bargeZone.blue.y0 - 1.86) < 0.01) || V.cage.find(x => x.al === 'blue');
  player.x = c.x - (player.hx + 0.05); player.y = c.y; player.th = Math.PI; H.still(); H.press(B.CLIMB); step(1.5);
  o.climb = { sp: RS.ss.sp, cage: RS.ss.climb.cage, lift: +RS.ss.climb.lift.toFixed(3), x: +player.x.toFixed(3), cageX: +c.x.toFixed(3) };
  step(12); o.over = match.over; o.game = JSON.parse(JSON.stringify(REEF_GAME)); o.score = { ...GAME.score }; o.sum = reefSummary().pts; o.robot = reefRobotPts('blue');
  return o; });
await page.waitForFunction(b => document.getElementById('results').classList.contains('on') && document.getElementById('rsScB').textContent === b, String(out.m2.score.blue), { timeout: 15000 }).catch(() => {});
out.r2 = await page.evaluate(() => ({ on: document.getElementById('results').classList.contains('on'), tab: document.getElementById('rsTab').innerText, b: document.getElementById('rsScB').textContent }));
// ---------------- match 3: leaving only in TELEOP; PARK at 0:00 ----------------
out.m3 = await page.evaluate(() => {
  const H = window.__R, V = REEF.vol, o = {}; hideResults(); if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0;
  const step = s => { for (let i = 0, n = Math.round(4000 * s); i < n && !match.over; i++)__sim.step(); };
  match.t = 0.01; step(0.05); match.t = 0.01; step(0.05); o.phase = match.phase;
  window.__ap = () => ({ lx: 0, ly: 1, rx: 0 }); step(0.6); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); o.leave = REEF_GAME.leave[0];
  match.t = 0.5; const Z = V.bargeZone.blue; player.x = Z.x0 - 0.1; player.y = (Z.y0 + Z.y1) / 2; player.th = Math.PI; H.still(); step(4);
  o.over = match.over; o.game = JSON.parse(JSON.stringify(REEF_GAME)); o.score = { ...GAME.score };
  $('b-match').click(); hideResults(); return o; });
// ---------------- determinism ----------------
out.det = await page.evaluate(() => {
  const H = window.__R, o = {}; if (match.on) $('b-match').click(); hideResults();
  const B = REEF_BTN, script = t => ({ ap: t < 1 ? { lx: 0, ly: 1, rx: 0.3 } : t < 2 ? { lx: 0.5, ly: 0, rx: -0.4 } : t < 3 ? { lx: 0, ly: -0.6, rx: 0 } : { lx: -0.4, ly: 0.4, rx: 0.5 },
    want: t < 1.2 || (t > 3.5 && t < 4.5), shoot: (t > 2.0 && t < 2.1) || (t > 5.2 && t < 5.3),
    bits: (t > 1.5 && t < 1.55 ? B.L3 : 0) | (t > 2.5 && t < 2.55 ? B.MODE : 0) | (t > 3.3 && t < 3.35 ? B.L2 : 0) | (t > 4.8 && t < 4.85 ? B.L4 : 0) | (t > 5.6 && t < 5.65 ? B.L1 : 0) });
  let t = 0; const run = s => { for (let i = 0, n = Math.round(4000 * s); i < n; i++) { const k = script(t); window.__ap = () => k.ap; window.__reefIn = () => k.bits; if (k.want) H.intake(true); else H.intake(false); window.__forceShoot = k.shoot; __sim.step(); t += 1 / 4000; } window.__forceShoot = false; H.intake(false); };
  const hash = () => { const s = JSON.stringify([REEFP.pieces.map(p => [p.st, p.x, p.y, p.z]), RS.ss, GAME.score, [player.x, player.y, player.th]]); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h + ':' + s.length; };
  const start = () => { fullReset(); hideResults(); freshBatteries(); kb.lx = kb.ly = kb.rx = 0; while (tick % 80 !== 0) __sim.step(); fullReset(); freshBatteries(); player.x = 6.2; player.y = 1.9; player.th = 0; H.still(); t = 0; };
  // the same start twice (a reset leaves some drivetrain filter state behind, on REBUILT too, so the start is a saved state)
  start(); const sA = simSave(); run(6); o.a = hash(); simLoad(sA); t = 0; run(6); o.b = hash();
  // save at a tick that is not a piece step, run 3 s, load, run the same 3 s again
  start(); run(1); for (let i = 0; i < 7 && tick % 16 === 0; i++)__sim.step();
  o.tickMod = tick % 16; const s0 = simSave(), t0 = t; run(3); o.c = hash(); simLoad(s0); t = t0; run(3); o.d = hash();
  window.__reefIn = () => { const b = H.tap | H.hold; H.tap = 0; return b; }; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); return o; });
await page.close();
// ---------------- REBUILT and practice pages: the Match button as before ----------------
for (const [q, fm] of [['', 'rebuilt'], ['', 'practice']]) {
  const pg = await openPage(browser, q, fm === 'practice' ? { field: 'practice' } : {}, errs);
  out[fm] = await pg.evaluate(() => { const t0 = document.getElementById('toast').textContent; $('b-match').click(); const r = { fm: FM, t: match.t, phase: match.phase, toast: document.getElementById('toast').textContent, toast0: t0 }; $('b-match').click(); return r; });
  await pg.close();
}
const m1 = out.m1, m2 = out.m2, m3 = out.m3, near = (a, b) => a != null && Math.abs(a - b) <= 0.021;
ok(m1.start.on && m1.start.phase === 'auto' && m1.start.t === 15 && m1.start.clock === '2:30', 'A9: Match starts AUTO 0:15, clock 2:30 ' + JSON.stringify(m1.start));
ok(near(m1.sw.delay, 15) && near(m1.sw.teleop, 18) && near(m1.sw.post, 153) && near(m1.sw.over, 156), 'A9: phases switch at 15 / 18 / 153 / 156 s ' + JSON.stringify(m1.sw));
ok(m1.en.delay === false && m1.en.post === false && m1.clockDelay === '2:15', 'A9: robots disabled in the AUTO delay and final scoring; clock 2:15 in the delay ' + JSON.stringify([m1.en, m1.clockDelay]));
ok(m1.cue !== null && m1.cue <= 20 && m1.cue > 19.9, '0:20 endgame cue (match.ph 1) ' + m1.cue);
ok(m1.game.leave[0] === 0, 'A8: idle on the line in AUTO: no LEAVE');
ok(m1.delayCoral.phase === 'delay' && m1.delayCoral.st === 'scored' && m1.delayCoral.auto === true, 'A9: a coral scored in the AUTO delay counts at the AUTO value ' + JSON.stringify(m1.delayCoral));
ok(m1.zoneAt30.inZone && m1.game.park[0] === 0, 'A8: in the zone at 0:30 then out: no PARK ' + JSON.stringify([m1.zoneAt30, m1.game.park]));
ok(m1.oppCage.sp === 'climb' && m1.oppCage.ph === 'climb' && m1.oppCage.cage === -1 && m1.oppCage.cl > 6.5, 'A8: the opponent\'s cage does not latch ' + JSON.stringify(m1.oppCage));
ok(near(m1.dropT, 0.2) && m1.lateCoral.st === 'scored' && m1.lateCoral.k === 'L1' && m1.lateCoral.auto === false, 'A9: coral let go at 0:00 - 0.2 s that lands after 0:00 counts ' + JSON.stringify(m1.lateCoral));
ok(m1.over && m1.score.blue === 7 + 2 && m1.sum.blue === m1.score.blue, 'A9: match 1 total 9 (AUTO L4 7 + TELEOP L1 2) ' + JSON.stringify([m1.score, m1.sum]));
ok(out.r1.on && out.r1.b === String(m1.score.blue) && /Leave/i.test(out.r1.tab) && /L4/i.test(out.r1.tab) && /Deep cage/i.test(out.r1.tab) && /No fouls/i.test(out.r1.tab), 'A9: results screen with Leave, L4, Deep cage, No fouls, total = score ' + JSON.stringify(out.r1).slice(0, 300));
ok(m2.moved >= 1.0 && m2.phaseWhenMoved === 'auto' && m2.leave === 1 && m2.afterAuto.blue === 3, 'A8: driving 1 m toward the REEF in AUTO: LEAVE 3 ' + JSON.stringify([m2.moved, m2.leave, m2.afterAuto]));
ok(m2.climb.sp === 'climbed' && m2.climb.cage >= 0 && m2.climb.lift >= 0.9 * 0.12, 'A8: the hook on an own cage latches and the robot hangs ' + JSON.stringify(m2.climb));
ok(m2.over && m2.game.deep[0] === 1 && m2.game.park[0] === 0 && m2.robot.deep === 12 && m2.score.blue === 3 + 12 && m2.sum.blue === m2.score.blue, 'A8: DEEP CAGE 12 replaces PARK; total 15 ' + JSON.stringify([m2.game, m2.score]));
ok(out.r2.on && out.r2.b === '15', 'A9: results total 15 ' + JSON.stringify(out.r2).slice(0, 200));
ok(m3.phase === 'teleop' && m3.leave === 0 && m3.over && m3.game.park[0] === 1 && m3.score.blue === 2, 'A8: leaving only in TELEOP gives no LEAVE; in the BARGE ZONE at 0:00: PARK 2 ' + JSON.stringify(m3));
ok(![m1, m2, m3].some(m => Object.values(m.game.deep).some(v => v !== 0 && v !== 1)) && !JSON.stringify(out).includes('"deep":6'), 'no shallow (6-point) cage anywhere');
ok(out.det.a === out.det.b, 'determinism: the same 6 s of inputs twice give the same pieces, superstructure and score ' + JSON.stringify(out.det));
ok(out.det.tickMod !== 0 && out.det.c === out.det.d, 'save / load between piece steps, then the same 3 s: identical ' + JSON.stringify(out.det));
ok(out.rebuilt.fm === 'rebuilt' && out.rebuilt.t === 20 && out.rebuilt.phase === 'auto' && !/Teleop/.test(out.rebuilt.toast), 'A10: REBUILT Match: 0:20 AUTO, no toast ' + JSON.stringify(out.rebuilt));
ok(out.practice.fm === 'practice' && out.practice.t === 135 && out.practice.phase === 'teleop', 'A10: practice Match: 2:15 TELEOP ' + JSON.stringify(out.practice));
report(out, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
