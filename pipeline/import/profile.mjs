// Build a sim robot profile (one ROBOTS entry) from robot.json + the team code + the CAD.
// Each value is chosen in this order and its source recorded:
//   1. robot.json `set` (a literal, or an expression over the team's code constants)
//   2. found in the team code (PathPlanner, YAGSL / CTRE, named constants, lookup tables)
//   3. measured from the CAD
//   4. the existing sim robot of the same kind (template: 9995 for a turret shooter, 5829 for a dumper)
// so the profile always runs, and the report lists every templated value for the team to check.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { evaluate } from './consts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEG = Math.PI / 180;
export const TEMPLATE = { turret: '9995', dumper: '5829', none: 'mk5n' };
// component roles each mechanism kind drives, in the comp_N order the page animates (robot-assembly code)
export const ROLES = { turret: ['turret', 'intake-slide'], dumper: ['hood', 'intake-slapdown', 'hopper-slide'], none: [] };
export const ROLE_KIND = { turret: 'turret', 'intake-slide': 'slide', hood: 'hood', 'intake-slapdown': 'slapdown', 'hopper-slide': 'fixed', fixed: 'fixed' };

// the built-in 2026 robots as the page defines them (src/games/rebuilt.js, the game that takes imported robots)
export function simRobots(src = path.join(ROOT, 'src/games/rebuilt.js'), name = 'RB_ROBOTS') {
  const s = fs.readFileSync(src, 'utf8'), at = s.indexOf('const ' + name + '='), a = at + ('const ' + name + '=').length, b = s.indexOf('}}};', a) + 3;  /* the table literal ends with the last robot's shot block */
  if (at < 0 || b < 3) throw new Error(name + ' not found in ' + src);
  return new Function('IN', 'TAU', 'return ' + s.slice(a, b).trim().replace(/;$/, ''))(0.0254, Math.PI * 2);
}

const clone = o => JSON.parse(JSON.stringify(o));
const getP = (o, p) => p.split('.').reduce((x, k) => x == null ? x : x[k], o);
function setP(o, p, v) { const ks = p.split('.'); let x = o; for (const k of ks.slice(0, -1)) x = x[k] ??= {}; x[ks[ks.length - 1]] = v; }
function leaves(o, pre = '', out = []) { for (const [k, v] of Object.entries(o)) { const p = pre ? pre + '.' + k : k; if (v && typeof v === 'object' && !Array.isArray(v)) leaves(v, p, out); else out.push(p); } return out; }

// constants by name pattern: first match with the shortest qualified name wins, others are listed as alternatives
function byName(code, re, test = () => true) {
  if (!code) return null; const c = code.C.find(re).filter(r => typeof r.v === 'number' && test(r)); if (!c.length) return null;
  c.sort((a, b) => a.name.length - b.name.length); return { v: c[0].v, src: 'code ' + c[0].src + ' ' + c[0].name.split('.').pop(), alt: c.slice(1).map(r => r.name) };
}
const tableBy = (code, re) => code && code.tables.find(t => re.test(t.name) && t.pts.length >= 2);
const r4 = x => Math.round(x * 1e4) / 1e4;

