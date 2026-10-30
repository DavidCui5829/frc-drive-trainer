// Read a robot-code repository: the standard config files every swerve team has (PathPlanner settings, YAGSL JSON,
// CTRE Tuner X TunerConstants in Java / C++ / Python) plus every numeric constant and lookup table (consts.mjs).
// Every value comes back as {v, src} so the report can point at the line it came from.
import fs from 'fs';
import path from 'path';
import { readConstants, readTables, listCode } from './consts.mjs';

const IN = 0.0254;
const rel = (root, p) => path.relative(root, p).replace(/\\/g, '/');
const V = (v, src) => (v == null || (typeof v === 'number' && !isFinite(v)) ? null : { v, src });

function findFiles(dir, test, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (/^(\.git|build|bin|node_modules|\.gradle|__pycache__)$/.test(e.name)) continue;
    const p = path.join(dir, e.name); if (e.isDirectory()) findFiles(p, test, out); else if (test(p)) out.push(p);
  }
  return out;
}

// PathPlanner GUI settings (deploy/pathplanner/settings.json): mass, MOI, bumper box, module offsets, drive gearing
export function readPathPlanner(root) {
  const f = findFiles(root, p => /pathplanner[\\/]settings\.json$/.test(p))[0]; if (!f) return null;
  const j = JSON.parse(fs.readFileSync(f, 'utf8')), s = k => j[k] != null ? { v: j[k], src: 'code ' + rel(root, f) + ' ' + k } : null;
  const out = { file: rel(root, f), mass: s('robotMass'), moi: s('robotMOI'), width: s('robotWidth'), length: s('robotLength'), trackwidth: s('robotTrackwidth'),
    wheelR: s('driveWheelRadius'), gearing: s('driveGearing'), maxSpeed: s('maxDriveSpeed'), motor: s('driveMotorType'), current: s('driveCurrentLimit'), cof: s('wheelCOF'),
    bumperOffsetX: s('bumperOffsetX'), bumperOffsetY: s('bumperOffsetY') };
  if (j.flModuleX != null) out.modules = { v: ['fl', 'fr', 'bl', 'br'].map(k => [j[k + 'ModuleX'], j[k + 'ModuleY']]), src: 'code ' + rel(root, f) + ' flModuleX..brModuleY' };
  out.autos = findFiles(path.dirname(f), p => /\.auto$/.test(p)).map(p => path.basename(p, '.auto'));
  out.paths = findFiles(path.dirname(f), p => /\.path$/.test(p)).length;
  return out;
}

// YAGSL (deploy/swerve/): module locations (inches), drive/steer ratios, wheel diameter (inches), current limits, motor types
export function readYAGSL(root) {
  const f = findFiles(root, p => /swerve[\\/]swervedrive\.json$/.test(p))[0]; if (!f) return null;
  const dir = path.dirname(f), J = p => JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8'));
  const sd = J('swervedrive.json'), pp = fs.existsSync(path.join(dir, 'modules/physicalproperties.json')) ? J('modules/physicalproperties.json') : {};
  const src = p => 'code ' + rel(root, path.join(dir, p));
  const mods = (sd.modules || []).map(m => ({ name: m, j: J('modules/' + m) }));
  const out = { file: src('swervedrive.json'), imu: V(sd.imu && sd.imu.type, src('swervedrive.json')) };
  if (mods.length) {
    out.modules = { v: mods.map(m => [m.j.location.front * IN, m.j.location.left * IN]), src: src('modules/' + mods[0].name) + ' location (in)' };
    out.driveMotor = V(mods[0].j.drive && mods[0].j.drive.type, src('modules/' + mods[0].name) + ' drive.type');
    out.steerMotor = V(mods[0].j.angle && mods[0].j.angle.type, src('modules/' + mods[0].name) + ' angle.type');
  }
  const cf = pp.conversionFactors || {}, ps = src('modules/physicalproperties.json');
  // older YAGSL files give `conversionFactor` numbers only; the gearRatio/diameter form is what the 2025+ generator writes
  out.driveRatio = V(cf.drive && cf.drive.gearRatio, ps + ' conversionFactors.drive.gearRatio');
  out.steerRatio = V(cf.angle && cf.angle.gearRatio, ps + ' conversionFactors.angle.gearRatio');
  out.wheelR = V(cf.drive && cf.drive.diameter && cf.drive.diameter * IN / 2, ps + ' conversionFactors.drive.diameter (in)');
  out.driveCurrent = V(pp.currentLimit && pp.currentLimit.drive, ps + ' currentLimit.drive');
  out.steerCurrent = V(pp.currentLimit && pp.currentLimit.angle, ps + ' currentLimit.angle');
  out.cof = V(pp.wheelGripCoefficientOfFriction, ps + ' wheelGripCoefficientOfFriction');
  if (fs.existsSync(path.join(dir, 'modules/pidfproperties.json'))) { const pid = J('modules/pidfproperties.json'); out.steerKP = V(pid.angle && pid.angle.p, src('modules/pidfproperties.json') + ' angle.p'); out.steerKD = V(pid.angle && pid.angle.d, src('modules/pidfproperties.json') + ' angle.d'); }
  return out;
}

