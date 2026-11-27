// REEFSCAPE CORAL drawing: an open PVC pipe (11 7/8 in long, 4.5 in OD, 4.026 in bore), not a solid cylinder.
// Reads the coral InstancedMesh's geometry: bounding box (OD x length x OD), the inner and outer radius from its vertices,
// the bore's normals facing the axis and darker than the outer wall, every triangle wound to face its own normal, and still
// ONE InstancedMesh (one draw call) for every coral, in High and Low graphics (Low = simple shading), with no shader errors.
// Collisions are not touched: the piece capsule radius stays CORAL_R.
//   node tests/reef_coral_mesh.mjs [dist]          CORAL_SHOTS=<folder> also saves floor end-on / side-on, held, scored PNGs
import fs from 'node:fs';
import path from 'node:path';
import { launch, openPage, report } from './reef_lib.mjs';
const browser = await launch(), errs = [], fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const page = await openPage(browser, '?game=reefscape', {}, errs);
page.on('console', m => { if (/shader error|program not valid/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
const geo = () => page.evaluate(() => {
  reefDraw(); const meshes = []; scene.traverse(o => { if (o.isMesh && o.geometry && o.geometry.userData.coral) meshes.push(o); });
  const m = meshes[0], g = m.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, I = g.index.array, bb = g.boundingBox;
  let rMin = 9, rMax = 0, inward = 0, innerV = 0, cIn = 0, cOut = 0, nOut = 0, badWind = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), ny = n.getY(i);
    if (Math.abs(ny) > 0.5) continue;                                          // end rings
    rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); const d = (x * n.getX(i) + z * n.getZ(i)) / r;
    if (r < 0.054) { innerV++; if (d < -0.99) inward++; cIn += c.getX(i); } else { nOut++; cOut += c.getX(i); } }
  const v = k => [p.getX(k), p.getY(k), p.getZ(k)];
  for (let t = 0; t < I.length; t += 3) { const a = v(I[t]), b = v(I[t + 1]), q = v(I[t + 2]), e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
    let sn = [0, 0, 0]; for (const k of [I[t], I[t + 1], I[t + 2]]) { sn[0] += n.getX(k); sn[1] += n.getY(k); sn[2] += n.getZ(k); }
    if (cx * sn[0] + cy * sn[1] + cz * sn[2] <= 0) badWind++; }
  const nCoral = REEFP.pieces.filter(q => q.t === 'coral' && q.st !== 'scoredHidden').length;
  return { meshes: meshes.length, instanced: !!m.isInstancedMesh, count: m.count, nCoral, tris: I.length / 3, sides: g.userData.coral.sides,
    size: [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].map(x => +x.toFixed(5)), rMin: +rMin.toFixed(5), rMax: +rMax.toFixed(5),
    innerV, inward, cIn: +(cIn / innerV).toFixed(3), cOut: +(cOut / nOut).toFixed(3), badWind, vertexColors: m.material.vertexColors, side: m.material.side,
    capsuleR: CORAL_R, quality: S.quality, simple: !pbrOn(), maxInst: m.instanceMatrix.count };
});
const R = { high: await geo() };
const IN = 0.0254, G = R.high;
ok(G.meshes === 1 && G.instanced && G.count === G.nCoral && G.count > 0, 'one InstancedMesh draws every coral ' + JSON.stringify([G.meshes, G.count, G.nCoral]));
ok(Math.abs(G.size[0] - 4.5 * IN) < 2e-4 && Math.abs(G.size[2] - 4.5 * IN) < 2e-4 && Math.abs(G.size[1] - 11.875 * IN) < 2e-4, 'OD 4.5 in x 11 7/8 in long ' + G.size);
ok(Math.abs(G.rMax - 2.25 * IN) < 1e-4 && Math.abs(G.rMin - 4.026 / 2 * IN) < 1e-4, 'outer radius 2.25 in, bore radius 2.013 in (4 in Schedule 40) ' + [G.rMin, G.rMax]);
ok(G.innerV > 0 && G.inward === G.innerV && G.cIn < G.cOut - 0.2, 'bore normals face the axis and it is darker than the outer wall ' + JSON.stringify([G.inward, G.innerV, G.cIn, G.cOut]));
ok(G.badWind === 0 && G.side === 0 && G.vertexColors === true, 'every triangle faces its normal (single-sided material) ' + G.badWind);
ok(G.tris === 10 * G.sides && G.capsuleR === 0.05715, 'triangles ' + G.tris + ' per coral; collision capsule radius unchanged ' + G.capsuleR);
// Low graphics = simple shading: still one mesh, the frame loop keeps drawing, no shader errors
await page.evaluate(() => { S.quality = 'low'; if (typeof applyQuality === 'function') applyQuality(); if (paused) togglePause(); });
const f0 = await page.evaluate(() => frameN); await page.waitForTimeout(1500);
R.low = await geo(); R.low.framesAdvanced = (await page.evaluate(() => frameN)) - f0;
ok(R.low.meshes === 1 && R.low.simple && R.low.framesAdvanced > 0, 'simple shading: one coral mesh, frames drawn ' + JSON.stringify([R.low.meshes, R.low.simple, R.low.framesAdvanced]));
await page.evaluate(() => { S.quality = 'high'; if (typeof applyQuality === 'function') applyQuality(); if (!paused) togglePause(); });