export function buildProfile({ spec, code, cad, robots = simRobots() }) {
  const kind = spec.kind || 'turret'; if (!TEMPLATE[kind]) throw new Error('kind must be one of ' + Object.keys(TEMPLATE).join(', '));
  const T = clone(robots[TEMPLATE[kind]]), P = {}, src = {}, notes = [];
  for (const k of ['key', 'name', 'team', 'model', 'recolor']) delete T[k];
  // start from the template, every leaf marked
  Object.assign(P, T); for (const p of leaves(T)) src[p] = 'template ' + TEMPLATE[kind];
  const put = (p, v, s) => { if (v == null || (typeof v === 'number' && !isFinite(v))) return false; setP(P, p, typeof v === 'number' ? r4(v) : v); src[p] = s; for (const q of Object.keys(src)) if (q.startsWith(p + '.')) delete src[q]; return true; };
  const from = (p, r, f = x => x) => r ? put(p, f(r.v), r.src) : false;

  // ---- CAD (3) then code (2) override the template; robot.json (1) goes last
  const m = cad;
  if (m) {
    for (const k of ['modX', 'modY', 'hx', 'hy', 'frameHX', 'frameHY', 'heightCAD', 'belly', 'bumperBottom', 'cgH']) put(k, m[k], 'cad measured');
    put('height', m.heightCAD, 'cad measured (top of the robot at rest)');
    notes.push(...m.notes.map(n => 'CAD: ' + n));
  }
  if (code) {
    const pp = code.pathplanner, d = code.drive;
    if (pp) { from('mass', pp.mass); from('moi', pp.moi); }
    if (!pp || !pp.mass) from('mass', byName(code, /ROBOT_MASS|robotMass/i));
    if (!m) { from('modX', d.modX); from('modY', d.modY); if (pp) { from('hx', pp.length, x => x / 2); from('hy', pp.width, x => x / 2); } }
    if (getP(P, 'moi') == null || src.moi.startsWith('template')) { const L = 2 * (P.hx || 0.42), W = 2 * (P.hy || 0.42); if (!pp || !pp.moi) put('moi', P.mass * (L * L + W * W) / 12, 'estimate m(L²+W²)/12 (no robotMOI in PathPlanner settings)'); }
    // frame size from the code beats the module-offset rule
    from('frameHX', byName(code, /FRAME_(SIZE_)?(X|LENGTH)$/i, r => r.dim === 'len' || r.v < 1.5), x => x / 2);
    from('frameHY', byName(code, /FRAME_(SIZE_)?(Y|WIDTH)$/i, r => r.dim === 'len' || r.v < 1.5), x => x / 2);
    if (kind !== 'none') {
      const hh = tableBy(code, /hub.*hood|hood.*hub/i), hr = tableBy(code, /hub.*(shoot|rpm|flywheel|speed|velocity)|(shoot|rpm|flywheel).*hub/i);
      const fh = tableBy(code, /(ferry|pass).*hood|hood.*(ferry|pass)/i), fr = tableBy(code, /(ferry|pass).*(shoot|rpm|flywheel|speed|velocity)|(shoot|rpm|flywheel).*(ferry|pass)/i);
      for (const [p, t] of [['shot.hubHood', hh], ['shot.hubRpm', hr], ['shot.ferryHood', fh], ['shot.ferryRpm', fr]]) if (t) put(p, t.pts.map(([x, y]) => [r4(x), r4(y)]), 'code ' + t.src + ' ' + t.name);
      const hoods = [hh, fh].filter(Boolean).flatMap(t => t.pts.map(q => q[1]));
      from('shot.hoodMin', byName(code, /HOOD_MIN_(DEG|ANGLE)/i)) || (hoods.length && put('shot.hoodMin', Math.min(...hoods), 'code: lowest hood angle in the tables'));
      from('shot.hoodMax', byName(code, /HOOD_MAX_(DEG|ANGLE)/i)) || (hoods.length && put('shot.hoodMax', Math.max(...hoods), 'code: highest hood angle in the tables'));
      from('shot.hubMin', byName(code, /MIN_HUB_(SHOOTING_)?DIST/i)) || (hh && put('shot.hubMin', hh.pts[0][0], 'code ' + hh.src + ' first table distance'));
      from('shot.hubMax', byName(code, /MAX_HUB_(SHOOTING_)?DIST/i)) || (hh && put('shot.hubMax', hh.pts[hh.pts.length - 1][0], 'code ' + hh.src + ' last table distance'));
      from('shot.ferryMin', byName(code, /MIN_(FERRY|PASS)_DIST/i)) || (fh && put('shot.ferryMin', fh.pts[0][0], 'code ' + fh.src + ' first table distance'));
      from('shot.ferryMax', byName(code, /MAX_(FERRY|PASS)_DIST/i)) || (fh && put('shot.ferryMax', fh.pts[fh.pts.length - 1][0], 'code ' + fh.src + ' last table distance'));
      from('shot.minShot', byName(code, /MIN_HUB_SHOT_DIST/i));
      from('shot.tolM', byName(code, /HUB_AIM_TOL/i)); from('shot.ferryTolM', byName(code, /(FERRY|PASS)_AIM_TOL/i));
      from('shot.idle', byName(code, /ALLIANCE_IDLE_RPM/i)); from('shot.floor', byName(code, /FIRING_FLOOR_FRACTION/i)); from('shot.dip', byName(code, /SHOT_DIP_RPM/i));
      from('shot.z', byName(code, /SHOOTER_HEIGHT/i, r => r.v > 0.1 && r.v < 1.5));
      from('shot.hoodTol', byName(code, /Hood\w*\.(ANGLE_|POSITION_)?TOLERANCE_DEG/i));
      from('shot.trenchLook', byName(code, /TRENCH_LOOKAHEAD/i));
    }
    if (kind === 'turret') {
      const mg = byName(code, /Turret\w*\.\w*LIMIT_MARGIN/i), mgv = mg ? mg.v : 0, mgs = mg ? ' + ' + mg.src.split(' ').pop() : '';
      const lo = byName(code, /Turret\w*\.MIN_\w*(DEG|ANGLE)\w*$/i), hi = byName(code, /Turret\w*\.MAX_\w*(DEG|ANGLE)\w*$/i);
      if (lo) put('turret.min', (lo.v + mgv) * DEG, lo.src + mgs); if (hi) put('turret.max', (hi.v - mgv) * DEG, hi.src + (mg ? ' - margin' : ''));
      from('turret.tolDeg', byName(code, /Turret\w*\.ANGLE_TOLERANCE_DEG/i));
      const off = code.C.find(/TURRET_OFFSET$/i).find(r => r.xy);
      if (off) { put('turret.x', off.xy[0].v, 'code ' + off.src + ' TURRET_OFFSET'); put('turret.y', off.xy[1].v, 'code ' + off.src + ' TURRET_OFFSET'); }
    }
  }
  // component pivots from the CAD, by role
  const comps = spec.components || [];
  if (m && kind === 'turret') {
    const ti = comps.findIndex(c => c.role === 'turret'), pv = ti >= 0 && m.comps[ti] && m.comps[ti].pivot;
    if (pv) { if (src['turret.x'].startsWith('template')) { put('turret.x', pv[0], 'cad turret component pivot'); put('turret.y', -pv[2], 'cad turret component pivot'); } put('turret.z', pv[1], 'cad turret component pivot'); }
  }
  if (kind !== 'none') { const want = ROLES[kind]; for (const r of want) if (!comps.some(c => c.role === r)) notes.push('no component tagged "' + r + '": that part will not move'); }

  // ---- robot.json `set` (1)
  for (const [p, v] of Object.entries(spec.set || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && (v.code || v.table)) {
      if (!code) { notes.push('set ' + p + ': needs the robot code (--code)'); continue; }
      if (v.table) { const t = code.tables.find(t => t.name === v.table); if (!t) { notes.push('set ' + p + ': no table ' + v.table); continue; } put(p, t.pts.map(([x, y]) => [r4(x * (v.scaleX || 1)), r4(y * (v.scale || 1) + (v.add || 0))]), 'robot.json → code ' + t.src + ' ' + t.name); continue; }
      const used = [];
      try {
        const q = evaluate(v.code, n => { const r = code.C.get(n); if (r) used.push(r.src); return r || undefined; });
        put(p, (q.v * (v.scale ?? 1) + (v.add || 0)) * (v.unit === 'deg' ? DEG : v.unit === 'in' ? 0.0254 : 1), 'robot.json → code ' + (used.join(', ') || v.code) + ' (' + v.code + ')');
      } catch (e) { notes.push('set ' + p + ': ' + e.message); }
    } else put(p, v, 'robot.json');
  }
  // derived: the sim reads the hop/intake extension from the intake reach
  if (kind === 'turret' && src['push.ext'] && !src['push.ext'].startsWith('template')) { if (src['intake.reach'].startsWith('template')) put('intake.reach', P.push.ext, 'derived: = push.ext'); if (P.hop && P.hop.ext && src['hop.ext.len'].startsWith('template')) put('hop.ext.len', P.push.ext, 'derived: = push.ext'); if (src['app.front0']?.startsWith('template')) notes.push('app.front0 (front of the retracted pushout) comes from 9995: measure it from your CAD'); }
  // sanity
  if (P.hx && P.frameHX && P.frameHX > P.hx) notes.push('frame half length ' + P.frameHX + ' m is larger than the bumper half length ' + P.hx + ' m');
  if (P.mass && (P.mass < 20 || P.mass > 80)) notes.push('mass ' + P.mass + ' kg looks wrong (FRC robots are about 50-70 kg with bumpers and battery)');
  if (P.height && P.height > 0.5652) notes.push('height ' + P.height + ' m: the robot will not fit under the trench (0.5652 m)');
  P.kind = kind;
  return { profile: P, sources: src, notes };
}

