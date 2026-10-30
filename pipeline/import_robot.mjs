// Import a team robot: CAD + robot code -> robots/<key>/profile.json (+ model.glb, report.md), which build.py adds to the
// robot menu. See README section 6.6.
//
//   node pipeline/import_robot.mjs robots/1234 [--cad <folder|glb>] [--code <repo>] [--no-model] [--out <dir>]
//
// robots/1234/robot.json describes the robot (kind, component roles, overrides). Without it a draft is written from
// what the CAD and code show, and nothing else happens: edit it, then run again.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { readCode } from './import/code.mjs';
import { loadCad, measure } from './import/measure.mjs';
import { buildProfile, reportMd, ROLES, ROLE_KIND } from './import/profile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), flag = n => { const i = argv.indexOf(n); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; }, has = n => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
const cadArg = flag('--cad'), codeArg = flag('--code'), outArg = flag('--out'), noModel = has('--no-model');
const dir = argv[0]; if (!dir) { console.error('usage: node pipeline/import_robot.mjs robots/<team> [--cad <folder|glb>] [--code <repo>] [--no-model] [--out <dir>]'); process.exit(2); }
fs.mkdirSync(dir, { recursive: true });
const specFile = path.join(dir, 'robot.json'), out = outArg || dir;
const spec = fs.existsSync(specFile) ? JSON.parse(fs.readFileSync(specFile, 'utf8')) : null;
const at = p => p == null ? null : path.isAbsolute(p) ? p : path.resolve(spec ? dir : process.cwd(), p);
const cadPath = cadArg ? path.resolve(cadArg) : at(spec && spec.cad), codePath = codeArg ? path.resolve(codeArg) : at(spec && spec.code);
const key = (spec && spec.key) || path.basename(path.resolve(dir));

const code = codePath && fs.existsSync(codePath) ? readCode(codePath) : null;
if (codePath && !code) console.log('!! code folder not found:', codePath);
const cadDoc = cadPath && fs.existsSync(cadPath) ? await loadCad(cadPath, (spec && spec.frame) || {}) : null;
if (cadPath && !cadDoc) console.log('!! CAD not found:', cadPath);
const cad = cadDoc ? measure(cadDoc, (spec && spec.measure) || {}) : null;
if (code) console.log('code:', code.language, '| PathPlanner', !!code.pathplanner, '| YAGSL', !!code.yagsl, '| CTRE TunerConstants', !!code.tuner, '| tables', code.tables.map(t => t.name).join(', ') || 'none');
if (cad) console.log('cad:', cad.name, '| modules', Object.keys(cad.modules).length, '| bumper', (2 * cad.hx).toFixed(3), 'x', (2 * cad.hy).toFixed(3), 'm | height', cad.heightCAD.toFixed(3), 'm | components', cad.comps.length);

if (!spec) {
  // draft robot.json: guess the kind from the code, one role per CAD component in the order the kind animates
  const has = re => code && code.C.decl.some(d => re.test(d.full));
  const kind = has(/Turret/i) ? 'turret' : has(/Hood/i) ? 'dumper' : 'none', n = cad ? cad.comps.length : 0;
  const draft = { key, team: key.replace(/\D/g, '') || key, name: key + ' · ' + (kind === 'none' ? 'drive base' : kind === 'turret' ? 'turret shooter' : 'dumper'), kind,
    cad: cadPath ? path.relative(dir, cadPath).replace(/\\/g, '/') : null, code: codePath ? path.relative(dir, codePath).replace(/\\/g, '/') : null,
    components: Array.from({ length: n }, (_, i) => ({ role: ROLES[kind][i] || 'fixed' })), model: { build: {} }, set: {},
    info: { title: cad ? cad.name : key, loc: code ? path.basename(codePath) + ' robot code' : '', tags: [] } };
  fs.writeFileSync(specFile, JSON.stringify(draft, null, 2) + '\n');
  console.log('wrote a draft', specFile, '(kind "' + kind + '", ' + n + ' components). Check the kind and the component roles, then run again.');
  process.exit(0);
}

const { profile, sources, notes } = buildProfile({ spec, code, cad });
// model: reuse an asset that build.py already ships, or build one from the CAD with build_robot.mjs
let model = null;
if (spec.model && spec.model.asset) profile.model = spec.model.asset;
else if (cadDoc && fs.statSync(cadPath).isDirectory()) {
  profile.model = 'robot_' + key; model = { file: 'model.glb' };
  const roles = (spec.components || []).map(c => c.role), want = ROLES[spec.kind || 'turret'];
  // build_robot names components comp_0.. in output order; the page expects the kind's order (profile.ROLES)
  const order = [...want.map(r => roles.indexOf(r)).filter(i => i >= 0), ...roles.map((r, i) => i).filter(i => !want.includes(roles[i]))];
  const meta = { ...(spec.model && spec.model.build || {}), order, comps: order.map(i => ({ kind: ROLE_KIND[roles[i]] || 'fixed' })) };
  if (noModel) console.log('skipping the model build (--no-model)');
  else {
    const env = { ...process.env, ...Object.fromEntries(Object.entries(spec.model && spec.model.env || {}).map(([k, v]) => [k, String(v)])) };
    const heap = (spec.model && spec.model.heapMB) || 8000;
    console.log('building the model (build_robot.mjs) ...');
    const r = spawnSync(process.execPath, ['--max-old-space-size=' + heap, path.join(HERE, 'build_robot.mjs'), cadPath, path.resolve(out, 'model.glb'), JSON.stringify(meta)], { cwd: HERE, env, stdio: 'inherit' });
    if (r.status !== 0) { console.error('!! build_robot.mjs failed'); process.exit(1); }
  }
} else notes.push('no AdvantageScope folder: the robot is drawn as the MK5n drive base until a model is built or model.asset is set');

const info = { num: spec.team || key, name: (spec.info && spec.info.title) || (cad && cad.name) || key, loc: (spec.info && spec.info.loc) || 'Imported robot', tags: (spec.info && spec.info.tags && spec.info.tags.length) ? spec.info.tags : ['Imported', ...(spec.kind === 'turret' ? ['Turret'] : spec.kind === 'dumper' ? ['Aims with the chassis'] : ['Drive base only'])] };
Object.assign(profile, { key, name: spec.name || key, team: spec.team || null });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'profile.json'), JSON.stringify({ key, info, model, profile, sources, notes }, null, 1) + '\n');
fs.writeFileSync(path.join(out, 'report.md'), reportMd({ key, profile, sources, notes, code, cad }));
const n = s => Object.values(sources).filter(x => x.startsWith(s)).length;
console.log(`profile ${key}: ${n('code')} values from code, ${n('cad')} from CAD, ${n('robot.json')} from robot.json, ${n('template')} from the template robot`);
for (const x of notes) console.log('  - ' + x);
console.log('wrote', path.join(out, 'profile.json'), 'and report.md');
