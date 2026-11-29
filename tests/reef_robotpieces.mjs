// REEFSCAPE pieces against robots (?game=reefscape; luq 2026-11-27 "fix the coral running through the robot"):
// for each robot (2910, 9128, MK5n) driven at full speed (5 m/s) and spinning at full rate into a coral lying across its
// path, along it, standing, and an algae, from all four sides (and corner first), centred and off centre, in the open and
// against a wall, no piece ever gets inside the robot's footprint (a sample sphere's centre inside the chassis box, below the
// body height) and none passes through it; a coral fed in between the bumper and a second coral is not squeezed in either.
// Pieces the robot takes (held) are skipped: Intake is off throughout. Landing on the top: only with the piece's centre over
// the footprint, an algae thrown at the side just under the top bounces off (G12); two robots each with their own body
// height (G11).
//   node tests/reef_robotpieces.mjs dist
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
for (const key of ['2910r', '9128r', 'mk5n']) {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: key }, errs);
  R[key] = await page.evaluate(() => {
    const H = window.__R, P = REEFP.pieces;
    const snap = P.map(p => Object.assign({}, p));
    const empty = () => { P.length = 0; for (const q of snap) P.push(Object.assign({}, q)); for (const p of P) if (p.st !== 'held') p.st = 'scoredHidden'; reefSSForget(); reefSSReset(); reefPiecesDirty(); };
    const top = () => Math.max(0.3, bodyHeight());
    // how far a piece is inside the chassis box: the largest (sample radius - distance to the box) over its samples, and
    // whether a sample's centre is inside the box (it went through the bumper)
    const depth = p => { const S = pieceSamples(p, []), c = Math.cos(player.th), s = Math.sin(player.th); let pen = -1, inside = false;
      for (let k = 0; k < S.length; k += 4) { if (S[k + 2] - S[k + 3] > top() - 0.02) continue; /* resting on the top (or above it; a coral landing on another one there pushes it down a few mm for a step): not in the body */ const dx = S[k] - player.x, dy = S[k + 1] - player.y, lx = dx * c + dy * s, ly = -dx * s + dy * c, zc = S[k + 2], r = zc > top() ? Math.sqrt(S[k + 3] ** 2 - (zc - top()) ** 2) : S[k + 3];   // a perched ALGAE: its slice at the body top
        const ox = Math.abs(lx) - player.hx, oy = Math.abs(ly) - player.hy; let d;
        if (ox < 0 && oy < 0) { inside = true; d = r - Math.max(ox, oy); } else { const qx = Math.max(ox, 0), qy = Math.max(oy, 0); d = r - Math.sqrt(qx * qx + qy * qy); }
        if (d > pen) pen = d; }
      return { pen, inside }; };
    const mk = (kind, x, y, ang) => { const c = Math.cos(ang), s = Math.sin(ang);
      if (kind === 'algae') return { t: 'algae', st: 'floor', x, y, z: ALGAE_R, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 };
      if (kind === 'stand') return { t: 'coral', st: 'stand', x, y, z: CORAL_LEN / 2, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 1, roll: 0 };
      return { t: 'coral', st: 'floor', x, y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: c, ay: s, az: 0, roll: 0 }; };
    // one run: the robot at (x0,y0) heading th, driven at (vx,vy) and w (rad/s) for T s; pieces given as [kind, x, y, axis angle]
    // (pieces are tracked by reference: if the page re-spawns the field mid run, the run is done again)
    let respawns = 0;
    const run = (o, again = true) => { empty(); player.x = o.x0; player.y = o.y0; player.th = o.th; H.still(); H.run(0.05);
      const ps = o.pieces.map(q => { const p = Object.assign(mk(q[0], q[1], q[2], q[3]), q[4] || {}); P.push(p); return p; }); reefPiecesDirty();
      let pen = -1, inside = 0, rt = REEFP.t, steps = 0, worst = null;
      for (let i = 0; i < 4000 * o.T; i++) { player.vx = o.vx; player.vy = o.vy; player.w = o.w; __sim.step(); if (REEFP.t === rt) continue; rt = REEFP.t; steps++;
        if (!ps.every(p => P.includes(p))) { respawns++; H.still(); return again ? run(o, false) : { name: o.name, pen: 9, inside: 1, steps, worst: 'field re-spawned twice' }; }
        for (const p of ps) { if (p.st === 'held' || p.st === 'scoredHidden') continue; const d = depth(p); if (d.pen > pen) { pen = d.pen; worst = { t: +(i / 4000).toFixed(4), st: p.st, x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3) }; } if (d.inside) inside++; } }
      H.still(); return { name: o.name, pen: +pen.toFixed(4), inside, steps, worst }; };
    const out = { key: RP.key, hx: player.hx, hy: player.hy, top: top(), runs: [] }, V = 5.0, WR = 4 * Math.PI;
    const X0 = 6.2, Y0 = 2.0;   // open carpet between the REEF and the BARGE
    const kinds = [['across', Math.PI / 2], ['along', 0], ['diag', Math.PI / 4], ['stand', 0], ['algae', 0]];
    // drive along +x toward a piece 0.5 m ahead of the bumper; the robot's heading picks the side it meets (front, back, left, right, corner)
    for (const [side, th] of [['front', 0], ['back', Math.PI], ['left', -Math.PI / 2], ['right', Math.PI / 2], ['corner', Math.PI / 4]])
      for (const [kind, ang] of kinds) for (const off of [0, 0.25]) for (const w of [0, WR]) {
        const half = Math.abs(Math.cos(th)) * player.hx + Math.abs(Math.sin(th)) * player.hy;
        out.runs.push(run({ name: `${side} ${kind} off${off} w${w ? 'spin' : '0'}`, x0: X0 - half - 0.5, y0: Y0 + off, th, vx: V, vy: 0, w, T: 0.6,
          pieces: [[kind === 'diag' || kind === 'across' || kind === 'along' ? 'coral' : kind, X0, Y0, ang]] })); }
    // spinning in place at full rate with the piece touching the side (corners sweep through it)
    for (const [kind, ang] of kinds) for (const d of [0.02, 0.1]) out.runs.push(run({ name: `spin in place ${kind} gap${d}`, x0: X0, y0: Y0, th: 0, vx: 0, vy: 0, w: WR, T: 0.6,
      pieces: [[kind === 'diag' || kind === 'across' || kind === 'along' ? 'coral' : kind, X0, Y0 + player.hy + (kind === 'algae' ? ALGAE_R : CORAL_R) + d, ang]] }));
    // two coral in a row: the second one pushed into the first, which is against the bumper
    for (const ang of [Math.PI / 2, 0]) out.runs.push(run({ name: `two coral in a row ${ang ? 'across' : 'along'}`, x0: X0 - player.hx - 0.5, y0: Y0, th: 0, vx: V, vy: 0, w: 0, T: 0.6,
      pieces: [['coral', X0, Y0, ang], ['coral', X0 + 0.16, Y0, ang]] }));
    // against the field wall: driven into the long wall (y = 0) at full speed with a coral between
    for (const [kind, ang] of kinds) out.runs.push(run({ name: `into the wall ${kind}`, x0: X0, y0: 0.9 + player.hy, th: Math.PI / 2, vx: 0, vy: -V, w: 0, T: 0.6,
      pieces: [[kind === 'diag' || kind === 'across' || kind === 'along' ? 'coral' : kind, X0, 0.02 + (kind === 'algae' ? ALGAE_R : CORAL_R) + 0.01, ang]] }));
    for (const [kind, ang] of kinds) out.runs.push(run({ name: `into the wall spinning ${kind}`, x0: X0, y0: 0.9 + player.hy, th: Math.PI / 2, vx: 0, vy: -V, w: WR, T: 0.6,
      pieces: [[kind === 'diag' || kind === 'across' || kind === 'along' ? 'coral' : kind, X0, 0.02 + (kind === 'algae' ? ALGAE_R : CORAL_R) + 0.01, ang]] }));
    // coming down onto the robot: dropped from 0.7 m and 1.2 m on a robot standing still, driving and spinning; thrown in at bumper height
    for (const z of [0.7, 1.2]) for (const [vx, w] of [[0, 0], [2, 0], [0, WR]]) for (const kind of ['coral', 'algae'])
      out.runs.push(run({ name: `dropped ${kind} from ${z} m, robot v${vx} w${w ? 'spin' : '0'}`, x0: X0, y0: Y0, th: 0, vx, vy: 0, w, T: 1.0, pieces: [[kind, X0 + 0.05, Y0 + 0.05, Math.PI / 2, { st: 'air', z }]] }));
    for (const z of [0.1, 0.3, 0.45]) out.runs.push(run({ name: `thrown coral at ${z} m`, x0: X0, y0: Y0, th: 0, vx: 0, vy: 0, w: 0, T: 0.6, pieces: [['coral', X0 + 1.0, Y0, Math.PI / 2, { st: 'air', z, vx: -6 }]] }));
    // a dropped coral lands on the top and rests there (robot still), then slides off when the robot drives away. Dropped on
    // the rear right quarter of the top, which no part covers on any robot (G13: the mechanism is solid; at the robot's middle
    // 9128's arm hub stands over the frame and holds it 0.25 m up), along the robot
    { empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); H.run(0.05); const pc = Object.assign(mk('coral', X0 - 0.25, Y0 - 0.25, 0), { st: 'air', z: 1.0 }); P.push(pc); reefPiecesDirty();
      H.run(1.0); const rest = { z: +pc.z.toFixed(3), st: pc.st, want: +(top() + CORAL_R).toFixed(3) }; for (let i = 0; i < 4000 * 1.5; i++) { player.vx = 3; player.vy = 0; player.w = 0; __sim.step(); } H.still(); H.run(0.5);
      out.rest = { rest, end: { z: +pc.z.toFixed(3), st: pc.st, behind: +(player.x - pc.x).toFixed(2) }, kept: P.includes(pc) }; }
    // a CORAL STATION dropping coral onto the robot parked under its chute (back to it, Intake off) for 8 s
    { empty(); const s = REEFP.stations.find(s => s.al === 'blue'); for (const t of REEFP.stations) t.tm = 2.9; REEFP.pool.blue = 20;
      const before = P.length; let pen = -1, inside = 0, rt = REEFP.t; player.x = s.x + s.ix * (player.hx + 0.15); player.y = s.y + s.iy * (player.hx + 0.15); player.th = Math.atan2(-s.iy, -s.ix); H.still();
      for (let i = 0; i < 4000 * 8; i++) { player.vx = player.vy = player.w = 0; __sim.step(); if (REEFP.t === rt) continue; rt = REEFP.t; for (let j = before; j < P.length; j++) { const p = P[j]; if (p.st === 'held') continue; const d = depth(p); pen = Math.max(pen, d.pen); if (d.inside) inside++; } }
      out.runs.push({ name: 'parked under a CORAL STATION chute', pen: +pen.toFixed(4), inside, steps: 2000, worst: { dropped: P.length - before } }); }
    // the start layout: driven at 4.5 m/s (and spinning) through the CORAL MARKS (upright CORAL with an ALGAE on top)
    { const orig = snap; for (const [k, w] of [[0, 0], [2, WR]]) { P.length = 0; for (const q of orig) P.push(Object.assign({}, q)); for (const p of P) if (p.st === 'perch') p.on = P.find(c => c.t === 'coral' && c.st === 'stand' && c.x === p.x && c.y === p.y); reefSSForget(); reefSSReset(); reefPiecesDirty();
      const m = P.filter(p => p.t === 'coral' && p.st === 'stand')[k]; player.x = m.x - player.hx - 0.6; player.y = m.y + 0.05; player.th = 0; H.still(); H.run(0.02);
      let pen = -1, inside = 0, rt = REEFP.t; const ps = P.filter(p => p.st === 'stand' || p.st === 'perch');
      for (let i = 0; i < 4000 * 0.8; i++) { player.vx = 4.5; player.vy = 0; player.w = w; __sim.step(); if (REEFP.t === rt) continue; rt = REEFP.t; for (const p of ps) { if (p.st === 'held' || !P.includes(p)) continue; const d = depth(p); pen = Math.max(pen, d.pen); if (d.inside) inside++; } }
      out.runs.push({ name: `through a CORAL MARK ${w ? 'spinning' : ''}`, pen: +pen.toFixed(4), inside, steps: 200, worst: { mark: k } }); } }
    // full-speed drive (the real drive, full stick) square into a blue REEF face, nothing ahead, an ALGAE or a CORAL ahead of the
    // bumper (centred and 15 cm off): the robot's largest yaw rate and its hardest deceleration (over 4 ms), how close it got
    { const at = (lx, ly) => { empty(); player.x = 6.2; player.y = 2.0; player.th = 0; H.still(); window.__ap = () => ({ lx, ly, rx: 0 }); H.run(0.3); const d = [player.x - 6.2, player.y - 2.0]; window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.still(); H.run(0.3); return d; };
      const a = at(1, 0), b2 = at(0, 1), det = a[0] * b2[1] - a[1] * b2[0];
      const stickFor = (dx, dy) => { let lx = (dx * b2[1] - dy * b2[0]) / det, ly = (a[0] * dy - a[1] * dx) / det; const n = Math.hypot(lx, ly); return { lx: lx / n, ly: ly / n }; };
      const T = REEF.vol.trough.find(t => t.al === 'blue'), tx = -T.ny, ty = T.nx; out.reef = [];
      for (const [what, off] of [['nothing', 0], ['algae', 0], ['algae', 0.15], ['coral', 0], ['coral', 0.15], ['coral along', 0]]) {
        empty(); player.x = T.cx + T.nx * 2.4; player.y = T.cy + T.ny * 2.4; player.th = Math.atan2(-T.ny, -T.nx); H.still(); H.run(0.05);
        if (what !== 'nothing') { const alg = what === 'algae', r = alg ? ALGAE_R : CORAL_R, x = T.cx + T.nx * 0.9 + tx * off, y = T.cy + T.ny * 0.9 + ty * off;
          P.push(mk(alg ? 'algae' : 'coral', x, y, what === 'coral along' ? Math.atan2(T.ny, T.nx) : Math.atan2(ty, tx))); reefPiecesDirty(); }
        const s = stickFor(-T.nx, -T.ny); window.__ap = () => ({ lx: s.lx, ly: s.ly, rx: 0 });
        // the piece's part is measured while the robot is still clear of the REEF itself (where the run with nothing ahead first
        // stopped hard, + 3 cm; d is the robot's nearest corner's distance, so a yawed robot counts from its corner): what the bumper hitting the REEF does is the field's contact, not the piece's
        const clear = out.reef.length ? out.reef[0].contact + 0.03 : -9;
        let wMax = 0, wAll = 0, dec = 0, decAll = 0, vMax = 0, prev = 0, dmin = 9, contact = null, reached = false, wAt = null; for (let i = 0; i < 4000 * 1.4; i++) { __sim.step(); const v = -(player.vx * T.nx + player.vy * T.ny), yr = player.th - Math.atan2(-T.ny, -T.nx), d = (player.x - T.cx) * T.nx + (player.y - T.cy) * T.ny - player.hx * Math.abs(Math.cos(yr)) - player.hy * Math.abs(Math.sin(yr)) + player.hx; if (d <= clear) reached = true; const before = !reached;   // (once there, a rebound off the REEF is still the field's)
          vMax = Math.max(vMax, v); wAll = Math.max(wAll, Math.abs(player.w)); if (before && Math.abs(player.w) > wMax) { wMax = Math.abs(player.w); wAt = [+d.toFixed(3), +(i / 4000).toFixed(3), REEF_PINNED.length / 4]; }
          if (i % 16 === 0) { if (i) { const a = (prev - v) / 0.004; decAll = Math.max(decAll, a); if (contact === null && a > 200) contact = +d.toFixed(3); if (before) dec = Math.max(dec, a); } prev = v; } dmin = Math.min(dmin, d); }
        window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); H.still();
        out.reef.push({ what, off, vMax: +vMax.toFixed(2), wMax: +wMax.toFixed(3), wAt, dec: +dec.toFixed(0), closest: +dmin.toFixed(3), contact, wholeRun: { wMax: +wAll.toFixed(3), dec: +decAll.toFixed(0) } }); }
      window.__ap = null; }
    // G12: support on the top needs the piece's centre over the footprint: an ALGAE dropped with its centre 5 cm past the
    // right bumper, in the rear half (its ball over the top; G13: 2910's wrist stands over the front bumper at stow and holds a
    // ball there, so not the front) does not stay on the edge, it ends on the carpet beside it; an ALGAE thrown at the
    // robot's side with its bottom 2 cm under the top (a robot top a piece could reach within the old 3 cm tolerance) is not
    // lifted onto the top, it bounces off the side
    { empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); H.run(0.05); const pa = Object.assign(mk('algae', X0 - 0.25, Y0 - player.hy - 0.05, 0), { st: 'air', z: 1.0 }); P.push(pa); reefPiecesDirty();
      let maxRest = 0, rt = REEFP.t; for (let i = 0; i < 4000 * 1.5; i++) { __sim.step(); if (REEFP.t === rt) continue; rt = REEFP.t; if (Math.abs(pa.z - (top() + ALGAE_R)) < 1e-9) maxRest++; }
      out.edge = { z: +pa.z.toFixed(3), st: pa.st, ahead: +(player.y - player.hy - pa.y).toFixed(3), restSteps: maxRest };
      empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); H.run(0.05); const z0 = top() - 0.02 + ALGAE_R, pt = Object.assign(mk('algae', X0, Y0 + player.hy + ALGAE_R + 0.03, 0), { st: 'air', z: z0, vy: -4 }); P.push(pt); reefPiecesDirty();
      let zMax = z0; for (let i = 0; i < 4000 * 0.1; i++) { __sim.step(); zMax = Math.max(zMax, pt.z); }
      out.side = { z0: +z0.toFixed(4), zMax: +zMax.toFixed(4), vy: +pt.vy.toFixed(2), off: +(pt.y - player.y - player.hy).toFixed(3) }; }
    // G11: two robots with their own body heights (2910 0.476 m, 9128 0.40 m) in one field (split screen, the pieces' step
    // run directly with both drivers' contexts; their superstructures not stepped): a coral dropped on each lands on that
    // robot's own top
    { empty(); const P1 = ROBOTS['2910r'], P2 = ROBOTS['9128r'], hOf = Q => { const s = RP; RP = Q; const h = bodyHeight(); RP = s; return h; };
      const b1 = player, b2 = makeBot(true); sizeBot(b2); placeBot(b1, X0, Y0, 0); H.still(); b2.x = X0; b2.y = Y0 + 2.0; b2.th = 0; b2.vx = b2.vy = b2.w = 0;
      const c1 = Object.assign(mk('coral', b1.x, b1.y, Math.PI / 2), { st: 'air', z: 0.9 }), c2 = Object.assign(mk('coral', b2.x, b2.y, Math.PI / 2), { st: 'air', z: 0.9 }); P.push(c1, c2); reefPiecesDirty();
      const sp = SPLIT, ss = window.reefSSPhysAll; SPLIT = { c: [{ player: b1, RP: P1 }, { player: b2, RP: P2 }] }; window.reefSSPhysAll = () => { REEF_IBOTS.length = 0; };
      let tops; try { tops = [reefBotTop(b1), reefBotTop(b2)]; for (let i = 0; i < 250; i++) reefStep(0.004); } finally { SPLIT = sp; window.reefSSPhysAll = ss; }
      out.two = { h: [hOf(P1), hOf(P2)], tops, z: [+(c1.z - CORAL_R).toFixed(4), +(c2.z - CORAL_R).toFixed(4)], st: [c1.st, c2.st], def: reefBotTop(defender) }; H.still(); }
    out.respawns = respawns; return out; });
  await page.close();
}
const ALGAE_GIVE = 0.08 + 0.02;   // an ALGAE pinned against a wall gives up to 8 cm (ALGAE_PIN_SQ, G8) before the robot is held off
const TOL = 0.035;   // the robot moves up to 2 cm between two piece steps (5 m/s, 250 Hz); a contact this deep is the bumper's give, not a pass-through
for (const k in R) { const F = R[k].reef, base = F[0]; console.log(k, 'reef approach', JSON.stringify(F));
  for (const r of F.slice(1)) ok(r.vMax > 3 && r.wMax <= 1.0 && r.dec <= base.wholeRun.dec * 1.1, `${k}: full speed into the REEF with ${r.what} ahead (off ${r.off} m): no yaw over 1 rad/s, no harsher stop than the bumper on the REEF ${JSON.stringify(r)} (bumper alone: ${JSON.stringify(base)})`); }
