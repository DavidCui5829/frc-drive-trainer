// AprilTags on both fields (REBUILT and ?game=reefscape): every tag is the real tag36h11 code for its id, read back from
// the texture the page drew and compared with the AprilTag library's own published images (fixtures/apriltag/
// tag36h11_ref.json); its facing, "up" and "right" match WPILib's welded field layout (fixtures/apriltag/*.json) within
// 2 degrees, so it is upright and not mirrored; it is 0.2064 m across (white border included), drawn once (one face,
// back face culled), just in front of its WPILib position; all tags are one draw call and keep the chase-view cut.
// Saves close-ups to $TAGSHOTS (default <dist>/tagshots): a REEF face and a CORAL STATION tag (REEFSCAPE), a REBUILT tag.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const FIX = new URL('./fixtures/apriltag/', import.meta.url);
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const shots = path.resolve(process.env.TAGSHOTS || path.join(dir, 'tagshots'));
fs.mkdirSync(shots, { recursive: true });
const REF = JSON.parse(fs.readFileSync(new URL('tag36h11_ref.json', FIX), 'utf8')).grids;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };

// WPILib layout: translation and tag frame (x out of the face, y to the viewer's right, z up) in the field-centred frame
function wpilib(file) {
  const J = JSON.parse(fs.readFileSync(new URL(file, FIX), 'utf8')), out = new Map();
  for (const t of J['field-tags'] || J.tags) {
    const p = t.pose.translation, q = t.pose.rotation.quaternion, W = q.W, X = q.X, Y = q.Y, Z = q.Z;
    const col = k => k === 0 ? [1 - 2 * (Y * Y + Z * Z), 2 * (X * Y + Z * W), 2 * (X * Z - Y * W)]
      : k === 1 ? [2 * (X * Y - Z * W), 1 - 2 * (X * X + Z * Z), 2 * (Y * Z + X * W)]
      : [2 * (X * Z + Y * W), 2 * (Y * Z - X * W), 1 - 2 * (X * X + Y * Y)];
    out.set(t.ID, { p: [p.x, p.y, p.z], n: col(0), r: col(1), u: col(2) });
  }
  return out;
}
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) * 180 / Math.PI;
const toField = s => [-s[0], s[2], s[1]];   // scene (x, y up, z) -> field-centred (x, y, z up); the page maps the other way

