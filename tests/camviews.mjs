// What the pictures must show (2026-12-22), on the 2026, 2023 and practice fields:
//  - overhead: the whole field and the robots against its walls, under the scoreboard, at any window shape and view angle
//  - chase camera: what hides the robot goes whole (the hub with its net posts, the alliance wall with its rail and signs),
//    and only what this field has (2023 lost a corner of its charge station where a 2026 hub would stand)
//  - driver stations: 2023's are where FIRST's CAD has them, and red starts in front of its own
//  - Low graphics: every flat part of the field is lit by its own faces (thin plates were black)
//  - robots: no bumper faces left in the model's own colour (red patches in blue bumpers); the hubs' nets are netting
//  - practice field: no ball starts where it already counts
//   node tests/camviews.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor/', import.meta.url).pathname, dir = path.resolve(process.argv[2] || 'dist'), errs = [], ck = [], out = {}, ok = (c, m) => { if (!c) ck.push(m); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(at, set, size = { width: 960, height: 540 }) {
  const page = await b.newPage({ viewport: size }); page.on('pageerror', e => errs.push(at + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.addInitScript(set => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ _set3: 1, _v: 3, robot: '5829', field: 'rebuilt', alliance: 'blue', station: 2, autoMode: 'off', askedName: true, ...set })); }, set);
  await page.goto('file://' + dir + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && (S.field === 'practice' || FMAP.ready && FIELD3D) && LD.done, null, { timeout: 150000 });
  await page.evaluate(() => { startFromMenu('free'); closeMenu(); CDOWN.t = 0; paused = true; updateHud?.(); });
  return page;
}
// the field's corners and a robot's top against each end wall, as seen from overhead: all below the scoreboard and on screen
const overhead = page => page.evaluate(() => { const bad = []; for (const al of ['blue', 'red']) for (const fov of [40, 65, 85]) { S.alliance = al; S.fov = fov; camMode = 'top'; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); updateCamera(0.02); camera.updateMatrixWorld(true);
  const bar = [...document.querySelectorAll('#bcast,#score')].filter(e => getComputedStyle(e).display !== 'none').reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
  for (const [x, y, z] of [[0, 0, 0], [L, 0, 0], [0, W, 0], [L, W, 0], [0.45, 0.45, 0.6], [L - 0.45, 0.45, 0.6], [0.45, W - 0.45, 0.6], [L - 0.45, W - 0.45, 0.6]]) { const v = fp(x, y, z).project(camera), px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight; if (px < 0 || px > innerWidth || py < bar - 26 || py > innerHeight) bad.push(al + ' ' + fov + ' ' + [x, y].map(n => n.toFixed(1)) + ' -> ' + px.toFixed(0) + ',' + py.toFixed(0) + ' (bar ' + bar.toFixed(0) + ')'); } }
  S.alliance = 'blue'; S.fov = 65; return bad; });