for (const k in R) { const r = R[k].rest; ok(Math.abs(r.rest.z - r.rest.want) < 0.01 && r.rest.st === 'air' && r.end.z < 0.07 && r.end.st === 'floor' && r.end.behind > 0.3, `${k}: a coral dropped on the robot rests on its top, then slides off when it drives away ${JSON.stringify(r)}`); }
for (const k in R) { const e = R[k].edge, s = R[k].side, t = R[k].two; console.log(k, "top", JSON.stringify({ edge: e, side: s, two: t }));
  ok(e.restSteps === 0 && e.st === 'floor' && Math.abs(e.z - 0.2032) < 0.01 && e.ahead > 0, `${k}: an algae dropped with its centre past the bumper does not rest on the edge of the top (G12) ${JSON.stringify(e)}`);
  ok(s.zMax <= s.z0 + 1e-6 && s.vy > 0 && s.off > 0, `${k}: an algae thrown at the side 2 cm under the top bounces off, not lifted onto the top (G12) ${JSON.stringify(s)}`);
  ok(Math.abs(t.h[0] - 0.476) < 1e-6 && Math.abs(t.h[1] - 0.40) < 1e-6 && t.tops.every((v, i) => Math.abs(v - t.h[i]) < 1e-9) && t.z.every((v, i) => Math.abs(v - t.h[i]) < 1e-3) && t.st.every(x => x === 'air') && t.def === 0.5,
    `${k}: two robots, each piece lands on its own robot's top (2910 0.476 m, 9128 0.40 m; G11) ${JSON.stringify(t)}`); }
for (const k in R) { const o = R[k]; const bad = o.runs.filter(r => r.inside > 0 || r.pen > (/into the wall.*algae/.test(r.name) ? ALGAE_GIVE : TOL));
  console.log(k, 'runs', o.runs.length, 'worst pen', Math.max(...o.runs.map(r => r.pen)).toFixed(4), 'inside runs', o.runs.filter(r => r.inside > 0).length, 'respawns', o.respawns);
  for (const r of bad) ok(false, `${k} ${r.name}: a piece got inside the robot (centre inside ${r.inside} steps, depth ${r.pen} m) ${JSON.stringify(r.worst)}`); }
report(Object.fromEntries(Object.entries(R).map(([k, o]) => [k, { hx: o.hx, hy: o.hy, top: o.top, worst: o.runs.reduce((a, r) => r.pen > a.pen ? r : a, { pen: -1 }) }])), fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
