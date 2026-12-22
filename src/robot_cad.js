/* Robot CAD core, shared by the in-page robot editor (src/robot_editor.js, injected by build.py) and the Node importer
   (pipeline/import/measure.mjs, which loads this file for its side effect). Plain functions over triangle lists, no
   three.js and no DOM.
   A mesh record is {V: Float32Array of xyz in the robot frame (three.js axes: x forward, y up, z right; metres),
   ix: Uint32Array of triangle indices or null, color: [r,g,b,a]}. The rules match pipeline/build_robot.mjs. */
(function (G) {
'use strict';
const MOD_HALF = 0.0667;    // swerve module half width past its wheel centre (build_robot.mjs): module centre -> frame edge
const triCount = m => (m.ix ? m.ix.length : m.V.length / 3) / 3;
const corner = (m, t, j) => (m.ix ? m.ix[t * 3 + j] : t * 3 + j) * 3;

// AdvantageScope config rotations/position -> 4x4 column-major matrix from model coordinates to the robot frame
// (same as pipeline/robot_common.mjs cfgMatrix, written without gl-matrix)
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function rot(axis, deg) { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  if (axis === 'x') return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  if (axis === 'y') return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function cfgMatrix(rotations, position) {
  let R = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of rotations || []) R = mul(rot(r.axis, r.degrees), R);
  const p = position || [0, 0, 0], T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
  const toThree = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];   // AdvantageScope (x fwd, y left, z up) -> (x, z, -y)
  return mul(toThree, mul(T, R)); }
// AdvantageScope component pivot in the robot frame: position - zeroedPosition, mapped (x, z, -y)
function asPivot(cfg, c) { const p = cfg.position || [0, 0, 0], z = c.zeroedPosition || [0, 0, 0]; return [p[0] - z[0], p[2] - z[2], -(p[1] - z[1])]; }

/* Measure the fixed part of a robot (meshes) plus its moving parts at rest (extra, only for the overall height):
   wheel floor contacts -> module positions; bounds -> bumper box; module offset -> frame; the lowest point inside the
   frame away from the modules (belly) and outside it (bumper bottom); surface-weighted height as a CG guess. */
function measure(meshes, extra, opts) {
  opts = opts || {}; const notes = [], floorY = opts.floorTol || 0.008;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], q = {};
  for (const m of meshes) { const V = m.V; for (let i = 0; i < V.length; i += 3) {
    for (let k = 0; k < 3; k++) { if (V[i + k] < lo[k]) lo[k] = V[i + k]; if (V[i + k] > hi[k]) hi[k] = V[i + k]; }
    if (V[i + 1] < floorY) { const key = (V[i] > 0 ? 'F' : 'B') + (V[i + 2] < 0 ? 'L' : 'R'); (q[key] || (q[key] = [])).push(V[i], V[i + 2]); } } }
  if (lo[0] > hi[0]) return null;
  const mods = {};
  for (const k of Object.keys(q)) { const pts = q[k]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } mods[k] = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }; }
  const mc = Object.values(mods);
  if (mc.length !== 4) notes.push('found ' + mc.length + ' wheel contact groups on the floor (expected 4): check the orientation so the wheels touch the floor');
  if (lo[1] < -0.01) notes.push('geometry ' + (-lo[1]).toFixed(3) + ' m below the floor: the position offset is probably wrong');
  const modX = mc.length ? Math.max(...mc.map(m => Math.abs(m.x))) : null, modY = mc.length ? Math.max(...mc.map(m => Math.abs(m.z))) : null;
  const fx = modX != null ? modX + MOD_HALF : null, fz = modY != null ? modY + MOD_HALF : null;
  if (mc.length === 4) { const a = (k, c) => mods[k] ? Math.abs(mods[k][c]) : 0, asym = Math.max(Math.abs(a('FL', 'x') - a('BL', 'x')), Math.abs(a('FL', 'z') - a('FR', 'z')));
    if (asym > 0.01) notes.push('modules are not symmetric about the robot centre (' + asym.toFixed(3) + ' m): the sim places them symmetrically'); }
  let belly = 1e9, bumpBot = 1e9, aSum = 0, ayS = 0;
  const RM = opts.modR || 0.078, RM2 = RM * RM, inMod = (x, z) => { for (let i = 0; i < mc.length; i++) { const dx = x - mc[i].x, dz = z - mc[i].z; if (dx * dx + dz * dz < RM2) return true; } return false; };
  for (const m of meshes) { const V = m.V, n = triCount(m);
    for (let t = 0; t < n; t++) { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
      const x = (V[a] + V[b] + V[c]) / 3, y = Math.min(V[a + 1], V[b + 1], V[c + 1]), z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
      if (fx != null) { const out = Math.abs(x) > fx + 0.004 || Math.abs(z) > fz + 0.004; if (out) { if (y < bumpBot && y > 0.003) bumpBot = y; } else if (!inMod(x, z) && y > 0.003 && y < belly) belly = y; }
      const ar = area(V, a, b, c); aSum += ar; ayS += ar * (V[a + 1] + V[b + 1] + V[c + 1]) / 3; } }
  let top = hi[1];
  for (const m of extra || []) for (let i = 1; i < m.V.length; i += 3) if (m.V[i] > top) top = m.V[i];
  return { modules: mods, modX, modY, hx: Math.max(-lo[0], hi[0]), hy: Math.max(-lo[2], hi[2]), bumper: { x0: lo[0], x1: hi[0], z0: lo[2], z1: hi[2] },
    frameHX: fx, frameHY: fz, heightCAD: top, belly: belly < 1e8 ? belly : null, bumperBottom: bumpBot < 1e8 ? bumpBot : null,
    // CG height guess: surface-weighted height of the fixed model (0.206 m vs 0.22 estimated for 9995, 0.205 vs 0.203 in the 5829 code)
    cgH: aSum ? ayS / aSum : null, notes };
}
function area(V, a, b, c) { const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; return Math.sqrt(nx * nx + ny * ny + nz * nz) / 2; }

// Preserve large planar face boundaries, including cutout rims and both sides of thin plates. Coplanar interior
// triangles can simplify safely, but the outline cannot collapse across the thickness or tear open.
// Coplanar but disconnected bolt heads are separate faces: their combined area must not lock the whole assembly.
function plateFeatures(V, ix, minArea = 0.015) {
  const planes = new Map(), nv = V.length / 3, lock = new Uint8Array(nv), parent = new Int32Array(nv).fill(-1), sums = new Float64Array(nv);
  const faces = new Uint8Array(ix.length / 3);
  const count = new Uint8Array(nv), next = new Int32Array(nv), prev = new Int32Array(nv), visited = new Uint8Array(nv);
  function plane(t) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const n = Math.hypot(nx, ny, nz); if (n < 1e-12) return null;
    nx /= n; ny /= n; nz /= n;
    const sign = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? nx : Math.abs(ny) >= Math.abs(nz) ? ny : nz;
    if (sign < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [Math.round(nx * 1000) + ',' + Math.round(ny * 1000) + ',' + Math.round(nz * 1000) + ',' + Math.round((nx * V[a] + ny * V[a + 1] + nz * V[a + 2]) * 2000), n / 2];
  }
  for (let t = 0; t < ix.length; t += 3) { const p = plane(t); if (!p) continue; let group = planes.get(p[0]); if (!group) planes.set(p[0], group = []); group.push(t, p[1]); }
  const find = v => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  for (const group of planes.values()) {
    for (let i = 0; i < group.length; i += 2) { const t = group[i]; for (let k = 0; k < 3; k++) { const v = ix[t + k]; if (parent[v] < 0) parent[v] = v; }
      const a = find(ix[t]); parent[find(ix[t + 1])] = a; parent[find(ix[t + 2])] = a;
    }
    for (let i = 0; i < group.length; i += 2) sums[find(ix[group[i]])] += group[i + 1];
    const edges = new Map();
    for (let i = 0; i < group.length; i += 2) { const t = group[i]; if (sums[find(ix[t])] < minArea) continue;faces[t/3] = 1;
      for (let k = 0; k < 3; k++) { const a = ix[t + k], b = ix[t + (k + 1) % 3], key = Math.min(a, b) * nv + Math.max(a, b); edges.set(key, (edges.get(key) || 0) + 1); }
    }
    const boundary = [];
    const link = (a, b) => { if (!count[a]) { boundary.push(a); next[a] = b; } else prev[a] = b; count[a]++; };
    for (const [key, n] of edges) if (n !== 2) { const a = Math.floor(key / nv), b = key % nv; link(a, b); link(b, a); }
    // Keep corners, junctions and extrema of each outline/hole. Allow redundant vertices along straight or gently
    // curved edges to collapse at the fixed error tolerance, instead of retaining every CAD tessellation segment.
    for (const v of boundary) { if (count[v] !== 2) { lock[v] = 1; continue; }
      const a = next[v] * 3, b = prev[v] * 3, p = v * 3, ax = V[a]-V[p], ay = V[a+1]-V[p+1], az = V[a+2]-V[p+2], bx = V[b]-V[p], by = V[b+1]-V[p+1], bz = V[b+2]-V[p+2];
      if ((ax*bx+ay*by+az*bz) / (Math.hypot(ax,ay,az)*Math.hypot(bx,by,bz)||1) > -0.98) lock[v] = 1;
    }
    for (const v of boundary) { if (visited[v]) continue; const todo = [v], extrema = new Int32Array(6).fill(v);
      while (todo.length) { const q = todo.pop(); if (visited[q]) continue; visited[q] = 1;
        for (let k = 0; k < 3; k++) { if (V[q*3+k] < V[extrema[k*2]*3+k]) extrema[k*2] = q; if (V[q*3+k] > V[extrema[k*2+1]*3+k]) extrema[k*2+1] = q; }
        if (count[q] === 2) { if (!visited[next[q]]) todo.push(next[q]); if (!visited[prev[q]]) todo.push(prev[q]); }
      }
      for (const q of extrema) lock[q] = 1;
    }
    for (const v of boundary) { count[v] = 0; visited[v] = 0; }
    for (let i = 0; i < group.length; i += 2) { const t = group[i]; for (let k = 0; k < 3; k++) { const v = ix[t + k]; parent[v] = -1; sums[v] = 0; } }
  }
  return { locks: lock, faces };
}
function plateLocks(V, ix, minArea) { return plateFeatures(V, ix, minArea).locks; }