// markdown report: what came from where
export function reportMd({ key, profile, sources, notes, code, cad }) {
  const g = { 'robot.json': [], code: [], cad: [], estimate: [], template: [] };
  for (const [p, s] of Object.entries(sources).sort()) { const v = JSON.stringify(getP(profile, p)); const k = s.startsWith('robot.json') ? 'robot.json' : s.startsWith('code') ? 'code' : s.startsWith('cad') ? 'cad' : s.startsWith('template') ? 'template' : 'estimate'; g[k].push(`| \`${p}\` | ${v.length > 60 ? v.slice(0, 57) + '…' : v} | ${s} |`); }
  const sec = (t, k) => g[k].length ? `\n## ${t} (${g[k].length})\n\n| Field | Value | Source |\n|---|---|---|\n${g[k].join('\n')}\n` : '';
  let d = '';
  if (code && code.drive && code.drive.library) {
    const D = code.drive, f = (n, x, u = '') => x ? `| ${n} | ${typeof x.v === 'number' ? r4(x.v) : x.v}${u} | ${x.src} |` : `| ${n} | — | not found |`;
    d = `\n## Drivetrain in the code (${D.library}; not applied: every robot drives on the sim's MK5n model)\n\n| | Value | Source |\n|---|---|---|\n` +
      [f('Module half spacing X', D.modX, ' m'), f('Module half spacing Y', D.modY, ' m'), f('Drive ratio', D.driveRatio), f('Steer ratio', D.steerRatio), f('Wheel radius', D.wheelR, ' m'), f('Free speed at 12 V', D.speedAt12, ' m/s'), f('Drive motor', D.motor), f('Drive current limit', D.supplyLimit, ' A'), f('Slip current', D.slipCurrent, ' A'), f('Steer kP', D.steerKP), f('Wheel COF', D.cof)].join('\n') + '\n';
  }
  const autos = code && code.pathplanner && code.pathplanner.autos.length ? `\nPathPlanner autos found (not imported yet): ${code.pathplanner.autos.join(', ')}\n` : '';
  return `# Robot import report: ${key}\n\nKind: **${profile.kind}**. Code: ${code ? code.root + ' (' + (code.language || '?') + ')' : 'none'}. CAD: ${cad ? cad.name : 'none'}.\n` +
    (notes.length ? `\n## Check these\n\n${notes.map(n => '- ' + n).join('\n')}\n` : '') +
    sec('From robot.json', 'robot.json') + sec('From the robot code', 'code') + sec('Measured from the CAD', 'cad') + sec('Estimated', 'estimate') +
    sec('From the template robot: check each one against your robot', 'template') + d + autos;
}