// CTRE Tuner X swerve generator output (TunerConstants.java / .h / tuner_constants.py): names differ by language
const TUNER = {
  driveRatio: ['kDriveGearRatio', '_drive_gear_ratio'], steerRatio: ['kSteerGearRatio', '_steer_gear_ratio'], wheelR: ['kWheelRadius', '_wheel_radius'],
  speedAt12: ['kSpeedAt12Volts', 'speed_at_12_volts'], slipCurrent: ['kSlipCurrent', '_slip_current'], coupleRatio: ['kCoupleRatio', '_couple_ratio'],
  flX: ['kFrontLeftXPos', '_front_left_x_pos'], flY: ['kFrontLeftYPos', '_front_left_y_pos'], frX: ['kFrontRightXPos', '_front_right_x_pos'], frY: ['kFrontRightYPos', '_front_right_y_pos'],
  blX: ['kBackLeftXPos', '_back_left_x_pos'], blY: ['kBackLeftYPos', '_back_left_y_pos'], brX: ['kBackRightXPos', '_back_right_x_pos'], brY: ['kBackRightYPos', '_back_right_y_pos'] };
export function readTuner(root, C) {
  const f = findFiles(root, p => /(TunerConstants\.(java|h|hpp|cpp)|tuner_constants\.py)$/i.test(p))[0]; if (!f) return null;
  const out = { file: 'code ' + rel(root, f) };
  for (const [k, names] of Object.entries(TUNER)) for (const n of names) { const r = C.get(n); if (r && r.src.startsWith(rel(root, f))) { out[k] = { v: r.v, src: 'code ' + r.src }; break; } }
  // steer gains: `.withKP(100).withKI(0).withKD(0.5)` on the steerGains Slot0Configs
  const txt = fs.readFileSync(f, 'utf8'), g = txt.match(/steer_?[Gg]ains\s*(?::[^=]*)?=[^;]{0,400}/);
  if (g) { const ln = txt.slice(0, g.index).split('\n').length, kp = g[0].match(/with_?[kK]_?[pP]\(\s*([\d.]+)/), kd = g[0].match(/with_?[kK]_?[dD]\(\s*([\d.]+)/); if (kp) out.steerKP = { v: +kp[1], src: out.file + ':' + ln }; if (kd) out.steerKD = { v: +kd[1], src: out.file + ':' + ln }; }
  const sup = txt.match(/with_?[Ss]upply_?[Cc]urrent_?[Ll]imit\(\s*(?:Amps\.of\()?\s*([\d.]+)/); if (sup) out.supplyLimit = { v: +sup[1], src: out.file + ':' + txt.slice(0, sup.index).split('\n').length };
  if (out.flX) out.modules = { v: [['flX', 'flY'], ['frX', 'frY'], ['blX', 'blY'], ['brX', 'brY']].map(([x, y]) => [out[x] && out[x].v, out[y] && out[y].v]), src: out.flX.src };
  return out;
}

// everything in one go. root = repo root (or any folder inside it)
export function readCode(root) {
  const files = listCode(root), C = readConstants(root, files);
  const out = { root, pathplanner: readPathPlanner(root), yagsl: readYAGSL(root), tuner: readTuner(root, C), C, tables: readTables(root, C, files) };
  out.language = files.some(f => /\.java$/.test(f)) ? 'java' : files.some(f => /\.py$/.test(f)) ? 'python' : files.some(f => /\.(cpp|h)$/.test(f)) ? 'cpp' : null;
  out.drive = driveSummary(out);
  return out;
}

// one drivetrain description, CTRE first (it is the most complete), then YAGSL, then PathPlanner
export function driveSummary({ tuner: T, yagsl: Y, pathplanner: P }) {
  const pick = (...c) => c.find(x => x && x.v != null) || null;
  const mods = pick(T && T.modules, Y && Y.modules, P && P.modules), ax = k => Math.max(...mods.v.map(m => Math.abs(m[k])).filter(isFinite));
  const half = mods ? { modX: { v: ax(0), src: mods.src }, modY: { v: ax(1), src: mods.src } } : {};
  return { library: T ? 'ctre' : Y ? 'yagsl' : P ? 'pathplanner' : null, ...half,
    driveRatio: pick(T && T.driveRatio, Y && Y.driveRatio, P && P.gearing), steerRatio: pick(T && T.steerRatio, Y && Y.steerRatio),
    wheelR: pick(T && T.wheelR, Y && Y.wheelR, P && P.wheelR), speedAt12: pick(T && T.speedAt12, P && P.maxSpeed),
    slipCurrent: pick(T && T.slipCurrent), supplyLimit: pick(T && T.supplyLimit, Y && Y.driveCurrent, P && P.current),
    steerKP: pick(T && T.steerKP, Y && Y.steerKP), steerKD: pick(T && T.steerKD, Y && Y.steerKD),
    motor: pick(Y && Y.driveMotor, P && P.motor), cof: pick(P && P.cof, Y && Y.cof) };
}