async function open(q, game) {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  page.on('pageerror', e => errs.push(game + ' PAGE: ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith(f)) return r.fulfill({ path: VENDOR + '/' + f, contentType: 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(() => { localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: 'mk5n', _v: 3, field: 'rebuilt', alliance: 'blue', station: 2, askedName: true, uiOff: true })); });
  await page.goto('file://' + dir + '/index.html' + q, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => (window.__robotLoaded === true || window.__cadLoaded === true) && FMAP.ready && !!scene.getObjectByName('aprilTags') && !!FIELD3D && LD.done, null, { timeout: 200000 });
  await page.evaluate(() => { closeMenu(); togglePause(); });   // straight to the field, paused
  await page.addStyleTag({ content: '#pausedTag,#toast,#bcast,.hud{display:none!important}' });
  return page;
}

async function check(game, q, layout, views) {
  const page = await open(q, game);
  const D = await page.evaluate(() => {
    const meshes = []; scene.traverse(o => { if (o.name === 'aprilTags') meshes.push(o); });
    const m = meshes[0], G = m.geometry, tex = m.material.map, cv = tex.image;
    const img = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
    // the white/black value of each pixel (red channel), packed as a string to keep the transfer small
    let px = ''; for (let i = 0; i < img.data.length; i += 4) px += img.data[i] > 127 ? '1' : '0';
    return { meshes: meshes.length, tags: m.userData.tags, pos: [...G.attributes.position.array], uv: [...G.attributes.uv.array],
      w: cv.width, h: cv.height, px, side: m.material.side, front: THREE.FrontSide, cut: CUT_DONE.has(m.material),
      mag: tex.magFilter === THREE.NearestFilter, mip: tex.minFilter === THREE.LinearMipmapLinearFilter && tex.generateMipmaps };
  });
  const W = wpilib(layout), R = { game, atlas: D.w + 'x' + D.h, meshes: D.meshes, tags: D.tags.length, worst: { normal: 0, up: 0, right: 0, size: 0, offset: 0 }, gridOk: 0 };
  ok(D.meshes === 1, game + ': all tags in one mesh (one draw call), got ' + D.meshes);
  ok(D.side === D.front, game + ': front face only (back face culled)');
  ok(D.cut, game + ': tag material keeps the chase-view cut (cutMaterial)');
  ok(D.mag && D.mip, game + ': nearest magnification, mipmapped minification');
  const ids = D.tags.map(t => t.id).sort((a, b) => a - b), wids = [...W.keys()].sort((a, b) => a - b);
  ok(JSON.stringify(ids) === JSON.stringify(wids), game + ': tag ids ' + ids + ' = WPILib ' + wids);
  ok(new Set(ids).size === ids.length, game + ': each id drawn once');
  ok(D.pos.length === ids.length * 18, game + ': 6 vertices (one quad) per tag, got ' + D.pos.length / 3 + ' for ' + ids.length);
  D.tags.forEach((t, k) => {
    const V = [], U = [];
    for (let j = 0; j < 6; j++) { V.push(toField(D.pos.slice((k * 6 + j) * 3, (k * 6 + j) * 3 + 3))); U.push(D.uv.slice((k * 6 + j) * 2, (k * 6 + j) * 2 + 2)); }
    const w = W.get(t.id); if (!w) return;
    // triangle 1 = corners 0,1,2 (counter-clockwise from the front), triangle 2 = 0,2,3
    const nrm = cross(sub(V[1], V[0]), sub(V[2], V[0])), n2 = cross(sub(V[4], V[3]), sub(V[5], V[3]));
    const c = [0, 1, 2].map(i => (V[0][i] + V[2][i]) / 2);
    // texture axes in 3D: u grows to the image's right, v grows to its top
    const corner = (fu, fv) => V[[0, 1, 2, 5].find(j => (U[j][0] > (U[0][0] + U[2][0]) / 2) === fu && (U[j][1] > (U[0][1] + U[2][1]) / 2) === fv)];
    const right = sub(corner(true, false), corner(false, false)), up = sub(corner(false, true), corner(false, false));
    const a = ang(nrm, w.n), a2 = ang(n2, w.n), au = ang(up, w.u), ar = ang(right, w.r);
    const size = Math.max(Math.abs(len(right) - 0.2064), Math.abs(len(up) - 0.2064));
    const off = sub(c, w.p), front = dot(off, w.n), inPlane = len(off.map((v, i) => v - front * w.n[i]));
    R.worst.normal = Math.max(R.worst.normal, a, a2); R.worst.up = Math.max(R.worst.up, au); R.worst.right = Math.max(R.worst.right, ar);
    R.worst.size = Math.max(R.worst.size, size); R.worst.offset = Math.max(R.worst.offset, len(off));
    ok(a < 2 && a2 < 2, game + ' tag ' + t.id + ': faces WPILib normal (' + a.toFixed(2) + ', ' + a2.toFixed(2) + ' deg)');
    ok(au < 2 && ar < 2, game + ' tag ' + t.id + ': upright and not mirrored (up ' + au.toFixed(2) + ', right ' + ar.toFixed(2) + ' deg)');
    ok(size < 0.0005, game + ' tag ' + t.id + ': 0.2064 m across (' + len(right).toFixed(4) + ' x ' + len(up).toFixed(4) + ')');
    ok(front > 0 && front < 0.012 && inPlane < 0.01, game + ' tag ' + t.id + ': just in front of its WPILib position (' + (front * 1000).toFixed(1) + ' mm out, ' + (inPlane * 1000).toFixed(1) + ' mm aside)');
    // read the 10x10 cells back from the drawn texture at each cell centre (u right, v up; canvas rows run down)
    const u0 = Math.min(...U.map(x => x[0])), u1 = Math.max(...U.map(x => x[0])), vb = Math.min(...U.map(x => x[1])), vt = Math.max(...U.map(x => x[1]));
    const rows = [];
    for (let r = 0; r < 10; r++) { let s = ''; for (let col = 0; col < 10; col++) {
      const uu = u0 + (col + 0.5) / 10 * (u1 - u0), vv = vt - (r + 0.5) / 10 * (vt - vb);
      s += D.px[Math.floor((1 - vv) * D.h) * D.w + Math.floor(uu * D.w)]; } rows.push(s); }
    const same = JSON.stringify(rows) === JSON.stringify(REF[String(t.id)]);
    R.gridOk += same;
    ok(same, game + ' tag ' + t.id + ': cells = tag36h11 code\n' + rows.join('\n') + '\nexpected\n' + (REF[String(t.id)] || []).join('\n'));
    // every cell is a whole number of texels (at least 4), so nearest filtering keeps every edge sharp
    const tw = (u1 - u0) * D.w / 10, th = (vt - vb) * D.h / 10;
    ok(tw >= 4 && Math.abs(tw - Math.round(tw)) < 1e-6 && Math.abs(th - tw) < 1e-6, game + ' tag ' + t.id + ': whole texels a cell (' + tw + ' x ' + th + ')');
  });
  for (const [name, id, dist] of views) {
    const w = W.get(id); const at = w.p, eye = at.map((v, i) => v + w.n[i] * dist + w.u[i] * 0.15);
    await page.evaluate(([eye, at]) => { window.__camHold = true; player.x = -50; player.y = -50; const cam = __sim.camera; cam.position.set(-eye[0], eye[2], eye[1]); cam.up.set(0, 1, 0); cam.lookAt(-at[0], at[2], at[1]); cam.fov = 40; cam.near = 0.05; cam.far = 200; cam.updateProjectionMatrix(); }, [eye, at]);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(shots, name + '.png') });
  }
  await page.close();
  R.worst = Object.fromEntries(Object.entries(R.worst).map(([k, v]) => [k, +v.toFixed(k === 'size' || k === 'offset' ? 4 : 2)]));
  return R;
}

const out = [];
out.push(await check('reefscape', '?game=reefscape', '2025-reefscape-welded.json', [['reef_face_tag18', 18, 1.3], ['coral_station_tag12', 12, 1.3], ['barge_tag14', 14, 2.2]]));
out.push(await check('rebuilt', '', '2026-rebuilt-welded.json', [['rebuilt_tag26', 26, 1.3], ['rebuilt_tag20', 20, 1.3]]));
console.log(JSON.stringify(out));
console.log('shots', shots);
for (const f of fails) console.log('FAIL', f);
console.log('ERRORS', JSON.stringify(errs));
await browser.close();
process.exit(fails.length || errs.length ? 1 : 0);