// Bounds must honor indices: mechanism selections often share vertex buffers with the rest of the robot.
function meshBounds(parts) { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const m of parts) { const V = m.V, ix = m.ix; for (let j = 0, n = ix ? ix.length : V.length / 3; j < n; j++) { const i = (ix ? ix[j] : j) * 3; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], V[i+k]); b[k+3] = Math.max(b[k+3], V[i+k]); } } }
  return Number.isFinite(b[0]) ? b : null;
}
// Roller pairs define the launch gap better than a template offset from a hinge. Work in the CAD robot frame.
// Only circular cross-sections spanning the hood opening qualify; plates, shafts and drivetrain wheels do not.
function shooterExit(parts, hood, direction = -1) {
  const H = meshBounds(hood); if (!H) return null; const rollers = [], seen = new Set();
  for (const m of parts) { const b = meshBounds([m]); if (!b) continue; const x=(b[0]+b[3])/2,y=(b[1]+b[4])/2,z=(b[2]+b[5])/2,dx=b[3]-b[0],dy=b[4]-b[1],dz=b[5]-b[2],r=(dx+dy)/4;
    if (dx<.035||dy<.035||dx>.25||dy>.25||dx/dy<.75||dx/dy>1.33||dz<.035||y<H[1]-.025||y>H[4]+.10||x<H[0]-.12||x>H[3]+.12||z<H[2]||z>H[5]) continue;
    let outer=0,n=0;const V=m.V,ix=m.ix,step=Math.max(1,Math.floor((ix?ix.length:V.length/3)/80));
    for(let j=0,nv=ix?ix.length:V.length/3;j<nv;j+=step){const i=(ix?ix[j]:j)*3,d=Math.hypot(V[i]-x,V[i+1]-y);if(d>r*.82&&d<r*1.18)outer++;n++;}
    if(outer<.55*n)continue;const key=[x,y,r].map(v=>Math.round(v*200)).join(',');if(seen.has(key))continue;seen.add(key);rollers.push({x,y,z,r,b});
  }
  let best=null,score=-Infinity;
  for(let i=0;i<rollers.length;i++)for(let j=i+1;j<rollers.length;j++){const a=rollers[i],b=rollers[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),gap=d-a.r-b.r,overlap=Math.min(a.b[5],b.b[5],H[5])-Math.max(a.b[2],b.b[2],H[2]);
    if(gap<.035||gap>.16||overlap<.035||Math.abs(dy)<Math.abs(dx)*.5)continue;
    const x=a.x+dx*(a.r+gap/2)/d,y=a.y+dy*(a.r+gap/2)/d,z=(Math.max(a.b[2],b.b[2],H[2])+Math.min(a.b[5],b.b[5],H[5]))/2;
    const rank=overlap*3-Math.abs(gap-.10)-Math.abs(x-(H[0]+H[3])/2)*.3;
    if(rank<=score)continue;let exit=x; // first full-ball centre clear of the two rollers on the outgoing side
    for(let t=0;t<=.25;t+=.002){exit=x+direction*t;if(Math.hypot(exit-a.x,y-a.y)>=a.r+.075&&Math.hypot(exit-b.x,y-b.y)>=b.r+.075)break;}
    score=rank;best={x:exit,z:y,y:-z,method:'roller gap',gap,rollers:[a,b]};
  }
  return best||{x:direction<0?H[0]:H[3],z:(H[1]+H[4])/2,y:-(H[2]+H[5])/2,method:'hood opening estimate'};
}

// Shooter exit for any robot, with or without a moving hood: every part whose cross-section is a circle about a lateral
// axis is a roller (a circle fitted to its vertices, so half-shell meshes, grip tape, hubs and separate wheels on one
// shaft all land on the same axis and merge). A flywheel (radius >= 3.5 cm) with another roller 0.6-1.1 fuel diameters
// away is a shooter gap; the fuel leaves at the last gap along its path (perpendicular to the line between the rollers,
// upward). The width the two share is the shooter width, which sets how many fuel it fires side by side (one per 15 cm
// fuel diameter, with 2 cm of squeeze: 2910's 0.596 m drum fires 4).
// 2910: drum (-0.283, 0.476) and the upper hood roller give (-0.164, 0.499); its tuned exit is (-0.160, 0.505).
function circleOf(V, ix) { // Kasa fit of the (x,y) cross-section of a lateral-axis part
  const n = ix ? ix.length : V.length / 3, step = Math.max(1, Math.floor(n / 240)); let sx=0,sy=0,sxx=0,syy=0,sxy=0,sxz=0,syz=0,sz=0,m=0,z0=Infinity,z1=-Infinity,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const P = [];
  for (let j = 0; j < n; j += step) { const i = (ix ? ix[j] : j) * 3, x = V[i], y = V[i+1], z = V[i+2]; P.push(x, y); const q = x*x + y*y;
    sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;sxz+=x*q;syz+=y*q;sz+=q;m++; }
  for (let j = 0; j < n; j++) { const i = (ix ? ix[j] : j) * 3; const x=V[i],y=V[i+1],z=V[i+2]; if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z; }
  if (m < 8 || x1-x0 > 0.26 || y1-y0 > 0.26 || x1-x0 < 0.012 || y1-y0 < 0.012) return null;
  // solve [sxx sxy sx; sxy syy sy; sx sy m] [D E F] = -[sxz syz sz]
  const A = [[sxx,sxy,sx,-sxz],[sxy,syy,sy,-syz],[sx,sy,m,-sz]];
  for (let c = 0; c < 3; c++) { let p = c; for (let r = c+1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c],A[p]] = [A[p],A[c]]; if (Math.abs(A[c][c]) < 1e-12) return null;
    for (let r = 0; r < 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k]; } }
  const D = A[0][3]/A[0][0], E = A[1][3]/A[1][1], F = A[2][3]/A[2][2], cx = -D/2, cy = -E/2, r = Math.sqrt(Math.max(0, cx*cx + cy*cy - F));
  const fit = (r > 0.012 && r < 0.12) ? (() => { let err = 0; const bins = new Set();
    for (let k = 0; k < P.length; k += 2) { const dx = P[k]-cx, dy = P[k+1]-cy; err += (Math.hypot(dx,dy) - r) ** 2; bins.add(Math.floor((Math.atan2(dy,dx)+Math.PI)/(Math.PI/6))); }
    return Math.sqrt(err / m) <= 0.06 * r && bins.size >= 5; })() : false;
  if (fit) return { x: cx, y: cy, r, z0, z1 };
  /* a whole wheel or drum as one part (hub, spokes, end plugs: points inside the rim spoil the fit, 9128's shooter drum):
     round in its cross-section, with most points on the rim all the way round */
  const bx = (x0 + x1) / 2, by = (y0 + y1) / 2, br = (x1 - x0 + y1 - y0) / 4;
  if (!(br > 0.02 && br < 0.12) || Math.abs((x1 - x0) - (y1 - y0)) > 0.1 * Math.max(x1 - x0, y1 - y0)) return null;
  let rim = 0; const bins = new Set();
  for (let k = 0; k < P.length; k += 2) { const dx = P[k]-bx, dy = P[k+1]-by, d = Math.hypot(dx, dy); if (d > 0.85 * br && d < 1.12 * br) { rim++; bins.add(Math.floor((Math.atan2(dy,dx)+Math.PI)/(Math.PI/6))); } }
  return rim >= 0.4 * m && bins.size >= 10 ? { x: bx, y: by, r: br, z0, z1 } : null;
}
function shooterGap(records, opts = {}) {
  const D = 0.150, dir = opts.direction || -1, floor = opts.floor ?? 0.15, raw = [];
  for (const rec of records) { const c = circleOf(rec.V, rec.ix); if (c && c.y > floor) raw.push(c); }
  // one roller per axis: half-shells, tape, hubs and separate wheels on one shaft share a centre and radius (within 6 mm)
  const rollers = [];
  for (const c of raw.sort((a,b)=>b.r-a.r)) { const q = rollers.find(q => Math.hypot(q.x-c.x, q.y-c.y) < 0.006 && Math.abs(q.r-c.r) < 0.006);
    if (q) { q.z0 = Math.min(q.z0, c.z0); q.z1 = Math.max(q.z1, c.z1); q.n++; } else rollers.push({ ...c, n: 1 }); }
  const wide = rollers.filter(q => q.z1 - q.z0 >= 0.12);
  let best = null;
  for (const a of wide) { if (a.r < 0.035) continue; // the flywheel
    let gaps = [];
    for (const b of wide) { if (b === a) continue; const dx = b.x-a.x, dy = b.y-a.y, d = Math.hypot(dx,dy), gap = d - a.r - b.r, ov = Math.min(a.z1,b.z1) - Math.max(a.z0,b.z0);
      if (gap < 0.6*D || gap > 1.1*D || ov < 0.12) continue;
      const s = a.r + gap/2, mx = a.x + dx/d*s, my = a.y + dy/d*s;
      let tx = -dy/d, ty = dx/d; if (ty + 0.3*dir*tx < 0) { tx = -tx; ty = -ty; } // the ball leaves upward (and out the shooting side)
      gaps.push({ b, gap, ov, x: mx, y: my, tx, ty, z0: Math.max(a.z0,b.z0), z1: Math.min(a.z1,b.z1) }); }
    if (!gaps.length) continue;
    // the ball passes every gap along its path; it leaves at the last one
    const t = gaps[0], last = gaps.reduce((p, g) => (g.x*t.tx + g.y*t.ty) > (p.x*t.tx + p.y*t.ty) ? g : p);
    // a shooter's exit is high up and on the side the robot shoots from: an intake or hopper-floor roller pair lower down
    // on the other side outranked it before (9128: found 0.252 m / 0.301 m, its exit is -0.205 m / 0.515 m)
    const rank = a.r * 4 + last.ov + last.y * 3 + dir * last.x * 1.5;
    if (!best || rank > best.rank) best = { rank, flywheel: a, gap: last, gaps };
  }
  if (!best) { const pg = plateGap(wide, records, dir, D); if (pg) return { ...pg, rollers: wide.length }; return { rollers: wide.length }; }
  const g = best.gap, width = g.z1 - g.z0, lanes = Math.max(1, Math.floor((width + 0.02) / 0.15));
  return { x: g.x, z: g.y, y: -(g.z0 + g.z1) / 2, width, lanes, method: 'roller gap', dirX: g.tx, dirZ: g.ty, flywheel: { x: best.flywheel.x, y: best.flywheel.y, r: best.flywheel.r }, rollers: wide.length };
}
/* A flywheel with a fixed plate (a hood that does not move) instead of a second roller (9128): the ball is squeezed
   between the wheel and the plate and leaves at the plate's end. The CAD is cut through the wheel's middle; around the
   wheel, the plate's distance per 4 degrees gives the channel (a ball's width, squeezed), and the exit is the channel's
   upper end. */