const SHOTS = process.env.CORAL_SHOTS;
if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (name, eye, at) => { const url = await page.evaluate(([e, a]) => { window.__noDraw = 1; reefPiecesDirty(); reefDraw(); if (typeof reefDrawRobots === 'function') reefDrawRobots();
      CUT.on.value = 0; CUT.n.value = 0; const w = v => new THREE.Vector3(v[0] - L / 2, v[2], -(v[1] - W / 2));   // field x, y, z -> scene
      camera.position.copy(w(e)); camera.lookAt(w(a)); camera.updateMatrixWorld(); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); }, [eye, at]);
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
  // a coral alone on open carpet, lying along field x
  const c = await page.evaluate(() => { const p = { t: 'coral', st: 'floor', x: 6.0, y: 6.0, z: CORAL_R, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0, roll: 0 }; REEFP.pieces.push(p); return [p.x, p.y, p.z]; });
  await shot('floor_end_on', [c[0] - 0.55, c[1] + 0.02, c[2] + 0.06], c);
  await shot('floor_side_on', [c[0] + 0.05, c[1] - 0.6, c[2] + 0.25], c);
  await shot('floor_three_quarter', [c[0] + 0.45, c[1] - 0.4, c[2] + 0.2], c);
  // held: a coral given to the robot's gripper, robot in open carpet
  const h = await page.evaluate(() => { window.__noDraw = 0; player.x = 4.0; player.y = 2.0; player.th = 0; __R.still(); reefGive('coral'); __R.run(0.6); const p = REEFP.pieces[RS.ss.hc]; return { robot: [player.x, player.y], c: p ? [p.x, p.y, p.z] : null }; });
  if (h.c) await shot('held_in_gripper', [h.c[0] + 0.5, h.c[1] - 0.45, h.c[2] + 0.2], h.c);
  // scored: a coral dropped onto a blue L2 branch seat along the branch
  const s = await page.evaluate(() => { window.__noDraw = 0; const b = REEF.vol.br.find(q => q.al === 'blue' && q.letter === 'A' && q.lvl === 2);
    const p = { t: 'coral', st: 'air', x: b.seat[0], y: b.seat[1], z: b.seat[2] + 0.01, vx: 0, vy: 0, vz: -0.2, ax: b.dir[0], ay: b.dir[1], az: b.dir[2], roll: 0 }; REEFP.pieces.push(p); __R.run(0.5);
    return { st: p.st, c: [p.x, p.y, p.z], d: b.dir }; });
  R.scoredShot = s.st;
  await shot('scored_on_branch', [s.c[0] + s.d[0] * 0.7 + 0.3, s.c[1] + s.d[1] * 0.7 - 0.3, s.c[2] + 0.35], s.c);
  await page.evaluate(() => { window.__noDraw = 0; });
}
report(R, fails, errs);
await browser.close(); process.exit(fails.length || errs.length ? 1 : 0);
