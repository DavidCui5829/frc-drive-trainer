// Fuel and imported community robots' parts (2026-12-19). The owner saw 6995's fuel inside its truss, polycarbonate and top
// bar, "from intake to the picture". Imported robots keep fuel out of their parts with one contact field per part (the CAD
// interior fields); this drives three published community robots and measures fuel against a reference field built from the
// model that is drawn: 6995 TIDE DYE (turret over a hopper), 9128 (dumper with a cage) and 2910 ReBlitz (dumper with an
// extending hopper). Checked: dropped and thrown fuel, a filled hopper, and the stored and intake fuel while the robot spins,
// drives and intakes a row of fuel. Before the fix 6995 had 1.1% of samples more than 3 cm into a part while moving and 2910
// placed each new fuel on its chassis plate (2,402 samples more than 5 cm in).
// The models come from tests/fixtures/community (list.json + <id>.glb) or COMMUNITY=<dir> if present, else they are fetched
// from the live site's public /api/robots once and cached in the OS temp directory. Offline with no cache: SKIP.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), VENDOR = path.join(ROOT, 'tests/vendor/'), DIST = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));
const IDS = (process.env.ROBOTS || 'c9ab4d0b8,cbef0544f,c4b17c446').split(','), SITE = 'https://frc-drive-trainer.davidcuizhh1.workers.dev';
let FIX = [process.env.COMMUNITY, path.join(ROOT, 'tests/fixtures/community')].find(d => d && fs.existsSync(path.join(d, 'list.json')));
if (!FIX) {
  FIX = path.join(os.tmpdir(), 'frc-drive-trainer-community'); fs.mkdirSync(FIX, { recursive: true });
  try {
    if (!fs.existsSync(path.join(FIX, 'list.json'))) { const r = await fetch(SITE + '/api/robots'); if (!r.ok) throw new Error('list ' + r.status); fs.writeFileSync(path.join(FIX, 'list.json'), await r.text()); }
    for (const id of IDS) { const f = path.join(FIX, id + '.glb'); if (fs.existsSync(f)) continue; const r = await fetch(SITE + '/api/robots?model=' + id); if (!r.ok) throw new Error(id + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  } catch (e) { console.log('SKIP community robots\' parts: could not fetch the published robots (' + e.message + '); set COMMUNITY=<dir> with list.json and <id>.glb'); process.exit(0); }
}
const LIST = JSON.parse(fs.readFileSync(FIX + '/list.json', 'utf8')), HAVE = new Set((LIST.robots || []).map(r => r.id));
const errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(robot) {
  const page = await b.newPage({ viewport: { width: 400, height: 300 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); const m = /\/api\/robots\?model=(c[0-9a-f]{8})/.exec(u); if (m) return r.fulfill({ path: FIX + '/' + m[1] + '.glb', contentType: 'model/gltf-binary' }); if (/\/api\/robots(\?|$)/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(LIST) }); if (/\/api\//.test(u)) return r.fulfill({ contentType: 'application/json', body: '{}' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
  await page.addInitScript(([r, L]) => { localStorage.setItem('drivetrainer5829community', JSON.stringify({ robots: L.robots, at: Date.now(), cached: [r] })); window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: r, _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', arena: false, askedName: true })); }, [robot, LIST]);
  await page.goto('file://' + DIST + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && LD.done, null, { timeout: 300000 });
  // the reference: the robot's own drawn model, one field per moving part (the moving intake left out with skipIntake)
  await page.evaluate(() => {
    window.__ref = skipIntake => {
      syncBotMesh(player, playerMesh); playerMesh.updateMatrixWorld(true);
      const M = playerMesh, inv = new THREE.Matrix4().copy(M.matrixWorld).invert(), groups = new Map(), v = new THREE.Vector3(), m = new THREE.Matrix4(), SRC = new Set(); ROBOT3D.traverse(q => { if (q.isMesh) SRC.add(q.geometry); });
      M.traverse(q => {
        if (!q.isMesh || !q.visible || q.userData.shadowProxy || !SRC.has(q.geometry) || (q.material?.name || '') === 'bumper') return; for (let p = q; p; p = p.parent) if (p.visible === false) return;
        let node = null; for (let p = q.parent; p && p !== M; p = p.parent) if (/^(comp_\d+|hood|tur_\d+(_hood)?|mech_\d+)$/.test(p.name)) { node = p; break; }
        const name = node ? node.name : 'chassis'; if (skipIntake && name === 'comp_1') return; let g = groups.get(name);
        if (!g) groups.set(name, g = { name, node, rest: node ? RobotCoordinates.localMatrix(M, node, new THREE.Matrix4()) : new THREE.Matrix4(), parts: [] });
        m.multiplyMatrices(inv, q.matrixWorld); const a = q.geometry.attributes.position, qq = a.normalized ? (a.array instanceof Int16Array ? 32767 : a.array instanceof Uint16Array ? 65535 : a.array instanceof Int8Array ? 127 : 255) : 1, V = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) v.set(a.getX(i) / qq, a.getY(i) / qq, a.getZ(i) / qq).applyMatrix4(m).toArray(V, i * 3);
        g.parts.push({ V, ix: q.geometry.index ? Uint32Array.from(q.geometry.index.array) : Uint32Array.from({ length: a.count }, (_, i) => i) });
      });
      const F = [...groups.values()].map(g => ({ ...g, F: RobotInterior.build(g.parts) })).filter(g => g.F), tmp = new THREE.Matrix4(), pt = new THREE.Vector3();
      // how far a fuel centred at (x, y, z) in the robot's frame is inside a part (its radius less its distance to the nearest surface)
      return (x, y, z) => { let d = 9, name = ''; for (const g of F) { if (g.node) RobotCoordinates.localMatrix(M, g.node, tmp).invert().premultiply(g.rest); else tmp.identity(); pt.set(x, z, -y).applyMatrix4(tmp); const e = RobotInterior.distance(g.F, pt.x, pt.y, pt.z); if (e < d) { d = e; name = g.name; } } return [BALL_R - d, name]; };
    };
  });
  return page;
}
for (const robot of IDS) {
  if (!HAVE.has(robot)) { console.log(robot, 'is no longer published: skipped'); continue; }
  const page = await open(robot);
  // 2. loose fuel
  const L = await page.evaluate(() => {
    startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; const P = player; let st = 777; Math.random = () => ((st = Math.imul(st, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const X = 7.0, Y = 2.6, TH = 0.3, c0 = Math.cos(TH), s0 = Math.sin(TH), place = () => { Object.assign(P, { x: X, y: Y, th: TH, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear(); };
    place(); balls = []; rebuildBallMesh(); for (let i = 0; i < 400; i++) __sim.step(); const depth = __ref(false);
    const out = { contacts: (RS.cadContacts || []).length };
    const run = (name, make) => {
      place(); const B = make().map(o => Object.assign(o, { q: new THREE.Quaternion(), m: BALL_M, w: 0, rvx: 0, rvy: 0, rvz: 0 })); balls = B; rebuildBallMesh(); window.__ap = () => ({ lx: 0, ly: 0, rx: 0 });
      const deep = B.map(() => 0); let worst = null;
      for (let i = 0; i < 4000 * 1.6; i++) {
        __sim.step(); if (i % 8) continue;
        B.forEach((o, k) => { if (o.st !== 'air' && o.st !== 'floor') return; const dx = o.x - P.x, dy = o.y - P.y, c = Math.cos(P.th), s = Math.sin(P.th), lx = dx * c + dy * s, ly = -dx * s + dy * c, [pen, part] = depth(lx, ly, o.z - (P.tz || 0)); if (pen > deep[k]) { deep[k] = pen; if (!worst || pen > worst.pen) worst = { pen: +pen.toFixed(3), part, at: [lx, ly, o.z].map(x => +x.toFixed(2)) }; } });
      }
      out[name] = { n: B.length, over3cm: deep.filter(x => x > 0.03).length, worst };
    };
    const at = (lx, ly) => [X + lx * c0 - ly * s0, Y + lx * s0 + ly * c0];
    run('drop', () => { const L = []; for (let x = -0.55; x <= 0.56; x += 0.1) for (let y = -0.5; y <= 0.51; y += 0.1) { const [wx, wy] = at(x, y); L.push({ x: wx, y: wy, z: 1.2 + ((x * 7 + y * 13) % 0.2), vx: 0, vy: 0, vz: 0, st: 'air' }); } return L; });
    run('throw', () => { const L = []; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const z of [0.25, 0.4, 0.55]) for (const off of [-0.25, 0, 0.25]) { const [wx, wy] = at(ax * 1.0 + (ay ? off : 0), ay * 1.0 + (ax ? off : 0)), vlx = -ax * 4, vly = -ay * 4; L.push({ x: wx, y: wy, z, vx: vlx * c0 - vly * s0, vy: vlx * s0 + vly * c0, vz: 1.0, st: 'air' }); } return L; });
    return out;
  });
  console.log(robot, 'loose fuel', JSON.stringify(L));
  ok(L.contacts >= 3, robot + ': its part contact fields are loaded (' + L.contacts + ')');
  ok(L.drop.over3cm === 0 && L.throw.over3cm === 0, robot + ': no dropped or thrown fuel goes more than 3 cm into a part (' + JSON.stringify({ drop: L.drop, throw: L.throw }) + ')');
  // 3 and 4. the hopper filled with the intake down, then emptied by shooting
  const H = await page.evaluate(() => {
    const P = player, h = hubOf(ownAl()); let st = 11; Math.random = () => ((st = Math.imul(st, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    balls = []; rebuildBallMesh(); Object.assign(P, { x: h.x - 3.0, y: h.y, th: RP.kind === 'dumper' ? Math.PI : 0, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear();
    window.__ap = () => { RS.want = true; RS.shoot = false; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 4000; i++) __sim.step();
    let k = 0; for (let tries = 0; tries < 600 && k < RP.cap; tries++) { const o = { x: 0, y: 0, z: -5, vx: 0, vy: 0, vz: 0, rvx: 0, rvy: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'held' }; if (hopAdd(o, (Math.random() - 0.5) * 0.4)) { balls.push(o); k++; } for (let i = 0; i < 200; i++) __sim.step(); }
    rebuildBallMesh(); window.__ap = () => { RS.want = false; RS.shoot = false; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 2000; i++) __sim.step();
    syncBotMesh(player, playerMesh); playerMesh.updateMatrixWorld(true);
    const depth = __ref(true), held = RS.held;
    const sd = RS.hb.map(o => { const [pen, part] = depth(o.hx, o.hy, o.hz); return { pen: +pen.toFixed(3), part, at: [o.hx, o.hy, o.hz].map(x => +x.toFixed(3)) }; }).sort((a, b) => b.pen - a.pen);
    const stored = { n: sd.length, over3cm: sd.filter(q => q.pen > 0.03).length, max: sd.length ? sd[0].pen : 0, worst: sd[0] || null };
    const overRoof = RS.hb.filter(o => o.hz > hopCeil(o.hx, o.hy) + 0.02).length;
    return { held, stored, overRoof };
  });
  console.log(robot, 'hopper', JSON.stringify(H));
  const DY = await page.evaluate(() => {
    const P = player; let st = 5; Math.random = () => ((st = Math.imul(st, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    balls = []; rebuildBallMesh(); Object.assign(P, { x: 3.0, y: 6.0, th: 0, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear();
    window.__ap = () => { RS.want = true; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 4000; i++) __sim.step();
    let k = 0; const want = Math.round(RP.cap * 0.7); for (let tries = 0; tries < 600 && k < want; tries++) { const o = { x: 0, y: 0, z: -5, vx: 0, vy: 0, vz: 0, rvx: 0, rvy: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'held' }; if (hopAdd(o, (Math.random() - 0.5) * 0.4)) { balls.push(o); k++; } for (let i = 0; i < 100; i++) __sim.step(); }
    rebuildBallMesh(); const depth = __ref(false), res = {};
    const sample = (tag, steps, ctl) => { const pens = []; let worst = null, n = 0, roof = 0; for (let i = 0; i < steps; i++) { window.__ap = () => ctl(i); __sim.step(); if (i % 8) continue; syncBotMesh(player, playerMesh); playerMesh.updateMatrixWorld(true);
        for (const [kind, L] of [['stored', RS.hb], ['intake', RS.intakeQ]]) for (const o of L) { if (o.hx == null) continue; const [pen, part] = depth(o.hx, o.hy, o.hz); n++; pens.push(pen); if (kind === 'stored' && o.hz > hopCeil(o.hx, o.hy) + 0.02) roof++; if (!worst || pen > worst.pen) worst = { kind, pen: +pen.toFixed(3), part, at: [o.hx, o.hy, o.hz].map(x => +x.toFixed(3)), t: i }; } }
      pens.sort((a, b) => a - b); res[tag] = { samples: n, over3cm: pens.filter(x => x > 0.03).length, over5cm: pens.filter(x => x > 0.05).length, p99: n ? +pens[Math.floor(n * 0.99)].toFixed(3) : 0, overRoof: roof, worst }; };
    sample('spin+drive', 4000 * 5, i => { RS.want = true; const a = Math.floor(i / 2000) % 4; return [{ lx: 0, ly: 1, rx: 0 }, { lx: 0, ly: 0, rx: 1 }, { lx: 1, ly: -1, rx: -1 }, { lx: 0, ly: -1, rx: 0.6 }][a]; });
    // intake: a row of fuel on the floor ahead, driven through with the intake down
    Object.assign(P, { x: 2.5, y: 6.0, th: 0, vx: 0, vy: 0, w: 0 }); const row = []; for (let j = 0; j < 14; j++) for (const dy of [-0.2, 0, 0.2]) row.push({ x: 3.4 + j * 0.2, y: 6.0 + dy, z: BALL_R, vx: 0, vy: 0, vz: 0, rvx: 0, rvy: 0, rvz: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'floor' });
    balls = balls.filter(o => o.st === 'held').concat(row); rebuildBallMesh();
    sample('intake', 4000 * 4, () => { RS.want = true; return { lx: 0, ly: 0.6, rx: 0 }; });
    res.slide = RS.slide; res.held = RS.held; res.cap = RP.cap; res.kind = RP.kind; return res;
  });
  console.log(robot, 'moving', JSON.stringify(DY));
  ok(H.held >= 20, robot + ': the hopper fills (' + H.held + ')');
  // the top of the hopper (or its net) holds the pile: no stored fuel sits on the robot's top rails outside the net (the
  // owner's picture of 6995 after a roof that gave way to its parts, 2026-12-19)
  ok(H.overRoof === 0 && DY['spin+drive'].overRoof <= DY['spin+drive'].samples * 0.001 && DY.intake.overRoof <= DY.intake.samples * 0.001, robot + ': stored fuel stays under the hopper top or net (' + JSON.stringify([H.overRoof, DY['spin+drive'].overRoof, DY.intake.overRoof]) + ')');
  ok(H.stored.over3cm === 0, robot + ': stored fuel is no more than 3 cm into a part (' + JSON.stringify(H.stored) + ')');
  // moving: a fuel squeezed between two parts can sit up to 3 cm in, and a fuel the turret sweeps can be briefly deeper (6995:
  // 0-433 of 220,000 samples over 3 cm, at most 2 over 5 cm), so: almost none more than 5 cm in (0.05%), and 99% within 3.5 cm
  // (before the fix 6995 had a fuel 7 cm into its truss the whole time: 1.1% of samples over 5 cm, 99th percentile 7.1 cm)
  for (const k of ['spin+drive', 'intake']) { const M = DY[k]; ok(M.samples > 1000 && M.over5cm <= M.samples * 0.0005 && M.p99 <= 0.035, robot + ': ' + k + ': stored and intake fuel stay out of its parts (' + JSON.stringify(M) + ')'); }
  await page.close();
}
await b.close();
console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS community robots\' parts: loose, stored and intake fuel stay out of them while they drive, spin and intake'); process.exit(ck.length || errs.length ? 1 : 0);