function plateGap(wide, records, dir, D) {
  const cands = wide.filter(q => q.r >= 0.035 && q.y > 0.25).sort((a, b) => (b.y * 3 + dir * b.x * 1.5 + b.r * 4) - (a.y * 3 + dir * a.x * 1.5 + a.r * 4));
  for (const a of cands.slice(0, 3)) {
    const zc = (a.z0 + a.z1) / 2, N = 90, far = new Float64Array(N).fill(Infinity), reach = a.r + 0.3;
    for (const rec of records) { const V = rec.V, n = triCount(rec);
      for (let t = 0; t < n; t++) { const i0 = corner(rec, t, 0), i1 = corner(rec, t, 1), i2 = corner(rec, t, 2), P = [[V[i0], V[i0+1], V[i0+2]], [V[i1], V[i1+1], V[i1+2]], [V[i2], V[i2+1], V[i2+2]]];
        if (Math.min(P[0][2], P[1][2], P[2][2]) > zc || Math.max(P[0][2], P[1][2], P[2][2]) < zc) continue;
        if (Math.min(P[0][0], P[1][0], P[2][0]) > a.x + reach || Math.max(P[0][0], P[1][0], P[2][0]) < a.x - reach || Math.min(P[0][1], P[1][1], P[2][1]) > a.y + reach || Math.max(P[0][1], P[1][1], P[2][1]) < a.y - reach) continue;
        // the triangle cut by the plane z = zc: a segment in (x, y)
        const pts = []; for (const [p, q] of [[P[0], P[1]], [P[1], P[2]], [P[2], P[0]]]) { const dz = q[2] - p[2]; if (Math.abs(dz) < 1e-12) continue; const u = (zc - p[2]) / dz; if (u >= 0 && u <= 1) pts.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
        if (pts.length < 2) continue; const [p, q] = pts;
        // sample the segment and keep, per angle around the wheel, the nearest surface outside the wheel itself
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.ceil(L / 0.004));
        for (let j = 0; j <= k; j++) { const x = p[0] + (q[0] - p[0]) * j / k - a.x, y = p[1] + (q[1] - p[1]) * j / k - a.y, d = Math.hypot(x, y); if (d < a.r + 0.012 || d > reach) continue;
          const b = Math.floor((Math.atan2(y, x) + Math.PI) / (2 * Math.PI) * N) % N; if (d < far[b]) far[b] = d; } } }
    // the channel: angles where the plate keeps a squeezed ball's width from the wheel
    const inC = b => far[b] - a.r >= 0.6 * D && far[b] - a.r <= 1.15 * D; let bestRun = null;
    for (let s0 = 0; s0 < N; s0++) { if (!inC(s0) || inC((s0 + N - 1) % N)) continue; let e = s0; while (inC((e + 1) % N) && (e + 1) % N !== s0) e = (e + 1) % N; const len = (e - s0 + N) % N + 1; if (!bestRun || len > bestRun.len) bestRun = { s0, e, len }; }
    if (!bestRun || bestRun.len < 4) continue;
    const ang = b => (b + 0.5) / N * 2 * Math.PI - Math.PI, at = b => { const th = ang(b), g = far[b] - a.r; return { th, x: a.x + Math.cos(th) * (a.r + g / 2), y: a.y + Math.sin(th) * (a.r + g / 2), g }; };
    const A = at(bestRun.s0), B = at(bestRun.e), ex = B.y >= A.y ? B : A, other = ex === B ? A : B;
    // leaving along the wheel's tangent, away from the rest of the channel
    let tx = -Math.sin(ex.th), ty = Math.cos(ex.th); if ((ex.x - other.x) * tx + (ex.y - other.y) * ty < 0) { tx = -tx; ty = -ty; }
    const width = a.z1 - a.z0, lanes = Math.max(1, Math.floor((width + 0.02) / 0.15));
    return { x: ex.x, z: ex.y, y: -zc, width, lanes, method: 'flywheel and plate', dirX: tx, dirZ: ty, flywheel: { x: a.x, y: a.y, r: a.r }, arcDeg: bestRun.len * 360 / N };
  }
  return null;
}

// An editable hopper estimate from the CAD's inner frame and horizontal floor/roof surfaces. Roof coverage uses
// point-in-triangle tests, so a diagonal edge or an actual roof opening is not filled by a triangle's bounding box.
function hopperRegion(meshes, M, options = {}) {
  if (!M || !(M.frameHX > 0.1) || !(M.frameHY > 0.1)) return null;
  const x0 = -M.frameHX + 0.01, x1 = M.frameHX - 0.01, y0 = -M.frameHY + 0.01, y1 = M.frameHY - 0.01;
  const nx = 24, ny = 24, dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, cover = new Uint8Array(nx * ny), solid = new Uint8Array(nx * ny), heights = new Map(), roof = M.heightCAD - 0.06, isClear = options.isClear || (() => false);
  let solidTop = 0;   // the highest part that is not clear plastic (a Lexan 'hopper flopper' over the top flexes down under a trench)
  for (const m of meshes) { const clear = isClear(m); for (let t = 0; t < triCount(m); t++) {
    const V = m.V, a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
    if (!clear) solidTop = Math.max(solidTop, V[a + 1], V[b + 1], V[c + 1]);
    const ax = V[a], az = -V[a + 2], bx = V[b], bz = -V[b + 2], cx = V[c], cz = -V[c + 2];
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-10) continue;
    const ar = area(V, a, b, c), projected = Math.abs(den) / 2;
    if (projected < ar * 0.85) continue;
    const h = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, px = (ax + bx + cx) / 3, py = (az + bz + cz) / 3;
    if (px >= x0 && px <= x1 && py >= y0 && py <= y1 && h > 0.12 && h < M.heightCAD * 0.75) {
      const k = Math.round(h * 100); heights.set(k, (heights.get(k) || 0) + projected);
    }
    if (Math.max(V[a + 1], V[b + 1], V[c + 1]) < roof) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / dx)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / dx));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - y0) / dy)), j1 = Math.min(ny - 1, Math.floor((Math.max(az, bz, cz) - y0) / dy));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = x0 + (i + 0.5) * dx, y = y0 + (j + 0.5) * dy, u = ((bz - cz) * (x - cx) + (cx - bx) * (y - cz)) / den, v = ((cz - az) * (x - cx) + (ax - cx) * (y - cz)) / den;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) { cover[i * ny + j] = 1; if (!clear) solid[i * ny + j] = 1; }
    }
  } }
  let floor = 0.18, best = 0; for (const [h, a] of heights) if (a > best) { best = a; floor = h / 100 + 0.005; }
  // Moving shooter assemblies are occupied volumes, including their supporting towers. Use their indexed CAD
  // footprint instead of allowing storage in the entire frame. Keep the largest clear receiving compartment.
  const blocked = new Uint8Array(nx * ny);
  for (const parts of options.shooters || []) { const b = meshBounds(parts); if (!b || b[4] < floor + .10) continue;
    for (let i=0;i<nx;i++) for(let j=0;j<ny;j++){const x=x0+(i+.5)*dx,y=y0+(j+.5)*dy;
      if(x>=b[0]-.01&&x<=b[3]+.01&&y>=-b[5]-.01&&y<=-b[2]+.01)blocked[i*ny+j]=1;}
  }
  function rectangle(mask) { const rows = new Int16Array(ny); let best=null,score=0;
    for(let i=0;i<nx;i++){for(let j=0;j<ny;j++)rows[j]=mask[i*ny+j]?0:rows[j]+1;
      for(let a=0;a<ny;a++){let width=nx;for(let b=a;b<ny;b++){width=Math.min(width,rows[b]);const area=width*(b-a+1);if(area>score){score=area;best={x0:x0+(i+1-width)*dx,x1:x0+(i+1)*dx,y0:y0+a*dy,y1:y0+(b+1)*dy};}}}}
    return best;
  }
  // a shooter in the middle of the hopper (a dyerotor: fuel all around it) blocks no side of it: the storage is the whole
  // hopper, and the stored fuel keeps clear of the shooter's own CAD in the sim (shooterFuelClear). Room for a fuel on
  // both sides of it, front and back or left and right, means it stands inside the hopper rather than at one end.
  let bi0=nx,bi1=-1,bj0=ny,bj1=-1;for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(blocked[i*ny+j]){bi0=Math.min(bi0,i);bi1=Math.max(bi1,i);bj0=Math.min(bj0,j);bj1=Math.max(bj1,j);}
  const room=.16,central=bi1>=0&&(bi0*dx>=room&&(nx-1-bi1)*dx>=room||bj0*dy>=room&&(ny-1-bj1)*dy>=room);
  if(central)blocked.fill(0);
  const storage=rectangle(blocked), receiving=meshBounds(options.hopper || []), rim=receiving&&receiving[4]>floor+.16?receiving[4]:M.heightCAD-.01;
  const top = Math.max(floor + 0.16, rim), rows = new Int16Array(ny); let opening = null, areaMax = 0, covered = 0;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) { covered += cover[i * ny + j]; rows[j] = (cover[i * ny + j] || blocked[i * ny + j]) ? 0 : rows[j] + 1; }
    for (let a = 0; a < ny; a++) { let width = nx; for (let b = a; b < ny; b++) { width = Math.min(width, rows[b]); const area = width * (b - a + 1); if (area > areaMax) { areaMax = area; opening = { x0: x0 + (i + 1 - width) * dx, x1: x0 + (i + 1) * dx, y0: y0 + a * dy, y1: y0 + (b + 1) * dy }; } } }
  }
  const valid=storage&&storage.x1-storage.x0>=.16&&storage.y1-storage.y0>=.16;
  let solidN = 0; for (const v of solid) solidN += v;
  return { ...(valid?storage:{x0,x1,y0,y1}), floor, top, cover: covered / cover.length, solidCover: solidN / solid.length, solidTop, opening, floorDetected: best > 0.02,
    storageDetected:!!valid&&(central||blocked.some(Boolean)),aroundShooter:central,netHeight:Math.max(.05,Math.min(.6,top-floor-.15)) };

}

