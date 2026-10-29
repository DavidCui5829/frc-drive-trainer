// Export a robot as the sim draws it to an AdvantageScope custom-robot folder: model.glb (everything that never moves),
// model_0.glb, model_1.glb, ... (one per moving component, at zero) and config.json.
// The robot is taken from the running page (the cleaned CAD, the add-on rollers, the sim's bumper pads and numbers, the
// MK5n modules and the hopper net), posed at zero (turret 0, intake in, hood at its minimum, which is where the original
// export had it baked into the turret) and put back into the source export's own model frame, so the source config.json
// (rotations, position, components' zeroedRotations / zeroedPosition) and the robot code's component poses still apply.
// The 9995 hood is baked into model_0 (the turret), as in the original export.
//   node tools/export_advantagescope.mjs <dist> <robot key> <source cad folder> <out folder> [alliance]
//   e.g. node tools/export_advantagescope.mjs dist 9995 cad/robots/9995 /tmp/Robot_Kraken blue
import { chromium } from 'playwright';
import fs from 'node:fs';import path from 'node:path';
import { mat4 } from 'gl-matrix';
import { cfgMatrix } from '../pipeline/robot_common.mjs';
const [distArg, robot, srcDir, outDir, alliance = 'blue'] = process.argv.slice(2);
if (!distArg || !robot || !srcDir || !outDir) { console.log('usage: node tools/export_advantagescope.mjs <dist> <robot> <source cad folder> <out folder> [alliance]'); process.exit(1); }
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), VENDOR = path.join(ROOT, 'tests', 'vendor');
const cfg = JSON.parse(fs.readFileSync(path.join(srcDir, 'config.json'), 'utf8'));
const Minv = Array.from(mat4.invert(mat4.create(), cfgMatrix(cfg.rotations, cfg.position)));   // sim robot frame -> source model frame
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });const errs = [];page.on('pageerror', e => errs.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' });
  if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
await page.addInitScript(([rb, al]) => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: rb, _v: 3, field: 'rebuilt', alliance: al, askedName: true, autoMode: 'off' })); }, [robot, alliance]);
await page.goto('file://' + path.resolve(distArg) + '/index.html', { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done && typeof playerMesh !== 'undefined' && playerMesh, null, { timeout: 200000 });
await page.addScriptTag({ path: path.join(ROOT, 'tools', 'vendor', 'GLTFExporter.js') });
// zero pose, empty hopper, a few frames so the net takes its resting shape
await page.evaluate(() => { hopClear(); RS.turret = 0; RS.slide = 0; RS.deploy = 0; RS.hoodDeg = RP.shot ? RP.shot.hoodMin : 0; });
await page.waitForTimeout(1500);
const res = await page.evaluate(async (Minv) => {
  RS.turret = 0; RS.slide = 0; RS.hoodDeg = RP.shot ? RP.shot.hoodMin : 0; animateComps(playerMesh); playerMesh.updateMatrixWorld(true);
  const rootInv = playerMesh.matrixWorld.clone().invert(), MI = new THREE.Matrix4().fromArray(Minv), C = playerMesh.userData.comps || {};
  const compNodes = Object.keys(C).sort().map(k => C[k].node);
  const under = (o, n) => { for (let p = o; p; p = p.parent) if (p === n) return true; return false; };
  const shown = o => { for (let p = o; p && p !== playerMesh.parent; p = p.parent) if (!p.visible) return false; return true; };
  // quantized attributes (KHR_mesh_quantization) come back as raw integers in this three.js: scale them back
  const k = a => !a.normalized ? 1 : a.array instanceof Int16Array ? 1 / 32767 : a.array instanceof Uint16Array ? 1 / 65535 : a.array instanceof Int8Array ? 1 / 127 : a.array instanceof Uint8Array ? 1 / 255 : 1;
  const plain = a => { const n = a.count, s = a.itemSize, out = new Float32Array(n * s), f = k(a), get = ['getX', 'getY', 'getZ', 'getW'];
    for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) out[i * s + j] = a[get[j]](i) * f; return new THREE.BufferAttribute(out, s); };
  const bake = (g, M) => { const o = new THREE.BufferGeometry();
    for (const nm of ['position', 'normal', 'uv', 'color']) if (g.attributes[nm]) o.setAttribute(nm, plain(g.attributes[nm]));
    if (g.index) o.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1));
    o.applyMatrix4(M); if (o.attributes.normal) o.normalizeNormals(); if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  const groups = [new THREE.Group(), ...compNodes.map(() => new THREE.Group())];let tris = groups.map(() => 0);
  playerMesh.traverse(o => { if (!o.isMesh || !shown(o) || !o.geometry || !o.geometry.attributes.position) return;
    let gi = 0;compNodes.forEach((n, i) => { if (under(o, n)) gi = i + 1; });
    const M = MI.clone().multiply(rootInv).multiply(o.matrixWorld), g = bake(o.geometry, M);
    if (M.determinant() < 0 && g.index) { const ix = g.index.array;for (let t = 0; t < ix.length; t += 3) { const a = ix[t + 1];ix[t + 1] = ix[t + 2];ix[t + 2] = a; } }
    const mat = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
    const m = new THREE.Mesh(g, mat);m.name = o.name || '';groups[gi].add(m);tris[gi] += (g.index ? g.index.count : g.attributes.position.count) / 3; });
  const ex = new THREE.GLTFExporter(), out = [];
  for (const g of groups) { const glb = await new Promise((ok, no) => { try { ex.parse(g, ok, { binary: true, onlyVisible: true, embedImages: true, truncateDrawRange: true }); } catch (e) { no(e); } });
    let s = '';const u = new Uint8Array(glb);for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));out.push(btoa(s)); }
  return { files: out, tris, comps: Object.keys(C).sort(), name: RP.name };
}, Minv);
fs.mkdirSync(outDir, { recursive: true });
res.files.forEach((b64, i) => fs.writeFileSync(path.join(outDir, i === 0 ? 'model.glb' : 'model_' + (i - 1) + '.glb'), Buffer.from(b64, 'base64')));
fs.writeFileSync(path.join(outDir, 'config.json'), JSON.stringify(cfg, null, 2) + '\n');
console.log(JSON.stringify({ robot: res.name, comps: res.comps, triangles: res.tris, files: fs.readdirSync(outDir).map(f => f + ' ' + (fs.statSync(path.join(outDir, f)).size / 1048576).toFixed(2) + ' MB') }));
console.log('ERRORS', JSON.stringify(errs));await browser.close();
