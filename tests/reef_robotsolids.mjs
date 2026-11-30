// REEFSCAPE pieces against each robot's whole visible body (?game=reefscape; luq 2026-11-29 "the coral still phases
// through" / "Through the robot", G13): the coral capsule (axis segment, radius 0.05715 m) and the algae sphere are measured
// against the robot's solids at their live poses -- the chassis box (bumpers up to the body height), every mechanism link box
// (REEF_MC_LINKS, posed from the joints with reefMCFrames) and 9128's static elevator stage 0 (its CAD mesh above the 0.40 m
// body: two posts and the top crossbar, the numbers repeated here so the test measures the same parts on a build without
// them) -- at every 4000 Hz tick (what a frame can show) and after each 250 Hz piece step. Cases: a coral / algae dropped on
// every link above the frame top at each distinct setpoint, robot still and driving; driving at 2 m/s into a coral lying on
// the carpet at each setpoint (front, back, side) and spinning beside one; 1-4.5 m/s drive-ins from every side, spinning; a
// coral released at L1-L4 front / back falling back onto its own robot; a defender (drive base) squeezing a coral into the
// robot; a coral at the REEF base and a CORAL STATION driven over. Bound: after a piece step a piece is at most 1 cm (CORAL_SQ:
// a piece pinned against a wall or between two robots holds the robot off at 1 cm) into any solid, and between piece steps
// no deeper than that plus how far the robot's fastest point moves in one piece step ((v + w R) 4 ms; pieces move at 250 Hz,
// robots at 4000 Hz). A piece the robot just let go of may leave the gripper it is still in (skipped until 0.25 s after the
// release; then it counts). Intake off throughout.
//   node tests/reef_robotsolids.mjs dist [robots]
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const robots = (process.argv[3] || '9128r,2910r,mk5n').split(','), only = process.argv[4] || '';
const STATIC = { '9128r': [[0.127, 0.159, 0.203, 0.266, 0.40, 0.891], [-0.159, -0.127, 0.203, 0.266, 0.40, 0.891], [-0.171, 0.167, 0.146, 0.331, 0.891, 1.057]] };
const R = {};
for (const key of robots) {
  const page = await openPage(browser, '?game=reefscape', { reefRobot: key }, errs);
  R[key] = await page.evaluate(([STATIC, only]) => {
    const H = window.__R, P = REEFP.pieces, pr = RP.ss, key = RP.key, WR = 4 * Math.PI;
    // ---- the robot's solids (world oriented boxes: centre c, axes u / w / v, half sizes h along them) ----
    const solids = (b, ss, withDef) => { const out = [], c = Math.cos(b.th), s = Math.sin(b.th), top = reefBotTop(b);
      out.push({ n: 'chassis', c: [b.x, b.y, top / 2], u: [c, s, 0], w: [0, 0, 1], v: [-s, c, 0], h: [b.hx, top / 2, b.hy] });
      if (b !== player) return out;
      const lift = ss && ss.climb && ss.climb.lift || 0;
      for (const B of (STATIC[key] || [])) { const cx = (B[0] + B[1]) / 2, cy = (B[2] + B[3]) / 2;
        out.push({ n: 'stage0', c: [b.x + cx * c - cy * s, b.y + cx * s + cy * c, (B[4] + B[5]) / 2 + lift], u: [c, s, 0], w: [0, 0, 1], v: [-s, c, 0], h: [(B[1] - B[0]) / 2, (B[5] - B[4]) / 2, (B[3] - B[2]) / 2] }); }
      if (ss && pr && pr.kin && REEF_MC_LINKS[key]) { const j = ss.j, F = reefMCFrames(pr, j.arm, j.wrist, j.e1 + j.e2, j.fold, {});
        REEF_MC_LINKS[key].forEach((l, i) => { if (l.push && j.fold <= 1) return;   // 9128's deployed intake: its own soft box with the floating roller (reef_9128_intake)
          const f = F[l.f], B = l.b, cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2, cy = (B[4] + B[5]) / 2, X = f[0] + cx * f[2] - cz * f[3], Z = f[1] + cx * f[3] + cz * f[2];
          out.push({ n: l.f + i + (l.ee ? ' (end effector)' : ''), ee: !!l.ee, c: [b.x + X * c - cy * s, b.y + X * s + cy * c, Z + lift], u: [f[2] * c, f[2] * s, f[3]], w: [-f[3] * c, -f[3] * s, f[2]], v: [-s, c, 0], h: [(B[1] - B[0]) / 2, (B[3] - B[2]) / 2, (B[5] - B[4]) / 2] }); }); }
      return out; };
    const loc = (o, p) => { const dx = p[0] - o.c[0], dy = p[1] - o.c[1], dz = p[2] - o.c[2]; return [dx * o.u[0] + dy * o.u[1] + dz * o.u[2], dx * o.w[0] + dy * o.w[1] + dz * o.w[2], dx * o.v[0] + dy * o.v[1] + dz * o.v[2]]; };
    const sd = (q, h) => { const a = Math.abs(q[0]) - h[0], b = Math.abs(q[1]) - h[1], c = Math.abs(q[2]) - h[2], ax = Math.max(a, 0), bx = Math.max(b, 0), cx = Math.max(c, 0), o = Math.sqrt(ax * ax + bx * bx + cx * cx); return o > 0 ? o : Math.max(a, b, c); };
    // how deep piece p is in box o (m; <= 0 clear): the capsule's axis segment's nearest point (ternary search: convex)
    const pen = (o, p) => { if (p.t === 'algae') return ALGAE_R - sd(loc(o, [p.x, p.y, p.z]), o.h);
      const hh = CORAL_LEN / 2 - CORAL_R, A = loc(o, [p.x - p.ax * hh, p.y - p.ay * hh, p.z - p.az * hh]), E = loc(o, [p.x + p.ax * hh, p.y + p.ay * hh, p.z + p.az * hh]);
      const at = t => sd([A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t, A[2] + (E[2] - A[2]) * t], o.h);
      let lo = 0, hi = 1; for (let it = 0; it < 40; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (at(m1) < at(m2)) hi = m2; else lo = m1; }
      return CORAL_R - Math.min(at((lo + hi) / 2), at(0), at(1)); };
    const snap = P.map(p => Object.assign({}, p));
    const empty = () => { P.length = 0; for (const q of snap) P.push(Object.assign({}, q)); for (const p of P) if (p.st !== 'held') p.st = 'scoredHidden'; reefSSForget(); reefSSReset(); reefPiecesDirty(); };
    const mk = (kind, x, y, ang, extra) => { const c = Math.cos(ang), s = Math.sin(ang); let p;
      if (kind === 'algae') p = { t: 'algae', st: 'floor', x, y, z: ALGAE_R, vx: 0, vy: 0, vz: 0, roll: 0, rax: 1, ray: 0 };
      else if (kind === 'stand') p = { t: 'coral', st: 'stand', x, y, z: CORAL_LEN / 2, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 1, roll: 0 };
      else p = { t: 'coral', st: 'floor', x, y, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: c, ay: s, az: 0, roll: 0 };
      return Object.assign(p, extra || {}); };
    // the superstructure held at a setpoint (joints there and still, every tick)
    let forced = null; const force = () => { const ss = RS.ss; if (!forced || !ss) return; const s = pr.sp[forced], j = ss.j, v = ss.v;
      j.arm = s[0]; j.wrist = s[1]; j.e1 = j.e2 = s[2] * REEF_IN / 2; ss.tg.arm = s[0]; ss.tg.wrist = s[1]; ss.tg.ext = s[2] * REEF_IN; v.arm = v.wrist = v.e1 = v.e2 = 0;
      if (pr.fold) { j.fold = pr.draw.intakeUp[forced] ? pr.kin.fold : 0; v.fold = 0; } };
    const Rmax = () => { let m = Math.sqrt(player.hx * player.hx + player.hy * player.hy); for (const o of solids(player, RS.ss)) { const d = Math.sqrt((o.c[0] - player.x) ** 2 + (o.c[1] - player.y) ** 2) + Math.sqrt(o.h[0] ** 2 + o.h[2] ** 2); if (d > m) m = d; } return m; };
    // one run: worst depth over the run's pieces at every tick and after piece steps, and the bound between steps
    const run = o => { empty(); forced = o.pose || null; player.x = o.x0; player.y = o.y0; player.th = o.th; H.still(); force(); H.run(0.05);
      const ps = o.pieces.map(q => { const p = mk(q[0], q[1], q[2], q[3], q[4]); P.push(p); return p; }); reefPiecesDirty(); if (o.after) o.after();
      let tick = { d: -1 }, step = { d: -1 }, rt = REEFP.t, live = false, prevS = null, partMove = 0; const motion = (Math.hypot(o.vx, o.vy) + Math.abs(o.w) * Rmax() + (o.dv || 0)) * 0.004;
      for (let i = 0; i < 4000 * o.T; i++) { player.vx = o.vx; player.vy = o.vy; player.w = o.w; force(); if (o.each) o.each(); __sim.step(); const atStep = REEFP.t !== rt; rt = REEFP.t; if (atStep) { live = true; const S = solids(player, RS.ss); if (prevS) S.forEach((o, k) => { const q = prevS[k]; if (!q || q.n !== o.n) return; const dd = (a, b2) => Math.sqrt((a[0] - b2[0]) ** 2 + (a[1] - b2[1]) ** 2 + (a[2] - b2[2]) ** 2);
          const m = dd(o.c, q.c) + dd(o.u, q.u) * o.h[0] + dd(o.w, q.w) * o.h[1] + dd(o.v, q.v) * o.h[2]; if (m > partMove) partMove = m; }); prevS = S; } if (!live) continue;
        for (const p of ps) { if (!P.includes(p) || p.st === 'held' || p.st === 'scoredHidden' || p.st === 'scored') continue;
          for (const so of solids(player, RS.ss)) { const d = pen(so, p); if (d > tick.d) tick = { d, part: so.n, t: i / 4000, st: p.st }; if (atStep && d > step.d) step = { d, part: so.n, t: i / 4000, st: p.st }; }
          if (o.def) { const d = pen(solids(defender)[0], p); if (d > tick.d) tick = { d, part: 'defender', t: i / 4000 }; if (atStep && d > step.d) step = { d, part: 'defender', t: i / 4000 }; } } }
      forced = null; H.still(); const f = x => +x.toFixed(4); return { name: o.name, tick: f(tick.d), step: f(step.d), part: tick.part, partStep: step.part, at: tick.t, motion: f(Math.max(motion, partMove)) }; };   // between steps: the robot's or its parts' own motion in one piece step, the larger
    const out = { key, top: reefBotTop(player), runs: [] }, X0 = 6.2, Y0 = 2.0;
    const half = th => Math.abs(Math.cos(th)) * player.hx + Math.abs(Math.sin(th)) * player.hy;
    const sides = [['front', 0], ['back', Math.PI], ['left', -Math.PI / 2], ['right', Math.PI / 2], ['corner', Math.PI / 4]];
    const seen = new Set(), poses = pr ? Object.keys(pr.sp).filter(n => { const k = pr.sp[n].join(',') + (pr.draw && pr.draw.intakeUp && pr.draw.intakeUp[n] ? 'u' : ''); if (seen.has(k)) return false; seen.add(k); return true; }) : [null];
    // dropped onto every part above the frame top, at each distinct setpoint (still; and driving 1.5 m/s with the coral along)
    if (!only || only.includes('drop')) for (const pose of poses) { forced = pose; empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); force(); H.run(0.02);
      const top = reefBotTop(player), S = solids(player, RS.ss).filter(o => o.n === 'chassis' || o.c[2] + Math.abs(o.u[2]) * o.h[0] + Math.abs(o.w[2]) * o.h[1] > top + 0.05);
      const ztop = o => o.c[2] + Math.abs(o.u[2]) * o.h[0] + Math.abs(o.w[2]) * o.h[1], zAll = Math.max(...solids(player, RS.ss).map(ztop));
      for (const o of S) { const zt = zAll;
        for (const [vx, ang, kind] of [[0, Math.PI / 2, 'coral'], [1.5, 0, 'coral'], [0, 0, 'algae']])
          out.runs.push(run({ name: `drop ${kind} on ${o.n} at ${pose} v${vx}`, pose, x0: X0, y0: Y0, th: 0, vx, vy: 0, w: 0, T: 1.0, dv: 6,   // dv: falling up to 6 m/s (2.4 cm a step)
            pieces: [[kind, o.c[0], o.c[1], ang, { st: 'air', z: zt + 0.35 + (kind === 'algae' ? ALGAE_R : CORAL_R) }]] })); } }
    // G14: the mechanism lowered onto a coral lying on the carpet: for each setpoint with a part that reaches down to the
    // carpet outside the frame, the coral lies under that part and the joints move there from each setpoint where the part is
    // higher (0.4 s, then held 0.4 s; joint velocities as they move, so the parts' own speed is real); intake off
    if (pr && (!only || only.includes('lower'))) { const J = n => { const s = pr.sp[n]; return [s[0], s[1], s[2] * REEF_IN, pr.fold ? (pr.draw.intakeUp[n] ? pr.kin.fold : 0) : 0]; };
      const setJ = (q, v) => { const ss = RS.ss, j = ss.j; j.arm = q[0]; j.wrist = q[1]; j.e1 = j.e2 = q[2] / 2; j.fold = q[3]; ss.tg.arm = q[0]; ss.tg.wrist = q[1]; ss.tg.ext = q[2];
        ss.v.arm = v[0]; ss.v.wrist = v[1]; ss.v.e1 = ss.v.e2 = v[2] / 2; ss.v.fold = v[3]; };
      const bottom = o => o.c[2] - Math.abs(o.u[2]) * o.h[0] - Math.abs(o.w[2]) * o.h[1];
      const at = n => { forced = n; empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); force(); H.run(0.01); forced = null; return solids(player, RS.ss); };
      for (const B of poses) { const SB = at(B);
        SB.forEach((o, bi) => { if (o.n === 'chassis' || bottom(o) > 2 * CORAL_R + 0.01) return; const dx = o.c[0] - X0, dy = o.c[1] - Y0; if (Math.abs(dx) < player.hx + 0.06 && Math.abs(dy) < player.hy + 0.06) return;
          const froms = poses.filter(A => A !== B && (() => { const SA = at(A); return SA[bi] && SA[bi].n === o.n && bottom(SA[bi]) > 0.2; })()).slice(0, 3);
          for (const A of froms) for (const ang of [Math.PI / 2, 0]) { const qa = J(A), qb = J(B), T = 0.4, v = qb.map((x, k) => (x - qa[k]) / T); let i = 0;
            out.runs.push(run({ name: `lowered ${o.n} from ${A} to ${B} onto a coral ${ang ? 'across' : 'along'}`, x0: X0, y0: Y0, th: 0, vx: 0, vy: 0, w: 0, T: 0.85, dv: 2,
              after: () => { i = 0; setJ(qa, [0, 0, 0, 0]); }, each: () => { const f = Math.min(1, i / (4000 * T)); i++; setJ(qa.map((x, k) => x + (qb[k] - x) * f), f < 1 ? v : [0, 0, 0, 0]); },
              pieces: [['coral', o.c[0], o.c[1], ang]] })); } }); } }
    // G14: a part out past the bumper (the lowered cases' poses) pinning a coral against the field wall: driven at 1.5 m/s
    // facing the wall with the coral at its foot; the part holds the robot off (1 cm squeeze), the coral stays out of it
    if (pr && (!only || only.includes('pin'))) for (const pose of poses) { forced = pose; empty(); player.x = X0; player.y = Y0; player.th = -Math.PI / 2; H.still(); force(); H.run(0.01); forced = null;
      const low = solids(player, RS.ss).filter(o => o.n !== 'chassis' && o.c[2] - Math.abs(o.u[2]) * o.h[0] - Math.abs(o.w[2]) * o.h[1] < 2 * CORAL_R + 0.01 && Y0 - o.c[1] > player.hx + 0.06);
      if (!low.length) continue; const reach = Math.max(...low.map(o => Y0 - o.c[1] + Math.abs(o.u[1]) * o.h[0] + o.h[2] * Math.abs(o.v[1])));
      for (const ang of [0, 0.4]) out.runs.push(run({ name: `wall pinned by ${low[0].n} at ${pose}, coral ${ang ? 'slanted' : 'along the wall'}`, pose, x0: X0, y0: 0.02 + 2 * CORAL_R + reach + 0.25, th: -Math.PI / 2, vx: 0, vy: -1.5, w: 0, T: 1.0,
        pieces: [['coral', X0 + (low[0].c[0] - X0), 0.02 + CORAL_R + 0.005, ang]] })); }

    if (pr && (!only || only.includes('pose'))) for (const pose of poses) { for (const [side, th] of sides.slice(0, 3)) for (const ang of [Math.PI / 2, 0]) out.runs.push(run({ name: `${pose}: drive 2 m/s ${side} into coral ${ang ? 'across' : 'along'}`, pose, x0: X0 - half(th) - 0.7, y0: Y0 + 0.05, th, vx: 2, vy: 0, w: 0, T: 1.0, pieces: [['coral', X0, Y0, ang]] }));
      out.runs.push(run({ name: `${pose}: spin beside coral`, pose, x0: X0, y0: Y0, th: 0, vx: 0, vy: 0, w: WR, T: 0.8, pieces: [['coral', X0 + player.hx + 0.25, Y0, Math.PI / 2]] }));
      out.runs.push(run({ name: `${pose}: spin beside algae`, pose, x0: X0, y0: Y0, th: 0, vx: 0, vy: 0, w: WR, T: 0.8, pieces: [['algae', X0 + player.hx + 0.3, Y0, 0]] })); }
    // drive-ins at 1-4.5 m/s from every side (stow), straight and spinning
    if (!only || only.includes('drive')) for (const V of [1, 2.5, 4.5]) for (const [side, th] of sides) for (const [kind, ang] of [['across', Math.PI / 2], ['along', 0], ['stand', 0]]) for (const w of [0, WR])
      out.runs.push(run({ name: `drive ${V} m/s ${side} ${kind} ${w ? 'spinning' : ''}`, x0: X0 - half(th) - 0.4, y0: Y0 + 0.1, th, vx: V, vy: 0, w, T: Math.min(1.2, 1.4 / V + 0.3), pieces: [[kind === 'stand' ? 'stand' : 'coral', X0, Y0, ang]] }));
    // a defender (drive base) squeezing a coral into the robot
    if (!only || only.includes('def')) for (const [kind, ang] of [['across', Math.PI / 2], ['along', 0], ['stand', 0]]) for (const V of [2, 4]) for (const th of [0, Math.PI / 2]) { const was = defOn; defOn = true; sizeBot(defender);
      out.runs.push(run({ name: `defender at ${V} m/s squeezing a coral ${kind} (robot heading ${th ? 90 : 0})`, def: true, x0: X0, y0: Y0, th, vx: 0, vy: 0, w: 0, T: 1.0, dv: V,
        after: () => { defender.x = X0 + half(th) + 0.24 + defender.hx; defender.y = Y0; defender.th = 0; defender.vx = defender.vy = defender.w = 0; },
        each: () => { defender.vx = -V; defender.vy = 0; defender.w = 0; }, pieces: [[kind === 'stand' ? 'stand' : 'coral', X0 + half(th) + 0.08, Y0, ang]] }));
      defOn = was; defender.x = -50; }
    // a coral lying at the REEF base and at a CORAL STATION, driven over at 1.5 / 3 m/s
    if (!only || only.includes('wall')) { const T = REEF.vol.trough.find(t => t.al === 'blue'), tx = -T.ny, ty = T.nx;
      for (const yaw of [0, Math.PI / 4, Math.PI]) for (const along of [0, 1]) for (const V of [1.5, 3]) out.runs.push(run({ name: `REEF face, coral ${along ? 'along' : 'across'}, yaw ${(yaw * 57.3).toFixed(0)}, ${V} m/s`, x0: T.cx + T.nx * 1.4, y0: T.cy + T.ny * 1.4, th: Math.atan2(-T.ny, -T.nx) + yaw, vx: -T.nx * V, vy: -T.ny * V, w: 0, T: 1.2,
        pieces: [['coral', T.cx + T.nx * 0.08, T.cy + T.ny * 0.08, along ? Math.atan2(T.ny, T.nx) : Math.atan2(ty, tx)]] }));
      const s = REEFP.stations.find(s => s.al === 'blue'); for (const yaw of [0, Math.PI]) for (const V of [1.5, 3]) out.runs.push(run({ name: `CORAL STATION ${yaw ? 'back' : 'front'} first, ${V} m/s`, x0: s.x + s.ix * 1.5, y0: s.y + s.iy * 1.5, th: Math.atan2(-s.iy, -s.ix) + yaw, vx: -s.ix * V, vy: -s.iy * V, w: 0, T: 1.0,
        pieces: [['coral', s.x + s.ix * 0.25, s.y + s.iy * 0.25, Math.atan2(s.ix, -s.iy)]] })); }
    // released at L1-L4 (front and back) in the open, robot still and driving 1 m/s: after 0.25 s it is in no part
    if (pr && (!only || only.includes('rel'))) { const B = REEF_BTN; out.rel = [];
      for (const lvl of [1, 2, 3, 4]) for (const back of [false, true]) for (const v of [0, 1.0]) { empty(); player.x = X0; player.y = Y0; player.th = 0; H.still(); H.stow(); H.run(0.1); const i = reefGive('coral'), p = P[i];
        if (back) { RS.ss.face = -1; } H.press(B['L' + lvl]); H.waitU(4); H.run(0.2); let rel = -1, late = { d: -1 }, early = { d: -1 }, rt = REEFP.t; window.__forceShoot = true;
        for (let k = 0; k < 4000 * 2.0; k++) { player.vx = v; player.vy = 0; player.w = 0; __sim.step(); if (k === 160) window.__forceShoot = false; const atStep = REEFP.t !== rt; rt = REEFP.t;
          if (p.st === 'held') continue; if (rel < 0) rel = k; if (!P.includes(p) || p.st === 'scored' || !atStep) continue;
          for (const so of solids(player, RS.ss)) { const d = pen(so, p), r = { d: +d.toFixed(4), part: so.n, since: +((k - rel) / 4000).toFixed(3), z: +p.z.toFixed(3), st: p.st }; if (k - rel > 1000) { if (d > late.d) late = r; } else if (d > early.d) early = r; } }
        window.__forceShoot = false; out.rel.push({ name: `released at L${lvl} ${back ? 'back' : 'front'} v${v}`, released: rel >= 0, late, early }); } }
    H.still(); return out; }, [STATIC, only]);
  await page.close();
}
// bounds: a free piece 1 cm; one squeezed against the REEF / a CORAL STATION or between two robots holds the robot off at
// CORAL_SQ (1 cm) measured at its five contact spheres, so a bumper corner pressing it between two of them reaches up to
// 0.5 cm more (r - sqrt(r^2 - (s/2)^2), s = 0.0468 m apart): 1.6 cm
const SQ = 0.01, FREE = SQ, PINNED = SQ + 0.005 + 0.001, lim = r => /^(REEF|CORAL STATION|defender|wall pinned)/.test(r.name) ? PINNED : FREE;
for (const k in R) { const o = R[k], bad = o.runs.filter(r => r.step > lim(r) || r.tick > lim(r) + r.motion);
  const worst = (f) => o.runs.reduce((a, r) => f(r) > f(a) ? r : a, o.runs[0]);
  console.log(k, 'top', o.top, 'runs', o.runs.length, 'worst after a piece step', JSON.stringify(worst(r => r.step)), 'worst at a tick', JSON.stringify(worst(r => r.tick)), 'worst tick past its bound', JSON.stringify(worst(r => r.tick - r.motion)));
  const g = {}; for (const r of o.runs) { const n = r.name.startsWith('drop') ? 'drop ' + r.name.split(' ')[1] : r.name.startsWith('lowered') ? 'lowered' : r.name.includes(': drive') ? 'pose drive' : r.name.includes(': spin') ? 'pose spin' : r.name.split(' ')[0]; const e = g[n] || (g[n] = { n: 0, step: -1, tick: -1, over: 0 }); e.n++; e.step = Math.max(e.step, r.step); e.tick = Math.max(e.tick, r.tick); if (r.step > lim(r) || r.tick > lim(r) + r.motion) e.over++; }
  console.log(k, 'by group', JSON.stringify(g));
  for (const r of bad.slice(0, 60)) ok(false, `${k} ${r.name}: ${r.step} m into ${r.partStep} after a piece step / ${r.tick} m into ${r.part} at ${r.at} s (bound ${lim(r)} m, ${+(lim(r) + r.motion).toFixed(4)} m between steps)`);
  if (bad.length > 60) ok(false, `${k}: ${bad.length - 60} more runs over the bound`);
  for (const r of (o.rel || [])) { console.log(k, JSON.stringify(r)); ok(r.released && r.late.d <= FREE, `${k} ${r.name}: once clear of the gripper (0.25 s on) the coral is in no part of its robot ${JSON.stringify(r)}`); } }
report(Object.fromEntries(Object.entries(R).map(([k, o]) => [k, { top: o.top, runs: o.runs.length, worstStep: Math.max(...o.runs.map(r => r.step)), worstTick: Math.max(...o.runs.map(r => r.tick)) }])), fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
