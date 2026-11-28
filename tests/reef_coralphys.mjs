// REEFSCAPE coral scoring physics (SP1-SP3, ?game=reefscape):
//  - L1 everywhere on the trough (luq: "any coral placed anywhere on the trough, including the red or blue part, should
//    count as an L1"): a coral dropped onto each of the 12 troughs at the front lip, the bottom, the back, the base top
//    ring, near both ends, lying along / across / diagonally, and on the clear coral catchers over the alliance-coloured
//    top, comes to rest and scores L1 for that REEF; coral stacked on trough coral (two and three high) score L1; coral on
//    the carpet beside the REEF (lying along it, end against it, at a corner) and a coral resting on a branch do not.
//  - branches by physics (luq: "coral shouldn't automatically go from the end effector to the pole"): placements from
//    2910 and 9128 score with no position jump over 2 cm (past what its velocity carries it) in any 250 Hz step from
//    release to score; a coral dropped
//    crosswise onto a branch tip does not score on the branch; one lined up on the tip slides on and scores.
//  - cost of the branch contact per call.
//   node tests/reef_coralphys.mjs <dist>
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const R = {};
// ---------------- trough ----------------
{ const page = await openPage(browser, '?game=reefscape', {}, errs);
  R.trough = await page.evaluate(() => {
    const H = window.__R, P = REEFP.pieces, V = REEF.vol, out = {};
    REEFP.stations.forEach(s => s.tm = -1e9); player.x = 1.0; player.y = 1.0; player.th = 0; H.still();
    // offsets of a coral's lower end and centre off a branch pipe's axis (m)
    const offs = (c, br) => { const d = br.dir, t = br.tip, h = CORAL_LEN / 2; let u = [c.ax, c.ay, c.az]; if (u[0] * d[0] + u[1] * d[1] + u[2] * d[2] < 0) u = u.map(v => -v);
      const r = q => { const w = [q[0] - t[0], q[1] - t[1], q[2] - t[2]], s = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; return Math.hypot(w[0] - s * d[0], w[1] - s * d[1], w[2] - s * d[2]); };
      return [r([c.x - u[0] * h, c.y - u[1] * h, c.z - u[2] * h]), r([c.x, c.y, c.z])].map(v => +v.toFixed(4)); };
    // spot: [name, depth inside the front top edge (m), place along the face from its centre (m), lying: along|across|diag]
    const spots = [['front lip', 0.03, 0, 'along'], ['trough bottom', 0.10, 0, 'along'], ['trough back', 0.20, 0, 'along'], ['base top ring', 0.27, 0, 'along'],
      ['left end', 0.08, -0.40, 'along'], ['right end', 0.08, 0.40, 'along'], ['across, left', 0.12, -0.32, 'across'], ['diagonal, right', 0.12, 0.32, 'diag'],
      ['coloured top (catcher)', 0.42, 0, 'along'], ['coloured top, across', 0.50, 0, 'across'], ['coloured top, deep', 0.62, 0.05, 'diag'],
      // under the branches (SP4: the field map reads the pipe there): across and diagonal under each branch column, both sides of the face
      ['under left branch, across', 0.10, -0.164, 'across'], ['under right branch, across', 0.10, 0.164, 'across'], ['under left branch, diagonal', 0.18, -0.164, 'diag'], ['under right branch, diagonal', 0.18, 0.164, 'diag'],
      ['under left branch, along', 0.06, -0.164, 'along'], ['under right branch, across, deep', 0.22, 0.164, 'across']];
    const T = V.trough, rows = [];
    const put = (Tr, dep, u, ly, lift = 0.02) => { const tx = -Tr.ny, ty = Tr.nx, x = Tr.cx - Tr.nx * dep + tx * u, y = Tr.cy - Tr.ny * dep + ty * u;
      let ax = ly === 'along' ? tx : ly === 'across' ? Tr.nx : (tx + Tr.nx) / Math.SQRT2, ay = ly === 'along' ? ty : ly === 'across' ? Tr.ny : (ty + Tr.ny) / Math.SQRT2;
      const e = CORAL_LEN / 2 - CORAL_R, top = Math.max(reefBaseAt(x, y), reefBaseAt(x + ax * e, y + ay * e), reefBaseAt(x - ax * e, y - ay * e), 0);   // dropped from just above the highest surface under it (the base, not a branch over it)
      const c = { t: 'coral', st: 'air', x, y, z: top + CORAL_R + lift, vx: 0, vy: 0, vz: 0, ax, ay, az: 0, roll: 0 }; P.push(c); reefPiecesDirty(); return c; };
    const clear = n0 => { P.length = n0; reefPiecesDirty(); };
    for (const [name, dep, u, ly] of spots) { const n0 = P.length, cs = T.map(Tr => put(Tr, dep, u, ly)); H.run(2);
      rows.push({ spot: name, dep, u, ly, n: cs.length, L1: cs.filter((c, k) => c.st === 'scored' && c.sc && c.sc.k === 'L1' && c.sc.al === T[k].al).length,
        miss: cs.map((c, k) => c.st === 'scored' && c.sc && c.sc.k === 'L1' ? null : { tr: T[k].al + T[k].face, st: c.st, z: +c.z.toFixed(3), v: +Math.hypot(c.vx, c.vy, c.vz).toFixed(3) }).filter(Boolean),
        zs: [Math.min(...cs.map(c => c.z)), Math.max(...cs.map(c => c.z))].map(z => +z.toFixed(3)) });
      clear(n0); }
    out.rows = rows;
    // stacked: one in the trough, one dropped on it, a third on that (blue face 2, red face 4)
    out.stack = [];
    for (const Tr of [T.find(t => t.al === 'blue' && t.face === 2), T.find(t => t.al === 'red' && t.face === 4)]) { const n0 = P.length;
      const a = put(Tr, 0.12, 0, 'along'); H.run(1.5); const b = { t: 'coral', st: 'air', x: a.x, y: a.y, z: a.z + 0.16, vx: 0, vy: 0, vz: 0, ax: a.ax, ay: a.ay, az: 0, roll: 0 }; P.push(b); H.run(2);
      const c = { t: 'coral', st: 'air', x: b.x, y: b.y, z: b.z + 0.16, vx: 0, vy: 0, vz: 0, ax: -a.ay, ay: a.ax, az: 0, roll: 0 }; P.push(c); H.run(2);
      out.stack.push({ tr: Tr.al + Tr.face, layers: [a, b, c].map(q => ({ st: q.st, k: q.sc && q.sc.k, al: q.sc && q.sc.al, z: +q.z.toFixed(3) })) }); clear(n0); }
    // not L1: the carpet beside the REEF (along it, end against the bumper, at a corner), and a coral resting on a branch
    out.carpet = [];
    for (const Tr of [T[0], T[3], T[7], T[10]]) for (const [dep, u, ly] of [[-0.12, 0, 'along'], [-0.2, 0.2, 'across'], [-0.08, 0.55, 'diag']]) { const n0 = P.length, c = put(Tr, dep, u, ly); H.run(2);
      out.carpet.push({ tr: Tr.al + Tr.face, dep, u, ly, st: c.st, k: c.sc && c.sc.k, z: +c.z.toFixed(3) }); clear(n0); }
    { const n0 = P.length, br = V.br.find(b => b.al === 'blue' && b.letter === 'C' && b.lvl === 2), d = br.dir, h = CORAL_LEN / 2;   // C L2: its low algae blocks it, so the coral stays on the branch unscored
      const c = { t: 'coral', st: 'air', x: br.tip[0] + d[0] * (h + 0.02), y: br.tip[1] + d[1] * (h + 0.02), z: br.tip[2] + d[2] * (h + 0.02), vx: 0, vy: 0, vz: 0, ax: d[0], ay: d[1], az: d[2], roll: 0 }; P.push(c); H.run(3); reefScoreSlow();
      out.onBranch = { st: c.st, k: c.sc && c.sc.k, bt: c.bt, z: +c.z.toFixed(3), v: +Math.hypot(c.vx, c.vy, c.vz).toFixed(4), offs: offs(c, br) };
      // SP8: resting there, it asks for no redraw (reefPiecesDirty) while it does not move
      { let nd = 0; const od = window.reefPiecesDirty; window.reefPiecesDirty = () => { nd++; od(); }; H.run(1); window.reefPiecesDirty = od; out.onBranch.dirty = nd; }
      // SP9: the robot driven into the face under it for 1.5 s: robots do not push a coral on a pipe (it stays on, the pipe in its bore)
      H.flush('blue', 'C'); window.__ap = () => ({ lx: 0, ly: -1, rx: 0 }); H.run(1.5); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 }); player.x = 1.0; player.y = 1.0; H.still(); H.run(0.2);
      out.pushed = { st: c.st, bt: c.bt, offs: offs(c, br) };
      // the same coral taken off the branch and dropped into the trough below it: it scores L1 (it was on a branch before)
      const Tr = T.find(t => t.al === 'blue' && t.face === br.face); Object.assign(c, { st: 'air', x: Tr.cx - Tr.nx * 0.12, y: Tr.cy - Tr.ny * 0.12, z: 0.56, vx: 0, vy: 0, vz: 0, ax: -Tr.ny, ay: Tr.nx, az: 0 }); H.run(2);
      out.offBranch = { st: c.st, k: c.sc && c.sc.k, z: +c.z.toFixed(3) }; clear(n0); }
    // SP6: a coral lying across a branch tip, centred on it and 2 / 4 cm off along the coral, rolls off the cap (no balancing), on K L2 and A L4
    out.tips = [];
    for (const [al, lt, lv] of [['blue', 'K', 2], ['red', 'A', 4]]) for (const off of [0, 0.02, 0.04]) { const n0 = P.length, br = V.br.find(b => b.al === al && b.letter === lt && b.lvl === lv), t = br.tip;
      let cx = -br.dir[1], cy = br.dir[0]; const n = Math.hypot(cx, cy); if (n < 1e-3) { cx = 1; cy = 0; } else { cx /= n; cy /= n; }   // across the branch (L4: any level direction)
      const c = { t: 'coral', st: 'air', x: t[0] + cx * off, y: t[1] + cy * off, z: t[2] + CORAL_R + 0.005, vx: 0, vy: 0, vz: 0, ax: cx, ay: cy, az: 0, roll: 0 }; P.push(c); H.run(2);
      out.tips.push({ br: al + lt + lv, off, st: c.st, k: c.sc && c.sc.k, bt: c.bt, z: +c.z.toFixed(3), v: +Math.hypot(c.vx, c.vy, c.vz).toFixed(3) }); clear(n0); }
    // SP7: L1 by touch, judged on placed coral at rest (reefScoreSlow directly): (i) held up 2 cm over the trough beside an L1 coral, touching it from the side: no;
    // (ii) resting on an L1 coral from above, partly: yes; (iii) held up (st 'air') with one end down on the trough: yes; (iv) outside the REEF, touching an L1 coral from above: no
    { const n0 = P.length, Tr = T.find(t => t.al === 'blue' && t.face === 0), tx = -Tr.ny, ty = Tr.nx, q = put(Tr, 0.12, 0, 'along'); H.run(1.5);
      const judge = (x, y, z, ax, ay) => { const c = { t: 'coral', st: 'air', x, y, z, vx: 0, vy: 0, vz: 0, ax, ay, az: 0, roll: 0 }; P.push(c); reefScoreSlow(); const r = c.st === 'scored' ? c.sc.k : c.st; P.pop(); return r; };
      out.touch = { q: q.st + ':' + (q.sc && q.sc.k),
        side: judge(q.x + tx * 0.30, q.y + ty * 0.30, q.z + 0.02, tx, ty),
        above: judge(q.x + tx * 0.06, q.y + ty * 0.06, q.z + 0.09, tx, ty),
        endDown: (() => { const x = Tr.cx - Tr.nx * 0.10 + tx * 0.3, y = Tr.cy - Tr.ny * 0.10 + ty * 0.3, e = CORAL_LEN / 2 - CORAL_R; return judge(x, y, reefBaseAt(x + tx * e, y + ty * e) + CORAL_R + 0.005, tx, ty); })(),
        outside: judge(Tr.cx + Tr.nx * 0.12, Tr.cy + Tr.ny * 0.12, q.z + 0.1, Tr.nx, Tr.ny) };
      // (iv) placed so its inner end is over the L1 coral's outer end: the L1 coral lies along the face, so put a radial L1 coral first
      const q2 = put(Tr, 0.12, 0.3, 'across'); H.run(1.5); const e = CORAL_LEN / 2 - CORAL_R;
      out.touch.outside = judge(q2.x + Tr.nx * 0.24, q2.y + Tr.ny * 0.24, q2.z + 0.1, Tr.nx, Tr.ny); out.touch.q2 = q2.st + ':' + (q2.sc && q2.sc.k);
      clear(n0); }
    // cost of the branch contact (per call): a coral sliding on a branch, one in the air beside a branch, one far away
    { const br = V.br.find(b => b.al === 'red' && b.letter === 'A' && b.lvl === 3), d = br.dir, h = CORAL_LEN / 2, mk = (x, y, z, a) => ({ t: 'coral', st: 'air', x, y, z, vx: 0, vy: 0, vz: 0, ax: a[0], ay: a[1], az: a[2], roll: 0 });
      const on = mk(br.tip[0] - d[0] * 0.02, br.tip[1] - d[1] * 0.02, br.tip[2] - d[2] * 0.02, d), side = mk(br.tip[0] + 0.25, br.tip[1], br.tip[2] + 0.1, [0, 1, 0]), far = mk(8, 4, 1.0, [1, 0, 0]);
      const cost = (q, n = 20000) => { const s = { ...q }; let t0 = performance.now(); for (let k = 0; k < n; k++) { Object.assign(q, s); reefCoralBranch(q, 0, 0.004); } return +((performance.now() - t0) / n * 1000).toFixed(3); };
      out.costUs = { onBranch: cost(on), besideBranch: cost(side), far: cost(far) }; }
    return out; });
  await page.close(); }
