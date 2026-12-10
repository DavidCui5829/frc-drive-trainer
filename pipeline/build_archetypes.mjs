// Generic robots for the robot types the sim had no team CAD for (docs/FRC_GAME_HISTORY.md "How the simulator's robots
// line up"): each model is built from parts by pipeline/archetypes/gen.js, then put through the page's own robot editor
// (the path a team's CAD takes: measured, mechanisms by name, values, the shooter tuned, contacts built) and saved as
// robots/<key>/profile.json + model.glb, which build.py adds to the robot menu.
//
//   python3 build.py && node pipeline/build_archetypes.mjs [dist] [--only key,key]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { serveSite } from '../tests/support/static-site.mjs';
import { ARCHETYPES } from './archetypes/specs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), VENDOR = path.join(ROOT, 'tests', 'vendor');
const argv = process.argv.slice(2), oi = argv.indexOf('--only'), only = oi >= 0 ? argv.splice(oi, 2)[1].split(',') : null;
const dist = path.resolve(argv[0] || path.join(ROOT, 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const site = await serveSite(dist);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url();
  for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
  if (u.startsWith(site.origin) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  return r.abort(); });
const page = await ctx.newPage(), errs = [], T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { const t = m.text(); if (/^\[arch\]|rror|Tuning|tun|calib/i.test(t)) log('page:', t.slice(0, 300)); });
await page.addInitScript(() => { if (localStorage.getItem('drivetrainer5829') === null) localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', field: 'rebuilt', _v: 3, askedName: true, quality: 'low', driverName: 'Builder' })); });
await page.goto(site.origin + '/index.html', { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
log('page ready');
await page.addScriptTag({ path: path.join(VENDOR, 'GLTFExporter.js') });
await page.addScriptTag({ path: path.join(HERE, 'archetypes', 'gen.js') });
await page.evaluate(() => { window.__noReload = 1; window.__noDraw = 1; nav('rimport'); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archetype-'));
const report = [];
for (const A0 of ARCHETYPES) {
  if (only && !only.includes(A0.key)) continue;
  const A = JSON.parse(JSON.stringify(A0));   // plain data for the page (no functions)
  const glb = await page.evaluate(async S => { const root = makeArchetype(S.model);
    const u = new Uint8Array(await new Promise(ok => new THREE.GLTFExporter().parse(root, ok, { binary: true }))); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }, A);
  const f = path.join(tmp, A.key + '.glb'); fs.writeFileSync(f, Buffer.from(glb, 'base64'));
  await page.evaluate(() => { nav('rimport'); });
  log(A.key, 'model', fs.statSync(f).size, 'bytes');
  await page.setInputFiles('#riFileIn', f);
  await page.waitForFunction(() => RI_EDITOR.src && !RI_EDITOR.busy && RI_EDITOR.M, null, { timeout: 120000 });
  log(A.key, 'read');
  // mechanisms: the editor's suggestions by name, with the pivots, travel and drive the model was built with
  const mech = await page.evaluate(S => { __ri.go(2); document.querySelector('#riPanel [data-kind="' + S.kind + '"]').click();
    const E = RI_EDITOR, out = [];
    // the spec's settings by part type, in order (the first 'hood' setting to the first hood the editor found, ...)
    const left = (S.mechs || []).slice();
    for (const m of E.mechs) { const k = left.findIndex(x => x.type === m.type), set = k >= 0 ? left.splice(k, 1)[0] : {};
      if (set.pivot) { m.pivot = set.pivot; m.pivotSet = true; }
      if (set.travel != null) m.travel = set.travel; if (set.flip != null) m.flip = set.flip; if (set.drive) m.drive = set.drive;
      m.ver++; out.push({ type: m.type, pivot: m.pivot, travel: m.travel, drive: m.drive, flip: m.flip, parent: m.parent }); }
    return { mechs: out, unused: left.map(x => x.type), M: (({ modX, modY, hx, hy, frameHX, frameHY, heightCAD, belly, bumperBottom, notes }) => ({ modX, modY, hx, hy, frameHX, frameHY, heightCAD, belly, bumperBottom, notes }))(E.M) }; }, A);
  // values: what the editor measured, with this robot's capacity, rates, drive and mass
  const vals = await page.evaluate(S => { __ri.go(3); const E = RI_EDITOR, v = E.vals;
    Object.assign(v, { team: '9' + String(S.n).padStart(3, '0'), name: S.name }, S.vals || {});
    if (S.drive) v.drive = Object.assign({}, v.drive, S.drive);
    return (({ cap, fireRate, intakeRate, hopLength, hopWidth, hopFloor, hopTop, hopCX, hopCY, shotX, shotZ, shotWidth, shotY, exitMethod, top, mass, moi, drive }) => ({ cap, fireRate, intakeRate, hopLength, hopWidth, hopFloor, hopTop, hopCX, hopCY, shotX, shotZ, shotWidth, shotY, exitMethod, top, mass, moi, drive: drive && drive.type }))(v); }, A);
  log(A.key, 'values', JSON.stringify(vals));
  const saved = await page.evaluate(async () => { const t0 = performance.now(); const st = setInterval(() => console.log('[arch] status', Math.round(performance.now() - t0), ($('riStatus') || {}).textContent), 15000);
    try { const ok = await __ri.saveDraft(); return { ok, ms: Math.round(performance.now() - t0), status: $('riStatus').textContent }; } finally { clearInterval(st); } });
  log(A.key, 'saved', JSON.stringify(saved));
  const res = await page.evaluate(async () => { const d = RI_EDITOR.draft; if (!d) return { error: $('riStatus').textContent };
    const f = await __riDraftIO.draftFile(d.key); return { key: d.key, tris: d.tris, size: d.size, file: f }; });
  if (res.error) { console.log(A.key, 'FAILED:', res.error); report.push({ key: A.key, error: res.error }); continue; }
  // the robot pack: the draft's profile under this robot's own key, no team number (a generic robot)
  const P = res.file.draft.profile, key = A.key, dir = path.join(ROOT, 'robots', key); fs.mkdirSync(dir, { recursive: true });
  Object.assign(P, { key, team: null, name: A.name, model: 'robot_' + key }, A.profile || {});
  if (A0.patch) A0.patch(P);
  const info = { num: A.label, name: A.name, loc: A.loc, tags: A.tags, about: A.about, generic: true };
  fs.writeFileSync(path.join(dir, 'model.glb'), Buffer.from(res.file.glb, 'base64'));
  fs.writeFileSync(path.join(dir, 'profile.json'), JSON.stringify({ key, generated: 'pipeline/build_archetypes.mjs', info, profile: P, model: { file: 'model.glb' } }, null, 1) + '\n');
  const r = { key, tris: res.tris, kb: Math.round(res.size / 1024), measured: mech.M, mechs: mech.mechs, vals, cap: P.cap, height: P.height, kind: P.kind, turrets: P.turrets ? P.turrets.length : P.kind === 'turret' ? 1 : 0 };
  report.push(r); console.log(JSON.stringify(r));
  await page.evaluate(() => { RI_EDITOR.src = null; RI_EDITOR.draft = null; RI_EDITOR.key = null; });
}
console.log('page errors:', errs.length ? errs.slice(0, 5) : 'none');
// with --only, the other robots' entries are kept
const RP = path.join(ROOT, 'robots', 'ARCHETYPES_REPORT.json');let prev = [];try { prev = only ? JSON.parse(fs.readFileSync(RP, 'utf8')) : []; } catch (e) {}
const merged = ARCHETYPES.map(a => report.find(r => r.key === a.key) || prev.find(r => r.key === a.key)).filter(Boolean);
fs.writeFileSync(RP, JSON.stringify(merged, null, 1) + '\n');
await browser.close(); await site.close();