/* The bumper's inner faces lie on or inside the frame line, where a triangle's middle says "frame": they stayed among the robot's parts in
   the model's own colour, red patches inside a blue robot's bumpers. And a plate in the bumper's colour that reaches over the frame line
   got blue patches. So each connected piece of the bumper's colour below the bumper's top goes one way as a whole, by most of its area:
   per triangle 1 = bumper, 2 = robot, 0 = by its middle. */
function bumperPieces(m, isBump, top) {
  const V = m.V, n = triCount(m), out = new Uint8Array(n), low = [];
  for (let t = 0; t < n; t++) if (V[corner(m, t, 0) + 1] < top && V[corner(m, t, 1) + 1] < top && V[corner(m, t, 2) + 1] < top) low.push(t);
  if (!low.length) return out;
  const ix = new Uint32Array(low.length * 3); low.forEach((t, i) => { for (let j = 0; j < 3; j++) ix[i * 3 + j] = corner(m, t, j) / 3; });
  const P = pieces(V, ix, 1e-3), all = new Float64Array(P.count), bump = new Float64Array(P.count);
  low.forEach((t, i) => { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2), A = area(V, a, b, c); all[P.id[i]] += A;
    if (isBump((V[a] + V[b] + V[c]) / 3, (V[a + 1] + V[b + 1] + V[c + 1]) / 3, (V[a + 2] + V[b + 2] + V[c + 2]) / 3)) bump[P.id[i]] += A; });
  low.forEach((t, i) => { const k = P.id[i]; out[t] = bump[k] > 0.4 * all[k] ? 1 : 2; });
  return out;
}

/* Sort the fixed model's triangles the way build_robot.mjs does: the CAD's own swerve modules are cut out (the sim
   draws MK5n modules at the measured positions), everything low and outside the frame is bumper, the rest is kept.
   Returns per mesh {keep, bumper} index arrays, and the bumper colour (the colour with the most area in that band). */
function sortChassis(meshes, M, opts) {
  opts = opts || {};
  const mc = Object.values(M.modules || {}), RM = opts.modR || 0.078, HM = opts.modH || 0.23, top = opts.bumperTop || 0.19;
  const fx = M.frameHX, fz = M.frameHY, can = fx != null && fz != null;
  const RM2 = RM * RM, inMod = (x, y, z) => { if (y >= HM) return false; for (let i = 0; i < mc.length; i++) { const dx = x - mc[i].x, dz = z - mc[i].z; if (dx * dx + dz * dz < RM2) return true; } return false; };
  const isBump = (x, y, z) => can && y < top && (Math.abs(x) > fx + 0.004 || Math.abs(z) > fz + 0.004);
  // The module clearance cylinders can overlap the inner bumper skin. Identify its main material before cutting
  // wheels out, so that clearance cannot punch random holes in the original bumper (or fill its deliberate gaps).
  const bumperAreas = new Map();
  for (const m of meshes) { const V = m.V, col = (m.color || [0.5, 0.5, 0.5, 1]).slice(0, 3).map(v => v.toFixed(3)).join(',');
    for (let t = 0; t < triCount(m); t++) { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
      if (isBump((V[a] + V[b] + V[c]) / 3, (V[a + 1] + V[b + 1] + V[c + 1]) / 3, (V[a + 2] + V[b + 2] + V[c + 2]) / 3)) bumperAreas.set(col, (bumperAreas.get(col) || 0) + area(V, a, b, c));
    }
  }
  let bumperMain = null, bumperArea = 0; for (const [col, a] of bumperAreas) if (a > bumperArea) { bumperArea = a; bumperMain = col; }
  const byCol = new Map(), out = [];
  let cut = 0;
  for (const m of meshes) { const V = m.V, n = triCount(m), keep = new Uint32Array(n * 3), bump = new Uint32Array(n * 3), col = m.color || [0.5, 0.5, 0.5, 1];
    const ck = col.slice(0, 3).map(v => v.toFixed(3)).join(','), cloth = ck === bumperMain ? bumperPieces(m, isBump, top) : null; let nk = 0, nb = 0, ba = 0;
    for (let t = 0; t < n; t++) { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
      const x = (V[a] + V[b] + V[c]) / 3, y = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
      const bumper = cloth && cloth[t] ? cloth[t] === 1 : isBump(x, y, z);
      if (inMod(x, y, z) && !(bumper && ck === bumperMain)) { cut++; continue; }
      if (bumper) { bump[nb++] = a / 3; bump[nb++] = b / 3; bump[nb++] = c / 3; ba += area(V, a, b, c); }
      else { keep[nk++] = a / 3; keep[nk++] = b / 3; keep[nk++] = c / 3; } }
    if (nb) byCol.set(ck, (byCol.get(ck) || 0) + ba);
    out.push({ keep: keep.slice(0, nk), bumper: bump.slice(0, nb) }); }
  let best = null, ba = -1; for (const [k, a] of byCol) if (a > ba) { ba = a; best = k; }
  return { parts: out, cut, bumperColor: best ? best.split(',').map(Number) : null };
}

// merge vertices on the same tol grid point (CAD exports repeat them per face) so the simplifier can collapse across
// faces; drops degenerate triangles and repeated faces with the same winding. Opposite-wound sheet faces are kept.
// An open-addressing hash on the integer grid keeps it fast for
// millions of vertices.
function weld(V, ix, tol) {
  const inv = 1 / (tol || 1e-4), nv = V.length / 3;
  let cap = 1; while (cap < nv * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), Q = new Int32Array(nv * 3), rem = new Uint32Array(nv), out = new Float32Array(nv * 3);
  let n = 0;
  for (let i = 0; i < nv; i++) {
    const x = Math.round(V[i * 3] * inv), y = Math.round(V[i * 3 + 1] * inv), z = Math.round(V[i * 3 + 2] * inv);
    let hsh = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), j;
    for (;;) { j = table[hsh]; if (j < 0) { j = n++; table[hsh] = j; Q[j * 3] = x; Q[j * 3 + 1] = y; Q[j * 3 + 2] = z; out[j * 3] = V[i * 3]; out[j * 3 + 1] = V[i * 3 + 1]; out[j * 3 + 2] = V[i * 3 + 2]; break; }
      if (Q[j * 3] === x && Q[j * 3 + 1] === y && Q[j * 3 + 2] === z) break; hsh = (hsh + 1) & (cap - 1); }
    rem[i] = j; }
  const I = new Uint32Array(ix.length), faces = new Set(); let m = 0;
  for (let t = 0; t < ix.length; t += 3) { const a = rem[ix[t]], b = rem[ix[t + 1]], c = rem[ix[t + 2]]; if (a === b || b === c || a === c) continue;
    const key=a<b&&a<c?a+','+b+','+c:b<c?b+','+c+','+a:c+','+a+','+b;if(faces.has(key))continue;faces.add(key);
    I[m++] = a; I[m++] = b; I[m++] = c; }
  return { V: out.slice(0, n * 3), ix: I.slice(0, m) };
}

// smooth normals that do not smooth across edges sharper than `deg` (build_robot.mjs CREASE, 38 by default): returns
// new positions, normals and indices with vertices split where faces meet at a crease
function creaseNormals(V, ix, deg) {
  const cosT = Math.cos((deg || 38) * Math.PI / 180), nt = ix.length / 3, nv = V.length / 3;
  const fa = new Float32Array(nt * 3), fu = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) { const a = ix[3 * t] * 3, b = ix[3 * t + 1] * 3, c = ix[3 * t + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1e-12;
    fa[3 * t] = nx; fa[3 * t + 1] = ny; fa[3 * t + 2] = nz; fu[3 * t] = nx / l; fu[3 * t + 1] = ny / l; fu[3 * t + 2] = nz / l; }
  const cnt = new Uint32Array(nv + 1); for (let i = 0; i < ix.length; i++) cnt[ix[i] + 1]++; for (let i = 0; i < nv; i++) cnt[i + 1] += cnt[i];
  const adj = new Uint32Array(ix.length), fill = cnt.slice(); for (let i = 0; i < ix.length; i++) adj[fill[ix[i]]++] = (i / 3) | 0;
  const P = [], N = [], I = new Uint32Array(ix.length), key = new Map();
  for (let i = 0; i < ix.length; i++) { const v = ix[i], t = (i / 3) | 0; let nx = 0, ny = 0, nz = 0;
    for (let k = cnt[v]; k < cnt[v + 1]; k++) { const f = adj[k]; if (fu[3 * f] * fu[3 * t] + fu[3 * f + 1] * fu[3 * t + 1] + fu[3 * f + 2] * fu[3 * t + 2] >= cosT) { nx += fa[3 * f]; ny += fa[3 * f + 1]; nz += fa[3 * f + 2]; } }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const kk = v * 1e6 + (Math.round(nx * 40) + 50) * 1e4 + (Math.round(ny * 40) + 50) * 100 + (Math.round(nz * 40) + 50);
    let id = key.get(kk); if (id === undefined) { id = P.length / 3; key.set(kk, id); P.push(V[3 * v], V[3 * v + 1], V[3 * v + 2]); N.push(nx, ny, nz); } I[i] = id; }
  return { V: new Float32Array(P), N: new Float32Array(N), ix: I };
}

