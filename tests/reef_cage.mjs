// REEFSCAPE cages (docs/REEFSCAPE_DECISIONS.md CG1-CG9, src/games/reefscape/cage.js), 2910 on the blue alliance:
//  - all six cages hang deep (field_reef.json and the sim: bottom plate ~8 cm off the carpet, the middle ones too);
//  - a robot driven into a cage at speed does not go into it (box vs the cage's outline, every 1 ms), the cage swings
//    away and back, and settles; a rollback (simSave / simLoad) replays the same swing number for number;
//  - an ALGAE thrown at a cage bounces off it (does not pass through);
//  - the deep climb latches on each of the alliance's three cages (the middle one too), the hanging robot moves with its
//    swinging cage, and DEEP CAGE scores at the end of a match;
//  - the cage model: 6 instances in 2 instanced meshes, posed where the physics has each cage.
// node tests/reef_cage.mjs <dist>
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', { reefRobot: '2910r', alliance: 'blue' }, errs);
const out = {};
// ---------------- data and rest ----------------
out.rest = await page.evaluate(() => {
  const V = REEF.vol.cage, D = REEF.D.barge;
  return { n: V.length, json: D.cages.map(c => [c.bottom, c.pos[2], c.pivot && c.pivot[2]]), deep: V.every(c => c.deep),
    sim: V.map((g, i) => +reefCagePt(i, RCG.sBot, {}).z.toFixed(4)), ok: RCG.ok, D: RCG.D, M: RCG.M, I: RCG.I, n2: REEFP.cages.length };
});
// ---------------- ram a cage at speed ----------------
out.ram = await page.evaluate(() => {
  const H = window.__R, V = REEF.vol.cage, i = V.findIndex(c => c.al === 'blue' && Math.abs(c.y - V.filter(x => x.al === 'blue').map(x => x.y).sort((a, b) => a - b)[1]) < 1e-6), g = V[i], o = { cage: i };
  REEFP.stations.forEach(s => s.tm = -1e9);
  const place = () => { player.x = g.x - 1.3; player.y = g.y; player.th = 0; H.still(); reefCageReset(); };
  // which stick direction drives +x
  place(); window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(0.1); const sg = player.x > g.x - 1.3 ? -1 : 1;
  place(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.run(0.2);
  const s0 = simSave();
  const ram = () => { let pen = 0, vMax = 0, xMax = -9, dMax = 0, t = 0; const r = { trace: [], behind: true };
    window.__ap = () => ({ lx: 0, ly: sg, rx: 0 });
    for (let k = 0; k < 2500; k++) { H.run(0.001); t += 0.001; if (k === 900) window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
      if (k === 1500) { player.x = g.x - 2.5; H.still(); }   // robot out of the way: the cage swings free
      const P = reefCagePt(i, RCG.sLow, {}), top = reefBotTop(player);
      if (P.z - (RCG.sLow - RCG.sBot) < Math.max(top, CAGE_SS_TOP) && k < 1500) { const h = circleVsBot(player, P.x, P.y, RCG.half); if (h && h.pen > pen) pen = h.pen; }
      const v = Math.hypot(player.vx, player.vy); if (k < 900 && v > vMax) vMax = v; if (player.x > xMax) xMax = player.x;
      if (k < 1500 && player.x > P.x) r.behind = false;
      const d = Math.hypot(P.x - g.x, P.y - g.y); if (d > dMax) dMax = d; if (k % 250 === 0) r.trace.push([+t.toFixed(2), +player.x.toFixed(3), +P.x.toFixed(3), +P.z.toFixed(3)]); }
    Object.assign(r, { pen: +pen.toFixed(4), vMax: +vMax.toFixed(2), robotFront: +(xMax + player.hx - g.x).toFixed(3), dMax: +dMax.toFixed(3) });
    H.run(25); const c = REEFP.cages[i], P = reefCagePt(i, RCG.sLow, {});
    r.settle = { d: +Math.hypot(P.x - g.x, P.y - g.y).toFixed(4), v: +Math.hypot(c.vx, c.vy, c.vz).toFixed(4) };
    r.state = JSON.stringify(REEFP.cages[i]) + JSON.stringify([player.x, player.y, player.th]); return r; };
  o.a = ram(); simLoad(s0); o.b = ram(); o.replay = o.a.state === o.b.state; delete o.b.trace;
  // an ALGAE thrown at the cage at 4 m/s, 0.4 m up
  reefCageReset(); player.x = g.x - 3; H.still();
  const P0 = REEFP.pieces, a = { t: 'algae', st: 'air', x: g.x - 1.0, y: g.y, z: 0.45, vx: 4, vy: 0, vz: 0.5, roll: 0, rax: 1, ray: 0 }; P0.push(a); reefPiecesDirty();
  let ax = -9; for (let k = 0; k < 400; k++) { H.run(0.0025); if (a.x > ax) ax = a.x; }
  o.algae = { maxX: +(ax - g.x).toFixed(3), endVx: +a.vx.toFixed(2), cageV: +Math.hypot(REEFP.cages[i].vx, REEFP.cages[i].vy).toFixed(3) };
  P0.splice(P0.indexOf(a), 1); reefPiecesDirty(); reefCageReset(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
  return o;
});
// ---------------- climb each own cage in a match: DEEP CAGE ----------------
out.climbs = [];
for (const which of [0, 1, 2]) out.climbs.push(await page.evaluate(which => {
  const H = window.__R, B = H.B, V = REEF.vol.cage, own = V.map((c, i) => [c, i]).filter(([c]) => c.al === 'blue').sort((a, b) => a[0].y - b[0].y), [g, i] = own[which], o = { cage: i, which };
  clearTimeout(resultsTimer); hideResults(); if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; REEFP.stations.forEach(s => s.tm = -1e9);
  const step = s => { for (let k = 0, n = Math.round(4000 * s); k < n && !match.over; k++)__sim.step(); };
  match.t = 0.01; step(0.05); match.t = 0.01; step(0.05); match.t = 6; step(0.05); o.phase = match.phase;
  player.x = g.x - (player.hx + 0.05); player.y = g.y; player.th = Math.PI; H.still(); H.press(B.CLIMB); step(1.5);
  const C = RS.ss.climb; o.climb = { sp: RS.ss.sp, cage: C.cage, lift: +C.lift.toFixed(3) };
  // the hanging robot goes with its cage: a level shove on the cage, the hook stays on it
  const K = RP.ss.climb, hk = () => { const c = Math.cos(player.th), s = Math.sin(player.th), hx = -player.hx + K.hook[0], hy = K.hook[1]; return [player.x + hx * c - hy * s, player.y + hx * s + hy * c]; };
  if (which === 1 && C.cage === i) { const x0 = player.x; reefCageKick(i, RCG.sLow, 0, 25, 0); let dMax = 0, gap = 0;
    for (let k = 0; k < 100; k++) { step(0.01); const q = reefCageAt(i, K.hook[2] + C.lift, {}), h = hk(); gap = Math.max(gap, Math.hypot(q.x - h[0], q.y - h[1])); dMax = Math.max(dMax, Math.abs(player.y - g.y)); }
    o.swing = { robotMoved: +dMax.toFixed(3), hookGap: +gap.toFixed(4), hm: +REEFP.cages[i].hm.toFixed(1), x0: +(player.x - x0).toFixed(3) }; }
  step(12); o.over = match.over; o.deep = REEF_GAME.deep[0]; o.pts = reefRobotPts('blue').deep;
  H.press(B.CLIMB); H.press(B.CLIMB); return o; }, which));
// ---------------- CG10: cages never pass through each other or the guardrail ----------------
out.limits = await page.evaluate(() => {
  const H = window.__R, V = REEF.vol.cage, ord = V.map((c, i) => i).sort((a, b) => V[a].py - V[b].py), Wf = REEF.D.field.W, o = { minGap: 9, minWall: 9 };
  player.x = V[0].x - 3; H.still();
  const meas = () => { const y = ord.map(i => reefCagePt(i, RCG.sBot, {}).y);
    for (let j = 0; j + 1 < y.length; j++) o.minGap = Math.min(o.minGap, y[j + 1] - y[j] - 2 * RCG.R);
    o.minWall = Math.min(o.minWall, y[0] - RCG.R, Wf - RCG.R - y[y.length - 1]); };
  // the outer blue cage hard into the guardrail and the next one hard into its neighbour (each about 2 m/s at the plate)
  reefCageReset(); reefCageKick(ord[0], RCG.sLow, 0, -60, 0); reefCageKick(ord[1], RCG.sLow, 0, 60, 0); reefCageKick(ord[4], RCG.sLow, 0, -60, 0);
  for (let k = 0; k < 600; k++) { H.run(0.0025); meas(); }
  o.minGap = +o.minGap.toFixed(4); o.minWall = +o.minWall.toFixed(4); reefCageReset(); return o; });
// ---------------- CG12: a robot still lifting itself lets go of a cage knocked away ----------------
out.knock = await page.evaluate(() => {
  const H = window.__R, B = H.B, V = REEF.vol.cage, own = V.map((c, i) => [c, i]).filter(([c]) => c.al === 'blue').sort((a, b) => a[0].y - b[0].y), [g, i] = own[0], o = {};
  clearTimeout(resultsTimer); hideResults(); if (match.on) $('b-match').click(); $('b-match').click(); CDOWN.t = 0; reefCageReset();
  const step = s => { for (let k = 0, n = Math.round(4000 * s); k < n && !match.over; k++)__sim.step(); };
  match.t = 0.01; step(0.05); match.t = 0.01; step(0.05); match.t = 6; step(0.05);
  player.x = g.x - (player.hx + 0.05); player.y = g.y; player.th = Math.PI; H.still(); H.press(B.CLIMB);
  const C = RS.ss.climb, K = RP.ss.climb; for (let k = 0; k < 400 && C.ph !== 'climbed'; k++) step(0.005);
  o.latched = C.ph === 'climbed' && C.lift < K.lift; const x0 = player.x, y0 = player.y;
  reefCageMove(i, RCG.sLow, 0, 0.9); step(0.1);
  o.after = { ph: C.ph, cage: C.cage, lift: C.lift, moved: +Math.hypot(player.x - x0, player.y - y0).toFixed(3) };
  H.press(B.CLIMB); reefCageReset(); if (match.on) $('b-match').click(); return o; });
// ---------------- the drawn cages ----------------
out.draw = await page.evaluate(async () => {
  reefCageReset(); reefCageKick(0, RCG.sLow, 30, 0, 0); window.__R.run(0.3); reefCageDraw();
  for (let k = 0; k < 100 && !(REEF_CAGE_MESH && REEF_CAGE_MESH.ready); k++) { await new Promise(r => setTimeout(r, 100)); reefCageDraw(); }
  const R = REEF_CAGE_MESH; if (!R || !R.ready) return { ready: false }; reefCageDraw();
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); R.F.getMatrixAt(0, m); m.decompose(v, q, s);
  const d = new THREE.Vector3(0, -RCG.sBot, 0).applyQuaternion(q).add(v), P = reefCagePt(0, RCG.sBot, {});
  let inst = 0, calls = 0; scene.traverse(o => { if (o.isInstancedMesh && (o === R.F || o === R.H)) { inst += o.count; calls++; } });
  const tri = o => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  return { ready: true, calls, inst, tris: tri(R.F) + tri(R.H), bottomErr: +Math.hypot(d.x - (P.x - L / 2), d.y - P.z, d.z + (P.y - W / 2)).toFixed(4) };
});
const R0 = out.rest;
ok(R0.ok && R0.n === 6 && R0.n2 === 6 && R0.deep, 'six cages, simulated ' + JSON.stringify(R0));
ok(R0.json.every(([b, t, p]) => Math.abs(b - 0.0825) < 0.002 && Math.abs(t - 0.6858) < 0.002 && p > 1.4), 'all six cages deep in field_reef.json (bottom 8.25 cm) ' + JSON.stringify(R0.json));
ok(R0.sim.every(z => Math.abs(z - 0.0825) < 0.002), 'all six cages hang deep in the sim ' + JSON.stringify(R0.sim));
const A = out.ram.a;
ok(A.vMax > 2.5, 'the robot reaches speed before the cage ' + A.vMax);
ok(A.pen < 0.015, 'the robot does not go into the cage (max overlap ' + A.pen + ' m)');
ok(A.behind, 'the robot does not drive through the cage: it stays on its side of the cage ' + JSON.stringify(A.trace));
ok(A.dMax > 0.1, 'the cage swings away ' + A.dMax);
ok(A.settle.d < 0.01 && A.settle.v < 0.01, 'the cage settles back ' + JSON.stringify(A.settle));
ok(out.ram.replay, 'a rollback replays the same swing (REEFP.cages in the snapshot)');
ok(out.ram.algae.maxX < 0 && out.ram.algae.endVx < 0.5 && out.ram.algae.cageV > 0, 'an ALGAE bounces off the cage ' + JSON.stringify(out.ram.algae));
for (const c of out.climbs) ok(c.climb.sp === 'climbed' && c.climb.cage === c.cage && c.climb.lift >= 0.108 && c.deep === 1 && c.pts === 12, 'DEEP CAGE on own cage ' + c.which + ' ' + JSON.stringify(c));
const sw = out.climbs[1].swing;
ok(sw && sw.robotMoved > 0.02 && sw.hookGap < 0.02 && sw.hm > 30, 'the hanging robot swings with its cage ' + JSON.stringify(sw));
ok(out.limits.minGap > -0.005 && out.limits.minWall > -0.005, 'cages never pass through each other or the guardrail (CG10) ' + JSON.stringify(out.limits));
ok(out.knock.latched && out.knock.after.ph === 'climb' && out.knock.after.cage === -1 && out.knock.after.moved < 0.1, 'a lifting robot lets go of a cage knocked away, not dragged after it (CG12) ' + JSON.stringify(out.knock));
ok(out.draw.ready &&out.draw.calls === 2 && out.draw.inst === 12 && out.draw.bottomErr < 0.005, 'cages drawn: 2 instanced meshes x 6, posed from the physics ' + JSON.stringify(out.draw));
report(out, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