const TR = R.trough;
for (const r of TR.rows) ok(r.L1 === r.n, `trough, ${r.spot} (${r.ly}): ${r.L1}/${r.n} troughs score L1 ${JSON.stringify(r.miss)}`);
for (const s of TR.stack) ok(s.layers.every(l => l.st === 'scored' && l.k === 'L1') && s.layers[1].z > s.layers[0].z + 0.05 && s.layers[2].z > s.layers[1].z + 0.05, `stacked coral on trough ${s.tr} score L1 ${JSON.stringify(s.layers)}`);
for (const c of TR.carpet) ok(c.k !== 'L1' && c.z < 0.2, `carpet beside the REEF does not score L1 ${JSON.stringify(c)}`);
ok(TR.onBranch.k !== 'L1' && TR.onBranch.st !== 'scored' && TR.onBranch.bt >= 0, 'a coral resting on a (blocked) branch is not L1 ' + JSON.stringify(TR.onBranch));
ok(TR.onBranch.dirty === 0, 'a coral resting on a blocked branch asks for no redraw while still ' + JSON.stringify(TR.onBranch));
ok(TR.onBranch.offs.every(v => v <= 0.0315), 'the coral resting on the branch has the pipe in its bore ' + JSON.stringify(TR.onBranch.offs));
ok(TR.pushed.st === 'air' && TR.pushed.bt >= 0 && TR.pushed.offs.every(v => v <= 0.0315), 'a robot driven into the face does not push a coral off or through its pipe ' + JSON.stringify(TR.pushed));
for (const r of TR.tips) ok(r.st !== 'air' && r.k !== 'br', 'a coral lying across a branch tip rolls off it (no balancing, no branch score) ' + JSON.stringify(r));
ok(TR.touch.q === 'scored:L1' && TR.touch.q2 === 'scored:L1', 'L1 coral for the touch checks ' + JSON.stringify(TR.touch));
ok(TR.touch.side !== 'L1', 'a coral held up beside an L1 coral, touching it only from the side, is not L1 ' + JSON.stringify(TR.touch));
ok(TR.touch.above === 'L1', 'a coral resting partly on an L1 coral is L1 ' + JSON.stringify(TR.touch));
ok(TR.touch.endDown === 'L1', 'a coral held up (air) with one end down on the trough is L1 ' + JSON.stringify(TR.touch));
ok(TR.touch.outside !== 'L1', 'a coral outside the REEF touching an L1 coral from above is not L1 ' + JSON.stringify(TR.touch));
ok(TR.offBranch.st === 'scored' && TR.offBranch.k === 'L1', 'a coral that was on a branch, then dropped into the trough, scores L1 ' + JSON.stringify(TR.offBranch));
ok(TR.costUs.onBranch < 20 && TR.costUs.besideBranch < 20 && TR.costUs.far < 2, 'branch contact cost per call (us) ' + JSON.stringify(TR.costUs));
// ---------------- branches from the robots ----------------
// [branch letter, rear, level, gap from the face (m; 0: the auto-align standoff, reefAlignGap)], each on its own branch
for (const [key, cases] of [['2910r', [['C', false, 2, 0], ['D', false, 3, 0], ['G', false, 4, 0], ['E', true, 2, 0], ['F', true, 3, 0], ['H', true, 4, 0], ['I', true, 4, 0.16]]],
  ['9128r', [['E', true, 2, 0], ['F', true, 3, 0], ['G', true, 4, 0], ['C', false, 2, 0], ['D', false, 3, 0], ['H', false, 4, 0]]]]) {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: key }, errs);
  R[key] = await page.evaluate(cases => {
    const H = window.__R, B = H.B, P = REEFP.pieces, V = REEF.vol, res = [];
    REEFP.stations.forEach(s => s.tm = -1e9);
    for (const p of P) if (p.t === 'algae' && p.st === 'reef') Object.assign(p, { st: 'floor', x: 0.8, y: 0.6, z: ALGAE_R, vx: 0, vy: 0, vz: 0 });
    for (const [letter, back, l, off] of cases) {
      // as reef_autoalign 7c: the level raised 0.6 m out (the arm would hit the REEF), then the robot put at the gap, centred on the branch
      const gg = off || reefAlignGap(RP.ss, 'l' + l + (back ? 'B' : 'F'), l);
      H.stow(); const fl = H.flush('blue', letter, back), fc = Math.cos(fl.th), fs = Math.sin(fl.th), kk = back ? 1 : -1, m = gg - 0.01;
      placeBot(player, fl.x + kk * fc * 0.6, fl.y + kk * fs * 0.6, fl.th); H.still(); const ci = reefGive('coral'), p = P[ci]; H.press(B['L' + l]); const ready = H.waitU(4);
      placeBot(player, fl.x + kk * fc * m, fl.y + kk * fs * m, fl.th); H.still(); H.run(0.1);
      window.__forceShoot = true; let free = false, t = 0, jump = 0, px = p.x, py = p.y, pz = p.z, pvx = 0, pvy = 0, pvz = 0;
      // a jump: a move in one 250 Hz step past what the velocity it had carries it (RA39: 9128 lets go on the way down, so a
      // coral can leave at the gripper's speed plus the rollers', over 5 m/s, and travel more than 2 cm a step without a snap)
      for (let i = 0; i < 4000 * 2 && p.st !== 'scored'; i++) { if (i === 160) window.__forceShoot = false; __sim.step(); if (i % 16 !== 15) continue;
        if (p.st !== 'held') { jump = Math.max(jump, Math.hypot(p.x - px - pvx * 0.004, p.y - py - pvy * 0.004, p.z - pz - pvz * 0.004)); free = true; t += 0.004; }   // from the last held step (the hold pose at release) on
        px = p.x; py = p.y; pz = p.z; pvx = p.vx; pvy = p.vy; pvz = p.vz; }
      window.__forceShoot = false;
      const b = p.sc && p.sc.k === 'br' ? V.br[p.sc.bi] : null, s = b && b.seat, d = b && b.dir, o = s ? [p.x - s[0], p.y - s[1], p.z - s[2]] : null, al = o ? o[0] * d[0] + o[1] * d[1] + o[2] * d[2] : null;
      res.push({ side: back ? 'back' : 'front', letter, l, off: +gg.toFixed(4), ready, st: p.st, sc: p.sc ? p.sc.k + (p.sc.lvl || '') + (p.sc.br || '') : null, settle: +t.toFixed(3), jump: +jump.toFixed(4),
        seatAlong: al === null ? null : +al.toFixed(4), seatRadial: al === null ? null : +Math.hypot(o[0] - al * d[0], o[1] - al * d[1], o[2] - al * d[2]).toFixed(4) });
      if (p.st === 'held') H.stash('hc'); else { Object.assign(p, { st: 'floor', x: 1.0, y: 7.0, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete p.sc; } }
    // drops on a free branch tip (K L2): crosswise with an end on the tip, and lined up with its end on the tip
    { const br = V.br.find(b => b.al === 'blue' && b.letter === 'K' && b.lvl === 2), t = br.tip, d = br.dir, cx = d[1], cy = -d[0], n = Math.hypot(cx, cy) || 1, h = CORAL_LEN / 2;
      H.stow(); player.x = 1.0; player.y = 1.0; H.still();
      const drop = q => { P.push(q); reefPiecesDirty(); let jump = 0, x = q.x, y = q.y, z = q.z, t = 0; for (let i = 0; i < 4000 * 2 && q.st !== 'scored'; i++) { __sim.step(); if (i % 16 !== 15) continue; t += 0.004; jump = Math.max(jump, Math.hypot(q.x - x, q.y - y, q.z - z)); x = q.x; y = q.y; z = q.z; }
        const r = { st: q.st, sc: q.sc ? q.sc.k + (q.sc.lvl || '') + (q.sc.br || '') : null, t: +t.toFixed(3), jump: +jump.toFixed(4) }; Object.assign(q, { st: 'floor', x: 1.2, y: 7, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0 }); delete q.sc; return r; };
      res.push({ drop: 'crosswise', ...drop({ t: 'coral', st: 'air', x: t[0] + cx / n * 0.15, y: t[1] + cy / n * 0.15, z: t[2] + CORAL_R + 0.01, vx: 0, vy: 0, vz: 0, ax: cx / n, ay: cy / n, az: 0, roll: 0 }) });
      res.push({ drop: 'lined up', ...drop({ t: 'coral', st: 'air', x: t[0] + d[0] * (h + 0.01), y: t[1] + d[1] * (h + 0.01), z: t[2] + d[2] * (h + 0.01), vx: 0, vy: 0, vz: 0, ax: d[0], ay: d[1], az: d[2], roll: 0 }) }); }
    return res; }, cases);
  await page.close();
  for (const r of R[key]) {
    if (r.drop === 'crosswise') ok(!(r.sc && r.sc.startsWith('br')) && r.st !== 'air', `${key}: a coral dropped crosswise on a branch tip does not score on the branch and does not stay balanced on it ${JSON.stringify(r)}`);
    else if (r.drop) ok(r.st === 'scored' && r.sc === 'br2K' && r.jump < 0.02, `${key}: a coral lined up on a branch tip slides on and scores, no step over 2 cm ${JSON.stringify(r)}`);
    else ok(r.ready && r.st === 'scored' && r.sc === 'br' + r.l + r.letter && r.jump < 0.02 && r.settle <= 1.0 && Math.abs(r.seatAlong) < 0.008 && r.seatRadial <= 0.031,
      `${key} ${r.side} L${r.l}${r.off ? ' ' + r.off * 100 + ' cm off' : ''}: scores by physics within 1 s, no step over 2 cm, resting at the stop ${JSON.stringify(r)}`); }
}
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