// connected pieces of a mesh (vertices merged on a 0.1 mm grid, so faces that only share positions still join): a
// piece id per triangle and each piece's bounding box. A CAD export merged into one mesh per colour comes apart into
// its plates, tubes and rollers this way.
function pieces(V, ix, tol) {
  const nt = ix ? ix.length / 3 : V.length / 9, w = weldMap(V, tol || 1e-4), par = new Int32Array(w.n).map((_, i) => i);
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const cv = (t, j) => w.rem[ix ? ix[t * 3 + j] : t * 3 + j];
  for (let t = 0; t < nt; t++) { const a = find(cv(t, 0)), b = find(cv(t, 1)), c = find(cv(t, 2)); par[a] = b; par[find(c)] = find(b); }
  const id = new Int32Array(nt), map = new Map(), box = [];
  for (let t = 0; t < nt; t++) { const r = find(cv(t, 0)); let k = map.get(r); if (k === undefined) { k = box.length; map.set(r, k); box.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); } id[t] = k;
    const b = box[k]; for (let j = 0; j < 3; j++) { const v = (ix ? ix[t * 3 + j] : t * 3 + j) * 3; for (let q = 0; q < 3; q++) { if (V[v + q] < b[q]) b[q] = V[v + q]; if (V[v + q] > b[q + 3]) b[q + 3] = V[v + q]; } } }
  return { id, count: box.length, box };
}
// vertex -> merged vertex on the tol grid (the hash in weld())
function weldMap(V, tol) {
  const inv = 1 / tol, nv = V.length / 3; let cap = 1; while (cap < nv * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), Q = new Int32Array(nv * 3), rem = new Uint32Array(nv); let n = 0;
  for (let i = 0; i < nv; i++) { const x = Math.round(V[i * 3] * inv), y = Math.round(V[i * 3 + 1] * inv), z = Math.round(V[i * 3 + 2] * inv);
    let hsh = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), j;
    for (;;) { j = table[hsh]; if (j < 0) { j = n++; table[hsh] = j; Q[j * 3] = x; Q[j * 3 + 1] = y; Q[j * 3 + 2] = z; break; } if (Q[j * 3] === x && Q[j * 3 + 1] === y && Q[j * 3 + 2] === z) break; hsh = (hsh + 1) & (cap - 1); }
    rem[i] = j; }
  return { rem, n };
}
// the same piece of CAD in two exports: bounding boxes with the same centre (6 mm) and size (4 mm or 10 %), the rule
// build_robot.mjs uses to drop the baked-in copy of a separately exported part
function sameBox(a, b) { for (let k = 0; k < 3; k++) { const ca = (a[k] + a[k + 3]) / 2, cb = (b[k] + b[k + 3]) / 2, da = a[k + 3] - a[k], db = b[k + 3] - b[k];
  if (Math.abs(ca - cb) > 0.006 || Math.abs(da - db) > Math.max(0.004, 0.1 * db)) return false; } return true; }

/* ---------------- moving parts from two exports of the same robot ----------------
   The team exports the robot twice from the same assembly: once at rest, once with its mechanisms moved (intake
   deployed, turret turned, hood up). The two files have the same meshes in the same order (an export only changes
   where each part sits), so every piece of the rest pose has its own vertices in the moved pose. Per piece:
   - every sampled vertex within 1.5 mm of where it was: fixed (part of the robot);
   - otherwise the rigid motion that takes it there (Horn's quaternion fit, residual under 2 mm) - a piece that bent
     instead is reported, not used.
   Pieces whose motions agree (rotation within 1.5 deg, and 4 mm at the piece) move together: one mechanism each. A
   mechanism's motion gives its hinge axis and pivot (the line the rotation turns about, the point on it nearest the
   mechanism) or its slide direction, and how far it went. A motion that is another mechanism's motion followed by a
   hinge of its own (a hood on a turret that turned too) is split into the parent and its own hinge.
   meshesA / meshesB: [{V, ix}] in the robot frame (x forward, y up, z right), same order and vertex counts.
   Returns {groups: [{parts: [{mesh, tris}], tris, box, motion, parent}], fixed, bent, notes} */
// 4x4 symmetric eigen (Jacobi): the largest eigenvalue's vector
function eig4max(A) {
  const a = A.map(r => r.slice()), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0; for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-22) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-30) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  let b = 0; for (let i = 1; i < 4; i++) if (a[i][i] > a[b][b]) b = i;
  return [v[0][b], v[1][b], v[2][b], v[3][b]];
}
const qRot = (q, p) => { const [w, x, y, z] = q, [px, py, pz] = p, tx = 2 * (y * pz - z * py), ty = 2 * (z * px - x * pz), tz = 2 * (x * py - y * px);
  return [px + w * tx + (y * tz - z * ty), py + w * ty + (z * tx - x * tz), pz + w * tz + (x * ty - y * tx)]; };
const qMul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const qInv = q => [q[0], -q[1], -q[2], -q[3]];
const qAngle = q => 2 * Math.acos(Math.min(1, Math.abs(q[0])));
// rigid fit (Horn 1987) of point pairs P -> Q: rotation quaternion q, translation t (Q = q P + t), RMS residual
function rigidFit(P, Q) {
  const n = P.length / 3; let pc = [0, 0, 0], qc = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pc[k] += P[i * 3 + k] / n; qc[k] += Q[i * 3 + k] / n; }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S[a][b] += (P[i * 3 + a] - pc[a]) * (Q[i * 3 + b] - qc[b]);
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, -xx + yy - zz, yz + zy], [xy - yx, zx + xz, yz + zy, -xx - yy + zz]];
  let q = eig4max(N); const l = Math.hypot(...q); q = q.map(x => x / l); if (q[0] < 0) q = q.map(x => -x);
  const rp = qRot(q, pc), t = [qc[0] - rp[0], qc[1] - rp[1], qc[2] - rp[2]];
  let e = 0; for (let i = 0; i < n; i++) { const r = qRot(q, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); e += (r[0] + t[0] - Q[i * 3]) ** 2 + (r[1] + t[1] - Q[i * 3 + 1]) ** 2 + (r[2] + t[2] - Q[i * 3 + 2]) ** 2; }
  return { q, t, rms: Math.sqrt(e / n), c: pc };
}
const apply = (T, p) => { const r = qRot(T.q, p); return [r[0] + T.t[0], r[1] + T.t[1], r[2] + T.t[2]]; };
// a motion as a hinge (axis, pivot nearest c, signed angle) or a slide (direction, distance)
function describe(T, c) {
  const ang = qAngle(T.q);
  if (ang < 0.5 * Math.PI / 180) { const d = Math.hypot(...T.t) || 1; return { move: 'lin', dir: T.t.map(x => x / d), dist: d }; }
  const s = Math.sin(ang / 2) || 1; let u = [T.q[1] / s, T.q[2] / s, T.q[3] / s], angle = ang; if (T.q[0] < 0) angle = -angle;
  // (I - R) p = t on the plane through c across the axis: least squares with u.p = u.c
  const R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => qRot(T.q, e)), A = [], b = [];
  for (let r = 0; r < 3; r++) { A.push([(r === 0) - R[0][r], (r === 1) - R[1][r], (r === 2) - R[2][r]]); b.push(T.t[r]); }
  A.push(u); b.push(u[0] * c[0] + u[1] * c[1] + u[2] * c[2]);
  const AtA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], Atb = [0, 0, 0];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { Atb[i] += A[r][i] * b[r]; for (let j = 0; j < 3; j++) AtA[i][j] += A[r][i] * A[r][j]; }
  const pivot = solve3(AtA, Atb), slide = u[0] * T.t[0] + u[1] * T.t[1] + u[2] * T.t[2];
  // one way to write each hinge: the axis points along +x, +y or +z (whichever it is closest to), the angle carries the sign
  let big = 0; for (let k = 1; k < 3; k++) if (Math.abs(u[k]) > Math.abs(u[big])) big = k;
  const flip = u[big] < 0 ? -1 : 1;
  return { move: 'rot', axis: u.map(x => x * flip), angle: flip * angle * 180 / Math.PI, pivot, slide: flip * slide };
}
function solve3(A, b) { const d = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = d(A) || 1e-12; return [0, 1, 2].map(k => d(A.map((r, i) => r.map((x, j) => j === k ? b[i] : x))) / D); }
function finishGroups(groups, opts, notes) {
  // tiny groups are usually loose hardware (a screw that moved between exports): left with the robot, reported
  const keep = groups.filter(g => g.tris >= (opts.minTris || 60));
  if (keep.length < groups.length) notes.push((groups.length - keep.length) + ' small moved pieces left with the robot');
  for (const g of keep) {
    const c = [(g.box[0] + g.box[3]) / 2, (g.box[1] + g.box[4]) / 2, (g.box[2] + g.box[5]) / 2];
    g.motion = describe(g.T, c); g.parent = -1;
  }
  // a group whose motion is another group's followed by a hinge of its own (a hood that rode on a turret)
  keep.forEach((g, i) => {
    if (g.motion.move !== 'rot') return;
    keep.forEach((P, j) => {
      // P turns about a vertical axis (a turret); g's own motion is judged after taking P's out
      if (i === j || g.parent >= 0 || P.parent >= 0 || P.motion.move !== 'rot' || Math.abs(P.motion.axis[1]) < 0.85) return;
      // A hood moved together with its turret has a mostly vertical *combined* axis. It cannot be the parent of
      // the purer vertical rotation. Otherwise iteration order reverses the real turret and hood ownership.
      if (Math.abs(P.motion.axis[1]) <= Math.abs(g.motion.axis[1]) + .005) return;
      // relative motion in the rest pose: P^-1 o g
      const qi = qInv(P.T.q), rel = { q: qMul(qi, g.T.q) }, tt = [g.T.t[0] - P.T.t[0], g.T.t[1] - P.T.t[1], g.T.t[2] - P.T.t[2]]; rel.t = qRot(qi, tt);
      const c = [(g.box[0] + g.box[3]) / 2, (g.box[1] + g.box[4]) / 2, (g.box[2] + g.box[5]) / 2], d = describe(rel, c);
      // it sits on P (inside its footprint) and its own hinge is level
      const onP = c[0] > P.box[0] - 0.05 && c[0] < P.box[3] + 0.05 && c[2] > P.box[2] - 0.05 && c[2] < P.box[5] + 0.05;
      // and P actually carries it: where the turret's turn takes its centre is closer to where it ended up than staying
      // put. A kicker or roller turning on its own axle inside the turret's box stays where it is; a hood rides around.
      const at = (T, p) => { const r = qRot(T.q, p); return [r[0] + T.t[0], r[1] + T.t[1], r[2] + T.t[2]]; }, gc = at(g.T, c), pc = at(P.T, c);
      const carried = Math.hypot(gc[0] - pc[0], gc[1] - pc[1], gc[2] - pc[2]) < Math.hypot(gc[0] - c[0], gc[1] - c[1], gc[2] - c[2]);
      if (onP && carried && d.move === 'rot' && Math.abs(d.axis[1]) < 0.3) { g.own = { motion: g.motion, T: g.T }; g.parent = j; g.motion = d; g.T = rel; }
    });
  });
  return keep;
}

