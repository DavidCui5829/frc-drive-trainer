// The hubs' backstop nets stop fuel where they are drawn (2026-12-23): the back panel and both sides, from either side. Fuel stopped in mid-air 9-26 cm before the back panel, flew through the
// sides, and through all of it from behind.   node tests/hubnet.mjs [dist]
import { chromium } from 'playwright';
import path from 'node:path';
const URL0 = 'file://' + path.resolve(process.argv[2] || 'dist') + '/index.html', VENDOR = new URL('./vendor/', import.meta.url).pathname, errs = [];let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 420, height: 280 } }); p.on('pageerror', e => errs.push(e.message));
await p.route('**/*', r => { const u = r.request().url(); for (const f of ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js']) if (u.endsWith('/' + f)) return r.fulfill({ path: VENDOR + f, contentType: 'application/javascript' }); return /^(file|data|blob):/.test(u) ? r.continue() : r.abort(); });
await p.addInitScript(() => localStorage.setItem('drivetrainer5829', JSON.stringify({ _v: 3, _mv: 2, field: 'rebuilt', askedName: true, quality: 'low', arena: false, autoMode: 'off', driverName: 'x', robot: 'mk5n' })));
await p.goto(URL0, { waitUntil: 'commit' }); await p.waitForFunction(() => (window.__robotLoaded || window.__cadLoaded) && FMAP.ready && FMAP.top && LD.done && window.__hubNetTris > 0, null, { timeout: 180000 });
const r = await p.evaluate(() => { window.__noDraw = true; paused = true; scene.updateMatrixWorld(true); const out = [], R = BALL_R; let net; scene.traverse(o => { if (o.name === 'hubNets') net = o; });
  for (const h of FL.hubs) { const n = h.alliance === 'blue' ? 1 : -1, c0 = fp(h.x, h.y, 0), ax = fp(h.x + n, h.y, 0).sub(c0), ay = fp(h.x, h.y + 1, 0).sub(c0), v = new THREE.Vector3(), P = net.geometry.attributes.position, V = [];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(net.matrixWorld).sub(c0); const q = [v.dot(ax), v.dot(ay), v.y]; if (Math.abs(q[0]) < 1.3 && Math.abs(q[1]) < 1.3) V.push(q); }
    const X = Math.max(...V.map(q => q[0])), Y = Math.max(...V.map(q => Math.abs(q[1]))), lo = Math.min(...V.map(q => q[2])), hi = Math.max(...V.map(q => q[2])), res = { hub: h.alliance, drawn: [X, Y, lo, hi].map(z => +z.toFixed(3)) };
    // one fuel at a time, thrown level at a face at 4 to 12 m/s: how near it comes to the drawn face, and whether it gets to the other side
    const fly = (d, e, z, vd, ve) => { const o = { st: 'air', x: h.x + n * d, y: h.y + e, z, vx: n * vd, vy: ve, vz: 0, q: new THREE.Quaternion(), m: BALL_M, rvx: 0, rvy: 0 }, T = []; for (let i = 0; i < 160 && o.st === 'air' && !o.inHub; i++) { stepAir(o, .002); T.push([(o.x - h.x) * n, o.y - h.y, o.z]); } return T; };
    const face = (from, starts, at) => { let near = 9, through = 0, k = 0; for (const s of starts) for (const speed of [4, 8, 12]) { const T = fly(...s(speed)); k++; const g = T.map(at).filter(g => g != null); near = Math.min(near, ...g.map(Math.abs)); if (g.some(x => x < 0)) through++; } res[from] = [+near.toFixed(3), through, k]; };
    const zs = [1.9, 2.2, 2.5, 2.8], es = [-.55, -.2, .2, .55], inNet = q => q[2] > lo + .03 && q[2] < hi - .03;
    face('back panel, from the hub', zs.flatMap(z => es.map(e => s => [.3, e, z, s, 0])), q => inNet(q) ? X - q[0] : null); face('back panel, from behind', zs.flatMap(z => es.map(e => s => [1.5, e, z, -s, 0])), q => inNet(q) ? q[0] - X : null);
    const d0 = z => .2 + (z - lo) * (X - .2) / (hi - lo) + .1, zq = [1.8, 2.0, 2.3];   // the sides are triangles: only where there is net at this height
    for (const f of [-1, 1]) { const side = f > 0 ? 'left' : 'right'; face(side + ' side, from inside', zq.map(z => s => [d0(z), 0, z, 0, f * s]), q => inNet(q) && q[2] > FL.openZ + .02 && q[0] > d0(q[2]) - .1 && q[0] < X - .02 ? Y - q[1] * f : null);   face(side + ' side, from outside', zq.map(z => s => [d0(z), f * 1.4, z, 0, -f * s]), q => inNet(q) && q[0] > d0(q[2]) - .1 && q[0] < X - .02 ? q[1] * f - Y : null); }
    // over the top of the net: nothing there
    const over = fly(.2, 0, hi + .5, 9, 0); res.over = +Math.max(...over.map(q => q[0])).toFixed(1); out.push(res); }
  return out; });
for (const h of r) for (const [k, v] of Object.entries(h)) { if (k === 'hub' || k === 'drawn') continue; if (k === 'over') { ok(v > 2, h.hub + ' hub: fuel over the net flies on (' + v + ' m)'); continue; } ok(v[1] === 0 && Math.abs(v[0] - .075) < .03, h.hub + ' hub, ' + k + ': stops with its middle ' + (v[0] * 100).toFixed(1) + ' cm from the drawn net (its radius is 7.5), ' + v[1] + ' of ' + v[2] + ' go through'); }
console.log('drawn nets', JSON.stringify(r.map(h => h.drawn)), '\nERRORS', JSON.stringify(errs)); await b.close(); console.log(bad || errs.length ? 'FAIL ' + bad + ' checks' : 'PASS the nets stop fuel where they are ERRORS []'); process.exit(bad || errs.length ? 1 : 0);