// which structures the chase camera leaves out with the robot at (x, y)
const cutAt = (page, x, y) => page.evaluate(([x, y]) => { camMode = 'chase'; look.chaseFront = false; Object.assign(player, { x, y, th: 0 }); updateCamera(0.02); return CUT.names ? [...CUT.names].sort() : CUT.n.value ? ['boxes:' + CUT.n.value] : []; }, [x, y]);
await Promise.all([
  (async () => { const p = await open('2026', { gfx: 'high' });
    for (const [w, h] of [[960, 540], [844, 390], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); const bad = await overhead(p); ok(!bad.length, '2026 overhead at ' + w + 'x' + h + ': ' + bad.slice(0, 2).join('; ')); }
    await p.setViewportSize({ width: 960, height: 540 });
    out.hub = await cutAt(p, 5.95, 4.03); ok(out.hub.join() === 'hub-blue', 'behind the hub, left out: ' + out.hub); out.wall = await cutAt(p, 0.6, 2.5); ok(out.wall.includes('W-blue') && !out.wall.includes('hub-blue'), 'at the wall, left out: ' + out.wall);
    // the net's posts stand 0.745 m to the side of the hub's middle and 0.87 m out: inside its boxes; the signs and rail over the wall inside the wall's
    out.whole = await p.evaluate(() => { const B = cutBoxes(), inn = (n, x, y, z) => B.some(b => b[6] === n && x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]), h = FL.hubs.find(q => q.alliance === 'blue'); return { post: [-1, 1].every(s => inn('hub-blue', h.x + 0.86, h.y + s * 0.74, 3.0) && inn('hub-blue', h.x + 0.1, h.y + s * 0.73, 1.35)), rail: inn('W-blue', 0.01, 4.5, 1.97), sign: inn('W-blue', 0.12, 7.6, 1.85), glass: inn('W-red', L - 0.01, 4, 1.4) }; });
    ok(Object.values(out.whole).every(Boolean), 'part of a structure stays in the picture: ' + JSON.stringify(out.whole));
    out.net = await p.evaluate(() => { const m = scene.getObjectByName('hubNets'); return m ? { tris: window.__hubNetTris, see: m.material.transparent && !!m.material.map } : null; }); ok(out.net && out.net.tris >= 40 && out.net.see, 'the hubs\' nets: ' + JSON.stringify(out.net)); await p.close(); })(),
  (async () => { const p = await open('2023', { gfx: 'low', field: 'cu23', robot: 'cuElev' }); out.cu = []; for (const [x, y] of [[5.6, 4.03], [5.9, 0.7], [2, 2.7], [6.2, 7.2]]) out.cu.push((await cutAt(p, x, y)).filter(n => n[0] !== 'W').join()); ok(out.cu.every(n => !n), '2023 leaves out 2026 structures: ' + out.cu);
    const bad = await overhead(p); ok(!bad.length, '2023 overhead: ' + bad.slice(0, 2).join('; '));
    out.st = await p.evaluate(() => { const r = []; for (const al of ['blue', 'red']) for (const st of [1, 2, 3]) { S.alliance = al; S.station = st; const e = dsEye(), o = { hx: 0.44 }; GM.spawn(o, al === 'red'); r.push([al, st, +e.y.toFixed(2), +o.y.toFixed(2)]); } return r; });
    ok(out.st.every(([, , e, y]) => Math.abs(e - y) < 0.25 && [0.965, 2.795, 4.625].some(q => Math.abs(q - e) < 0.02)), '2023 stations (eye, start): ' + JSON.stringify(out.st)); await p.close(); })(),
  (async () => { const p = await open('low', { gfx: 'low' });
    // Low: the share of the field's area whose corners' normals lean more than 60 degrees from their face, or are gone
    out.low = await p.evaluate(() => { pbrSync(); let bad = 0, all = 0; const a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(); FIELD3D.traverse(o => { if (!o.isMesh || o.material.transparent) return; const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, I = o.geometry.index, k = deqOf(P); if (!I) return; if (!N) { bad += 1; all += 1; return; }
        for (let t = 0; t < I.count; t += 3) { const i = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; a.fromBufferAttribute(P, i[0]).divideScalar(k); c.fromBufferAttribute(P, i[1]).divideScalar(k).sub(a); d.fromBufferAttribute(P, i[2]).divideScalar(k).sub(a); c.cross(d); const ar = c.length(); if (ar < 1e-10) continue; c.divideScalar(ar); all += ar; if (i.some(q => n.fromBufferAttribute(N, q).dot(c) < 0.5)) bad += ar; } }); return +(bad / all).toFixed(4); });
    ok(out.low < 0.01, 'Low graphics: ' + (out.low * 100).toFixed(1) + '% of the field lit from the wrong side'); await p.close(); })(),
  (async () => { const p = await open('practice', { gfx: 'low', field: 'practice', robot: 'kitbot' }); out.pr = await cutAt(p, 5.9, 4.0); ok(out.pr.join() === 'goal-blue', 'practice field, left out: ' + out.pr); const bad = await overhead(p); ok(!bad.length, 'practice overhead: ' + bad.slice(0, 2).join('; '));
    out.start = await p.evaluate(() => { const r = []; for (let i = 0; i < 12; i++) { spawnBalls(); r.push(countPiecesInZone()); } return Math.max(...r); }); ok(out.start === 0, 'practice field starts with ' + out.start + ' pieces counted');
    // the kitbot's bumper is one colour: no face of its merged parts keeps the model's red
    out.red = await p.evaluate(() => { let n = 0; playerMesh.traverse(o => { const C = o.isMesh && o.geometry.attributes.color, I = C && o.geometry.index; if (!I) return; const ck = C.normalized ? (C.array instanceof Uint8Array ? 255 : 65535) : 1; for (let t = 0; t < I.count; t += 3) { const i = I.getX(t), r = C.getX(i) / ck, g = C.getY(i) / ck, bl = C.getZ(i) / ck; if (r > 0.5 && r < 0.8 && r > bl * 1.8 && g < r * 0.6) n++; } }); return n; });
    ok(out.red === 0, out.red + ' red faces left in the kitbot\'s blue bumpers'); await p.close(); })(),
]);
await b.close(); console.log(JSON.stringify(out)); console.log('ERRORS', JSON.stringify(errs)); console.log(ck.length || errs.length ? 'FAIL ' + ck.join(' | ') : 'PASS the cameras show the whole field, whole structures and the right colours'); process.exit(ck.length || errs.length ? 1 : 0);