/* The same robot exported twice, but not point for point the same (the CAD tessellated it again, ordered or merged the
   meshes differently): pieces are matched by shape. Each connected piece gets a description that does not depend on its
   triangles: surface area, centre, and the spread of its surface along its three main axes (area moments). A piece of
   the rest pose with a twin of the same shape at the same place stayed still. The others moved: their motion lines up
   their main axes (the sign of each axis from which way the surface leans along it) and centre. Lopsided pieces fix a
   group's motion first; symmetric or tiny ones (screws, rollers, washers) join the group whose motion lands them on a
   twin of the same shape. A group's motion is then refitted on all its pieces' centres and axis ends. */
function sym3(A) {   // 3x3 symmetric eigen (Jacobi): values high to low, vectors as columns
  const a = A.map(r => r.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 60; it++) {
    let p = 0, q = 1, m = Math.abs(a[0][1]); if (Math.abs(a[0][2]) > m) { p = 0; q = 2; m = Math.abs(a[0][2]); } if (Math.abs(a[1][2]) > m) { p = 1; q = 2; m = Math.abs(a[1][2]); }
    if (m < 1e-18) break;
    const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c;
    for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - sn * akq; a[k][q] = sn * akp + c * akq; }
    for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - sn * aqk; a[q][k] = sn * apk + c * aqk; }
    for (let k = 0; k < 3; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - sn * vkq; v[k][q] = sn * vkp + c * vkq; }
  }
  const o = [0, 1, 2].sort((x, y) => a[y][y] - a[x][x]);
  return { val: o.map(i => Math.max(0, a[i][i])), vec: o.map(i => [v[0][i], v[1][i], v[2][i]]) };
}
// area moments of every connected piece of a mesh list: [{mesh, tris, area, c, val, ax (signed main axes), box, sym}]
function shapeInfo(meshes, whole) {
  const out = [];
  meshes.forEach((m, mi) => {
    // whole: the mesh as one body (a pulley with its set screw is still round)
    const nT = (m.ix ? m.ix.length : m.V.length / 3) / 3, P = whole ? (() => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < m.V.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], m.V[i + k]); b[k + 3] = Math.max(b[k + 3], m.V[i + k]); } return { id: new Int32Array(nT), count: 1, box: [b] }; })() : (m.pieces || pieces(m.V, m.ix)), V = m.V, n = P.id.length, acc = Array.from({ length: P.count }, () => ({ a: 0, s: [0, 0, 0], M: [0, 0, 0, 0, 0, 0], tris: [] }));
    for (let t = 0; t < n; t++) {
      const k = P.id[t], A = acc[k]; A.tris.push(t);
      const i0 = (m.ix ? m.ix[t * 3] : t * 3) * 3, i1 = (m.ix ? m.ix[t * 3 + 1] : t * 3 + 1) * 3, i2 = (m.ix ? m.ix[t * 3 + 2] : t * 3 + 2) * 3, ar = area(V, i0, i1, i2);
      if (!(ar > 0)) continue;
      const x0 = V[i0], y0 = V[i0 + 1], z0 = V[i0 + 2], x1 = V[i1], y1 = V[i1 + 1], z1 = V[i1 + 2], x2 = V[i2], y2 = V[i2 + 1], z2 = V[i2 + 2];
      const sx = x0 + x1 + x2, sy = y0 + y1 + y2, sz = z0 + z1 + z2, f = ar / 12, Ms = A.M;
      A.a += ar; A.s[0] += ar * sx / 3; A.s[1] += ar * sy / 3; A.s[2] += ar * sz / 3;
      // exact second moment of a triangle's surface: area/12 (sum v v^T + s s^T)
      Ms[0] += f * (x0 * x0 + x1 * x1 + x2 * x2 + sx * sx); Ms[1] += f * (y0 * y0 + y1 * y1 + y2 * y2 + sy * sy); Ms[2] += f * (z0 * z0 + z1 * z1 + z2 * z2 + sz * sz);
      Ms[3] += f * (x0 * y0 + x1 * y1 + x2 * y2 + sx * sy); Ms[4] += f * (x0 * z0 + x1 * z1 + x2 * z2 + sx * sz); Ms[5] += f * (y0 * z0 + y1 * z1 + y2 * z2 + sy * sz);
    }
    acc.forEach((A, k) => {
      if (!(A.a > 0)) return;
      const c = A.s.map(x => x / A.a), C = [[A.M[0] / A.a - c[0] * c[0], A.M[3] / A.a - c[0] * c[1], A.M[4] / A.a - c[0] * c[2]], [0, A.M[1] / A.a - c[1] * c[1], A.M[5] / A.a - c[1] * c[2]], [0, 0, A.M[2] / A.a - c[2] * c[2]]];
      C[1][0] = C[0][1]; C[2][0] = C[0][2]; C[2][1] = C[1][2];
      const E = sym3(C), sd = E.val.map(Math.sqrt);
      // which way the surface leans along each axis (third moment of the triangle centres): signs the axes
      const sk = [0, 0, 0];
      for (const t of A.tris) { const i0 = (m.ix ? m.ix[t * 3] : t * 3) * 3, i1 = (m.ix ? m.ix[t * 3 + 1] : t * 3 + 1) * 3, i2 = (m.ix ? m.ix[t * 3 + 2] : t * 3 + 2) * 3, ar = area(V, i0, i1, i2);
        const g0 = (V[i0] + V[i1] + V[i2]) / 3 - c[0], g1 = (V[i0 + 1] + V[i1 + 1] + V[i2 + 1]) / 3 - c[1], g2 = (V[i0 + 2] + V[i1 + 2] + V[i2 + 2]) / 3 - c[2];
        for (let e = 0; e < 3; e++) { const d = g0 * E.vec[e][0] + g1 * E.vec[e][1] + g2 * E.vec[e][2]; sk[e] += ar * d * d * d; } }
      const sgn = sk.map((x, e) => { const r = x / A.a / Math.max(1e-9, sd[e] ** 3); return { s: r < 0 ? -1 : 1, clear: Math.abs(r) > 0.08 }; });
      let ax = E.vec.map((v, e) => v.map(x => x * sgn[e].s));
      // a right-handed frame: when the third axis's sign is unclear, it follows the other two
      const cr = [ax[0][1] * ax[1][2] - ax[0][2] * ax[1][1], ax[0][2] * ax[1][0] - ax[0][0] * ax[1][2], ax[0][0] * ax[1][1] - ax[0][1] * ax[1][0]];
      if (cr[0] * ax[2][0] + cr[1] * ax[2][1] + cr[2] * ax[2][2] < 0) { if (!sgn[2].clear) ax[2] = ax[2].map(x => -x); }
      const distinct = sd[0] - sd[1] > 0.04 * sd[0] + 0.001 && sd[1] - sd[2] > 0.04 * sd[0] + 0.001;
      // round (two spreads alike: a disc, a roller) or tiny: its turn cannot be read from its shape, it only joins a group.
      // Mirror-symmetric (an axis with no lean either way: a hood plate, a hopper box): its axes are known but not which
      // way round they point, so each reading is tried (axesMotions)
      const sym = !distinct || A.a < 4e-5, clear = sgn.map(x => x.clear);
      out.push({ mesh: mi, tris: A.tris, area: A.a, c, sd, ax, box: P.box[k], sym, clear, mirror: !sym && !(clear[0] && clear[1]), used: false });
    });
  });
  return out;
}
// alike: area within 5 %, spreads within 4 % of the largest + 2 mm (another export may tessellate curves differently)
const sameShape = (a, b) => Math.abs(a.area - b.area) < 0.05 * Math.max(a.area, b.area) + 2e-6 && a.sd.every((x, i) => Math.abs(x - b.sd[i]) < 0.04 * a.sd[0] + 0.002);
// rigid motions taking piece a's main axes and centre onto piece b's: one when a's axes are signed by its shape, else one
// per way round its unsigned axes can point (keeping a right-handed frame), the smallest turn first
function axesMotions(a, b) {
  const pts = (x, flip, L) => { L.push(...x.c); for (let e = 0; e < 3; e++) { const r = Math.max(x.sd[e], 0.003) * flip[e]; L.push(x.c[0] + x.ax[e][0] * r, x.c[1] + x.ax[e][1] * r, x.c[2] + x.ax[e][2] * r); } };
  const flips = [];
  for (const f0 of a.clear[0] ? [1] : [1, -1]) for (const f1 of a.clear[1] ? [1] : [1, -1]) flips.push([f0, f1, f0 * f1]);
  return flips.map(fl => { const P = [], Q = []; pts(a, [1, 1, 1], P); pts(b, fl, Q); const f = rigidFit(Float64Array.from(P), Float64Array.from(Q)); return { q: f.q, t: f.t }; })
    .sort((x, y) => qAngle(x.q) - qAngle(y.q));
}
// does motion T take piece a onto piece b (centre within tol, same spread in the same directions)?
function lands(T, a, b, tol) {
  const c = apply(T, a.c); if (Math.hypot(c[0] - b.c[0], c[1] - b.c[1], c[2] - b.c[2]) > tol) return false;
  // only axes whose spread differs from the other two have a direction (a disc's two axes in its plane can point anywhere)
  const tolS = 0.04 * a.sd[0] + 0.002, own = e => [0, 1, 2].every(k => k === e || Math.abs(a.sd[k] - a.sd[e]) > tolS);
  for (let e = 0; e < 3; e++) { if (a.sd[e] < 0.004 || !own(e)) continue; const d = qRot(T.q, a.ax[e]), w = b.ax.reduce((m, v, k) => Math.max(m, Math.abs(d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) * (Math.abs(b.sd[k] - a.sd[e]) < 0.04 * a.sd[0] + 0.002 ? 1 : 0)), 0); if (w < 0.97) return false; }
  return true;
}
function diffShapes(meshesA, meshesB, opts) {
  const notes = ['the two files are not point-for-point the same (tessellated or ordered differently): parts matched by shape'];
  const SA = shapeInfo(meshesA), SB = shapeInfo(meshesB);
  // B's pieces by where they are (5 cm cells), to find a twin near a point quickly
  const cell = 0.05, grid = new Map(), key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
  SB.forEach((b, i) => { const k = key(...b.c); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const near = (p, r) => { const L = [], n = Math.ceil(r / cell); const [x, y, z] = p.map(v => Math.floor(v / cell));
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) { const g = grid.get((x + i) + ',' + (y + j) + ',' + (z + k)); if (g) L.push(...g); } return L; };
  const twinAt = (a, p, tol, T) => { let best = -1, bd = 1e9; for (const i of near(p, tol)) { const b = SB[i]; if (b.used || !sameShape(a, b)) continue; const d = Math.hypot(b.c[0] - p[0], b.c[1] - p[1], b.c[2] - p[2]); if (d < tol && d < bd && (!T || lands(T, a, b, tol))) { bd = d; best = i; } } return best; };
  const I = { q: [1, 0, 0, 0], t: [0, 0, 0] };
  let fixed = 0; const moved = [];
  // still: a twin at the same place (big pieces first, so a big part is not taken by a small look-alike)
  SA.map((a, i) => i).sort((x, y) => SA[y].area - SA[x].area).forEach(i => { const a = SA[i], j = twinAt(a, a.c, 0.003, I); if (j >= 0) { SB[j].used = true; fixed += a.tris.length; } else moved.push(a); });
  // moved: lopsided pieces fix a motion (largest first); a piece joins a group whose motion lands it on a twin
  const rank = x => x.sym ? 2 : x.mirror ? 1 : 0;
  moved.sort((x, y) => (rank(x) - rank(y)) || (y.area - x.area));
  const groups = []; let bent = 0;
  const join = (g, a, j) => { SB[j].used = true; g.parts.push({ mesh: a.mesh, tris: a.tris }); g.pairs.push([a, SB[j]]); g.tris += a.tris.length; for (let k = 0; k < 3; k++) { g.box[k] = Math.min(g.box[k], a.box[k]); g.box[k + 3] = Math.max(g.box[k + 3], a.box[k + 3]); } };
  for (const a of moved) {
    let done = false;
    for (const g of groups) { const j = twinAt(a, apply(g.T, a.c), 0.005, g.T); if (j >= 0) { join(g, a, j); done = true; break; } }
    if (done) continue;
    // no group carries it and its own turn cannot be read from its shape (a lone screw, a rod): left with the robot. A
    // mechanism made only of round parts needs the point-for-point export
    if (a.sym) { bent += a.tris.length; continue; }
    // a new motion: the best twin of the same shape within 1.5 m
    let best = -1, bd = 1e9, bT = null;
    for (const j of near(a.c, 1.5)) { const b = SB[j]; if (b.used || b.sym || !sameShape(a, b)) continue; const T = axesMotions(a, b).find(T2 => lands(T2, a, b, 0.005)); if (!T) continue; const d = Math.hypot(b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]); if (d < bd) { bd = d; best = j; bT = T; } }
    if (best < 0) { bent += a.tris.length; continue; }
    const g = { T: bT, parts: [], pairs: [], tris: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; join(g, a, best); groups.push(g);
  }
  // each group's motion refitted on all its pieces (centres, and the axis ends of lopsided pieces)
  for (const g of groups) { const P = [], Q = [];
    for (const [a, b] of g.pairs) { P.push(...a.c); Q.push(...b.c); if (!a.sym && !a.mirror) for (let e = 0; e < 3; e++) { const r = Math.max(a.sd[e], 0.003); for (const [x, L] of [[a, P], [b, Q]]) L.push(x.c[0] + x.ax[e][0] * r, x.c[1] + x.ax[e][1] * r, x.c[2] + x.ax[e][2] * r); } }
    if (P.length >= 9) { const f = rigidFit(Float64Array.from(P), Float64Array.from(Q)); g.T = { q: f.q, t: f.t }; } }
  if (bent) notes.push(Math.round(bent) + ' triangles had no matching part in the moved file: left with the robot');
  const keep = finishGroups(groups, opts || {}, notes);
  return { groups: keep, fixed, bent, pieces: SA.length, notes, byShape: true };
}
/* Moving parts from each part's own motion. When both exports have the same parts in the same order (two exports of one
   assembly, at any detail level), each part's placement in the two files gives its motion exactly (motions[i]: rigid
   {q, t} in the robot frame, or null when it did not move). No shapes are guessed:
   - a part whose box corners moved under 1.5 mm stayed still; a round part that only spun about its own axis (a
     wheel, roller or bearing turned by a mate) counts as still too;
   - parts go together when their motions agree within 3 mm over the part; a round part also joins a group that
     carries it with only its own spin different;
   - lopsided, large parts first, so a group's motion is its frame's, not a spinning roller's. */
const corners = b => { const L = []; for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) L.push([x, y, z]); return L; };
const motionGap = (T1, T2, b) => Math.max(...corners(b).map(p => { const u = apply(T1, p), v = apply(T2, p); return Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); }));
const I0 = { q: [1, 0, 0, 0], t: [0, 0, 0] };
// a piece's shape after motion T (centre and axes moved, spreads unchanged)
const moveInfo = (a, T) => Object.assign({}, a, { c: apply(T, a.c), ax: a.ax.map(v => qRot(T.q, v)) });
// a mesh's bounding box (every vertex, as shapeInfo's whole-mesh box) and its surface area
function boxArea(m) { const V = m.V, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], n = triCount(m); let a = 0;
  for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { const v = V[i + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
  for (let t = 0; t < n; t++) { const ar = area(V, corner(m, t, 0), corner(m, t, 1), corner(m, t, 2)); if (ar > 0) a += ar; }
  return { box: b, area: a }; }
function diffMotions(meshes, motions, opts) {
  opts = opts || {}; const notes = [], items = []; let fixed = 0, spun = 0, total = 0;
  meshes.forEach((m, i) => {
    const T = motions[i], nt = (m.ix ? m.ix.length : m.V.length / 3) / 3; if (!nt) return;
    const ba = boxArea(m); if (!(ba.area > 0)) { fixed += nt; return; }
    const b = ba.box, area = ba.area; total += area;
    if (!T || motionGap(T, I0, b) < 0.0015) { fixed += nt; return; }
    const Wh = shapeInfo([m], true)[0];
    // spinning in place: a round part landing on itself (same centre, same axes) after its motion
    const round = Wh.sym, P = [Wh];
    if (round && lands(I0, Wh, moveInfo(Wh, T), 0.0015)) { fixed += nt; spun += nt; return; }
    items.push({ mesh: i, nt, T, box: b, P, round, area });
  });
  items.sort((x, y) => (x.round - y.round) || (y.area - x.area));
  const groups = [];
  for (const it of items) {
    let g = groups.find(G => motionGap(G.T, it.T, it.box) < 0.003);
    // a round part carried by a group, spinning on its own axis as well
    if (!g && it.round) g = groups.find(G => it.P.every(x => lands(G.T, x, moveInfo(x, it.T), 0.003)));
    if (!g) groups.push(g = { T: it.T, parts: [], tris: 0, area: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
    g.parts.push({ mesh: it.mesh, tris: Array.from({ length: it.nt }, (_, k) => k) }); g.tris += it.nt; g.area += it.area;
    for (let k = 0; k < 3; k++) { g.box[k] = Math.min(g.box[k], it.box[k]); g.box[k + 3] = Math.max(g.box[k + 3], it.box[k + 3]); }
  }
  if (spun) notes.push(Math.round(spun) + ' triangles only spun in place (wheels, rollers): left with the robot');
  // a mechanism is a real share of the robot: on a full robot export (Mirage) every mechanism was over 2 % of its surface
  // and chain links, belts and loose gears that moved were all under 0.05 %; under 0.5 % stays with the robot
  const minShare = opts.minShare != null ? opts.minShare : 0.005, small = groups.filter(g => g.area < minShare * total);
  if (small.length) notes.push(small.length + ' small moving parts (chains, belts, gears: under ' + (minShare * 100) + ' % of the robot) left with the robot');
  const keep = finishGroups(groups.filter(g => g.area >= minShare * total), opts, notes);
  return { groups: keep, fixed, bent: 0, pieces: meshes.length, notes, byParts: true };
}
// a rigid motion from two 4x4 column-major matrices (robot frame): M = B * A^-1, as {q, t}; null when it is not rigid
function motionOf(A, B) {
  const inv = m => { const a = m, o = new Array(16), r = [[a[0], a[4], a[8]], [a[1], a[5], a[9]], [a[2], a[6], a[10]]];
    const det = r[0][0] * (r[1][1] * r[2][2] - r[1][2] * r[2][1]) - r[0][1] * (r[1][0] * r[2][2] - r[1][2] * r[2][0]) + r[0][2] * (r[1][0] * r[2][1] - r[1][1] * r[2][0]); if (Math.abs(det) < 1e-12) return null;
    const c = (i, j) => { const m2 = r.filter((_, k) => k !== i).map(row => row.filter((_, k) => k !== j)); return ((i + j) % 2 ? -1 : 1) * (m2[0][0] * m2[1][1] - m2[0][1] * m2[1][0]); };
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i][j] = c(j, i) / det;
    const t = [a[12], a[13], a[14]], ti = [0, 1, 2].map(i => -(R[i][0] * t[0] + R[i][1] * t[1] + R[i][2] * t[2]));
    return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, ti[0], ti[1], ti[2], 1]; };
  const Ai = inv(A); if (!Ai) return null; const M = mul(B, Ai);
  // its 3x3 part must be a rotation (no scale or mirror) to be a part moving
  const cols = [0, 1, 2].map(k => [M[k * 4], M[k * 4 + 1], M[k * 4 + 2]]);
  if (cols.some(c => Math.abs(Math.hypot(...c) - 1) > 1e-3)) return null;
  const P = [], Q = []; for (const p of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]) { P.push(...p); Q.push(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]); }
  const f = rigidFit(Float64Array.from(P), Float64Array.from(Q)); return f.rms < 1e-4 ? { q: f.q, t: f.t } : null;
}
function diffPoses(meshesA, meshesB, opts) {
  opts = opts || {}; const still = opts.still || 0.0015, bentTol = opts.bent || 0.002, notes = [];
  // the same points in the same order: compare point for point. Otherwise (re-tessellated, re-ordered, merged differently)
  // match the pieces by their shape (diffShapes)
  if (meshesA.length !== meshesB.length || meshesA.some((A, i) => A.V.length !== meshesB[i].V.length)) return diffShapes(meshesA, meshesB, opts);
  const moved = [];   // {mesh, tris, T, c, box, n}
  let fixed = 0, bent = 0, nPieces = 0;
  for (let mi = 0; mi < meshesA.length; mi++) {
    const A = meshesA[mi], B = meshesB[mi];
    const P = A.pieces || pieces(A.V, A.ix), nt = P.id.length, byP = Array.from({ length: P.count }, () => []);
    for (let t = 0; t < nt; t++) byP[P.id[t]].push(t);
    for (let k = 0; k < P.count; k++) {
      nPieces++;
      const T = byP[k], vs = new Set(); for (const t of T) for (let j = 0; j < 3; j++) vs.add(A.ix ? A.ix[t * 3 + j] : t * 3 + j);
      const all = [...vs], step = Math.max(1, Math.floor(all.length / 96)), pick = []; for (let i = 0; i < all.length; i += step) pick.push(all[i]);
      let mx = 0; for (const v of pick) mx = Math.max(mx, Math.hypot(A.V[v * 3] - B.V[v * 3], A.V[v * 3 + 1] - B.V[v * 3 + 1], A.V[v * 3 + 2] - B.V[v * 3 + 2]));
      if (mx < still) { fixed += T.length; continue; }
      const Pp = new Float64Array(pick.length * 3), Qq = new Float64Array(pick.length * 3);
      pick.forEach((v, i) => { for (let j = 0; j < 3; j++) { Pp[i * 3 + j] = A.V[v * 3 + j]; Qq[i * 3 + j] = B.V[v * 3 + j]; } });
      const f = rigidFit(Pp, Qq);
      if (f.rms > bentTol) { bent += T.length; continue; }
      moved.push({ mesh: mi, tris: T, T: f, c: f.c, box: P.box[k], n: T.length, P: Pp, Q: Qq });
    }
  }
  // pieces moving the same way: one group per motion (largest pieces first, so a group's motion is a well-fitted one)
  moved.sort((a, b) => b.n - a.n);
  const groups = [];
  for (const p of moved) {
    // a piece goes with a group when the group's motion puts its own points where they went (a thin rod or a screw has
    // no well-defined turn of its own, but the group's motion still carries it)
    const fits = G => { let e = 0; for (let i = 0; i < p.P.length; i += 3) { const r = apply(G.T, [p.P[i], p.P[i + 1], p.P[i + 2]]); e = Math.max(e, Math.hypot(r[0] - p.Q[i], r[1] - p.Q[i + 1], r[2] - p.Q[i + 2])); } return e < 0.003; };
    let g = groups.find(fits);
    if (!g) groups.push(g = { T: p.T, parts: [], tris: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
    g.parts.push({ mesh: p.mesh, tris: p.tris }); g.tris += p.n; for (let k = 0; k < 3; k++) { g.box[k] = Math.min(g.box[k], p.box[k]); g.box[k + 3] = Math.max(g.box[k + 3], p.box[k + 3]); }
  }
  const keep = finishGroups(groups, opts, notes);
  return { groups: keep, fixed, bent, pieces: nPieces, notes };
}

// Compare every extra pose against the original CAD. Existing triangle assignments are stable: rediscovery reuses
// them, a new group takes only unassigned parts, and independent motion of a proper subset discovers a child.
function poseAddition(group,existing,owners){const hits=new Map(),parts=[];let total=0,fresh=0;
  for(const p of group.parts){const ids=[];for(const t of p.tris){const owner=owners[p.mesh]?.[t]||0;total++;if(owner>0)hits.set(owner-1,(hits.get(owner-1)||0)+1);else if(owner===0){ids.push(t);fresh++;}}if(ids.length)parts.push({mesh:p.mesh,tris:ids});}
  const dominant=[...hits].sort((a,b)=>b[1]-a[1])[0];
  function sameMotion(a,b){if(!a||a.move!==b.move)return false;const u=a.move==='rot'?a.axis:a.dir,v=b.move==='rot'?b.axis:b.dir,dot=u.reduce((n,x,i)=>n+x*v[i],0);if(Math.abs(dot)<.99)return false;
    if(a.move==='rot'){const d=a.pivot.map((x,i)=>x-b.pivot[i]),along=d.reduce((n,x,i)=>n+x*u[i],0);if(Math.hypot(...d.map((x,i)=>x-along*u[i]))>.005)return false;}return true;}
  if(dominant){const [index,n]=dominant,old=existing[index],same=sameMotion(old.motion,group.motion);
    if(n>=total*.95&&(!old.motion||n>=old.count*.95||same))return {reuse:index,parts};
    if(!fresh&&hits.size===1&&old.motion&&!same)return {parts:group.parts,parent:index};
    if(same&&n>=total*.8)return {reuse:index,parts};}
  return {parts};
}
// The game's size rules for a robot, from its CAD (2026 game manual, section 8.3): R102 nothing outside the frame
// perimeter as it starts; R104 a starting frame perimeter of at most 110 in and a height of at most 30 in; R105 nothing more
// than 12 in beyond the frame perimeter; R106 beyond it over one side only, within that side's width; R107 never taller
// than 30 in. Every mechanism counts as able to be out at the same time (the sim deploys a sliding hopper with the intake,
// and a hood or turret can move while it is out). Robot frame, metres: x forward, y up, z right.
//   frame: the ROBOT PERIMETER (bumpers are not part of it), either {front, back, right, left}, each side's distance from
//     the robot's centre, or {hx, hy}, half its length and width
//   startTop: the robot's height as it starts, every mechanism stowed
//   mechs: [{name, poses: [{u, box: {x0, x1, y1, z0, z1}}]}], each mechanism's parts at points of its travel (u 0: stowed)
// Parts within 1.5 cm of the frame count as inside it: the manual allows minor protrusions (bolt heads, panel lips), and the
// frame measured from the bumpers is a few mm wide of the real one (5829's hopper walls sit 11 mm past its 27 in frame).
const INCH = 0.0254, RULE = { perimeter: 110 * INCH, height: 30 * INCH, reach: 12 * INCH }, RULE_SLACK = 0.015;
function ruleCheck(frame, startTop, mechs) {
  const F = frame.front != null ? frame : { front: frame.hx, back: frame.hx, right: frame.hy, left: frame.hy };
  const SIDES = ['front', 'back', 'right', 'left'], past = b => ({ front: b.x1 - F.front, back: -F.back - b.x0, right: b.z1 - F.right, left: -F.left - b.z0 });
  const perimeter = 2 * (F.front + F.back + F.right + F.left), reach = { front: 0, back: 0, right: 0, left: 0 }, by = {}, stowedOut = [], twoSides = [];
  let top = startTop, topBy = null;
  for (const m of mechs || []) for (const p of m.poses || []) {
    const b = p.box; if (!b) continue;
    if (b.y1 > top + 1e-9) { top = b.y1; topBy = m.name; }
    const e = past(b), out = SIDES.filter(k => e[k] > RULE_SLACK);
    for (const k of out) if (e[k] > reach[k]) { reach[k] = e[k]; by[k] = m.name; }
    if (!p.u && out.length && !stowedOut.includes(m.name)) stowedOut.push(m.name);
    if (out.length > 1) { const t = twoSides.find(t => t.name === m.name); if (!t) twoSides.push({ name: m.name, sides: out }); else if (out.length > t.sides.length) t.sides = out; }   // the pose over the most sides
  }
  const sides = SIDES.filter(k => reach[k] > RULE_SLACK), far = sides.reduce((a, k) => reach[k] > reach[a] ? k : a, 'front');
  const rows = [
    { rule: 'R104', what: 'frame perimeter', value: perimeter, limit: RULE.perimeter, ok: perimeter <= RULE.perimeter },
    { rule: 'R104', what: 'height as it starts', value: startTop, limit: RULE.height, ok: startTop <= RULE.height },
    { rule: 'R107', what: 'highest at any time', value: top, limit: RULE.height, ok: top <= RULE.height, by: topBy },
    { rule: 'R105', what: 'farthest beyond the frame', value: reach[far], limit: RULE.reach, ok: reach[far] <= RULE.reach, side: sides.length ? far : null, by: by[far] || null },
    { rule: 'R106', what: 'sides it goes beyond the frame', sides, ok: sides.length <= 1 && !twoSides.length, twoSides },
    { rule: 'R102', what: 'inside the frame as it starts', ok: !stowedOut.length, out: stowedOut },
  ];
  return { ok: rows.every(r => r.ok), perimeter, startTop, top, topBy, reach, by, sides, rows };
}
G.RobotCAD = { ruleCheck, RULE, shooterGap, circleOf, cfgMatrix, asPivot, measure, sortChassis, weld, creaseNormals, pieces, sameBox, MOD_HALF, diffPoses, diffShapes, diffMotions, motionOf, shapeInfo, rigidFit, describe, plateLocks, plateFeatures, hopperRegion, meshBounds, shooterExit, poseAddition };
})(typeof window !== 'undefined' ? window : globalThis);
