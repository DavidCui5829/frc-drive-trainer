// Fuel and the built-in robots' parts (2026-11-30). The owner saw fuel go through 5829's small shooter rollers. The built-in
// robots collided as boxes: fuel thrown at their sides or dropped on them went up to 7.5 cm into their frame edges, hopper
// walls and top bars (9995's closed top let it fall into the hopper), and fuel on its way to 5829's shooter was drawn on a
// straight line through its hopper's back wall and its navy shooter roller. Now each built-in robot carries contact fields
// of its parts (assets/<model>_ri.bin, made by pipeline/robot_contacts.mjs from its model and add-on), as imports do.
// 1. The shipped fields were made from the models in assets/ (their sizes and FNV hashes match).
// 2. 5829 and 9995 load them; fuel dropped on them (132, a grid over and past the footprint) and thrown at their four sides at
//    three heights (36) never gets more than 3 cm into a part (a reference field built in the page from the drawn model).
// 3. 5829 shooting: the fuel on its way to the shooter is drawn along the channel its parts leave, within the foam's squeeze
//    (at most 6 cm into a part: its channel is 12.5 cm wide for 15 cm fuel and its entrance 7 cm; median 3.6 cm; the
//    straight line went 7.5 cm, its centre on a part's surface). The last 8 cm before the
//    exit are left out: the exit is the profile's (the shot starts there), 4.4 cm inside the CAD shooter, and the drawn
//    way eases into it along the shot's direction (tests/shotsmooth.mjs).
// 4. Their hoppers work as before: filled with the intake down they hold at least 33 (5829; 36 until its net ended at the hood, 2026-12-24) and 45 (9995; 50 until its net got its own height, 2026-12-23), and shooting
//    empties them (every stored fuel fired within 7 s).
// 5. Stored fuel meets the parts too: in the full hopper none is more than 3 cm into a part (the box let 5829's back row
//    sit on its small feeder rollers, up to 6.6 cm in, and 9995's top layer 4-5 cm up through its closed top).
//                                                                              node tests/robotparts.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), VENDOR = path.join(ROOT, 'tests/vendor/'), DIST = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));
const errs = [], ck = [], ok = (c, m) => { if (!c) ck.push(m); };
// 1. the files the fields were made from
const fnv = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
for (const model of ['r5829', 'r9995']) {
  const b = fs.readFileSync(path.join(ROOT, 'assets', model + '_ri.bin')), n = b.readUInt32LE(4), H = JSON.parse(b.subarray(8, 8 + n));
  for (const f of H.from) { const src = fs.readFileSync(path.join(ROOT, 'assets', f.file)); ok(src.length === f.bytes && fnv(src) === f.fnv, model + ': its contact fields were made from the current ' + f.file + ' (run node pipeline/robot_contacts.mjs ' + model + ')'); }
}
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(robot) {
  const page = await b.newPage({ viewport: { width: 400, height: 300 } }); page.on('pageerror', e => errs.push(robot + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(r => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: r, _v: 3, field: 'rebuilt', alliance: 'blue', autoMode: 'off', quality: 'low', arena: false, askedName: true })); }, robot);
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
for (const robot of ['5829', '9995']) {
  const page = await open(robot);
  // 2. loose fuel
  const L = await page.evaluate(() => {
    startFromMenu('free'); closeMenu(); paused = true; CDOWN.t = 0; const P = player; let st = 777; Math.random = () => ((st = Math.imul(st, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const X = 7.0, Y = 2.6, TH = 0.3, c0 = Math.cos(TH), s0 = Math.sin(TH), place = () => { Object.assign(P, { x: X, y: Y, th: TH, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear(); };
    place(); balls = []; rebuildBallMesh(); for (let i = 0; i < 400; i++) __sim.step(); const depth = __ref(false);
    const out = { parts: (RP._partF || []).map(F => F.name).join(' '), contacts: (RS.cadContacts || []).length };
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
  ok(/chassis/.test(L.parts) && L.contacts >= 3, robot + ': its part contact fields are loaded and posed (' + L.parts + ')');
  ok(L.drop.over3cm === 0 && L.throw.over3cm === 0, robot + ': no dropped or thrown fuel goes more than 3 cm into a part (' + JSON.stringify({ drop: L.drop, throw: L.throw }) + ')');
  // 3 and 4. the hopper filled with the intake down, then emptied by shooting
  const H = await page.evaluate(() => {
    const P = player, h = hubOf(ownAl()); let st = 11; Math.random = () => ((st = Math.imul(st, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    balls = []; rebuildBallMesh(); Object.assign(P, { x: h.x - 3.0, y: h.y, th: RP.kind === 'dumper' ? Math.PI : 0, vx: 0, vy: 0, w: 0 }); resetMech(); hopClear();
    window.__ap = () => { RS.want = true; RS.shoot = false; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 4000; i++) __sim.step();
    let k = 0; for (let tries = 0; tries < 600 && k < RP.cap; tries++) { const o = { x: 0, y: 0, z: -5, vx: 0, vy: 0, vz: 0, rvx: 0, rvy: 0, q: new THREE.Quaternion(), m: BALL_M, w: 0, st: 'held' }; if (hopAdd(o, (Math.random() - 0.5) * 0.4)) { balls.push(o); k++; } for (let i = 0; i < 200; i++) __sim.step(); }
    rebuildBallMesh(); window.__ap = () => { RS.want = false; RS.shoot = false; return { lx: 0, ly: 0, rx: 0 }; }; for (let i = 0; i < 2000; i++) __sim.step();
    syncBotMesh(player, playerMesh); playerMesh.updateMatrixWorld(true);
    const depth = __ref(true), held = RS.held, g0 = GAME.shotsFired, O = [0, 0, 0], feed = []; let worst = null;
    const sd = RS.hb.map(o => { const [pen, part] = depth(o.hx, o.hy, o.hz); return { pen: +pen.toFixed(3), part, at: [o.hx, o.hy, o.hz].map(x => +x.toFixed(3)) }; }).sort((a, b) => b.pen - a.pen);
    const stored = { n: sd.length, over3cm: sd.filter(q => q.pen > 0.03).length, max: sd.length ? sd[0].pen : 0, worst: sd[0] || null };
    window.__ap = () => { RS.want = false; RS.shoot = true; return { lx: 0, ly: 0, rx: 0 }; };
    for (let i = 0; i < 4000 * 7; i++) {
      __sim.step(); if (i % 4 || RP.kind !== 'dumper') continue; syncBotMesh(player, playerMesh); playerMesh.updateMatrixWorld(true); const e = (tick % 80) * PH;
      for (const o of RS.feedQ) { if (o.staged) continue; feedDrawLocal(o, e, O); if (Math.hypot(O[0] - RP.shot.x, O[2] - RP.shot.z) < 0.08) continue; const [pen, part] = depth(O[0], O[1], O[2]); feed.push(pen); if (!worst || pen > worst.pen) worst = { pen: +pen.toFixed(3), part, at: O.map(x => +x.toFixed(3)) }; }
    }
    feed.sort((a, b) => a - b);
    return { held, stored, fired: GAME.shotsFired - g0, left: RS.held, feed: feed.length ? { n: feed.length, p50: +feed[feed.length >> 1].toFixed(3), max: +feed.at(-1).toFixed(3), worst } : null };
  });
  console.log(robot, 'hopper', JSON.stringify(H));
  ok(H.held >= (robot === '5829' ? 33 : 45) && H.left === 0 && H.fired >= H.held, robot + ': the hopper fills (' + H.held + ') and shooting empties it (' + H.fired + ' fired, ' + H.left + ' left)');
  ok(H.stored.over3cm === 0, robot + ': stored fuel is no more than 3 cm into a part (' + JSON.stringify(H.stored) + ')');
  if (robot === '5829') ok(H.feed && H.feed.max <= 0.06, '5829: fuel on its way to the shooter is drawn along the channel, at most 6 cm into a part (' + JSON.stringify(H.feed) + ')');
  await page.close();
}
await b.close();
console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join('; ') : 'PASS built-in robots\' parts: loose and stored fuel stay out of them, 5829\'s feed follows its channel, hoppers fill and empty ERRORS []'); process.exit(ck.length || errs.length ? 1 : 0);
