// Robot editor end to end (docs/CAD_IMPORT.md): import a robot through the Robot Builder (team number and name, its whole
// GLB fully stowed, then the same assembly with its mechanisms out), check the measurements, keep the moving parts the
// comparison found, set values, save the draft, test-drive it (drive,
// intake, shoot, the parts are where the sim expects them), go back to the editor, submit it to a stubbed robots API,
// then reload: the draft is still there and the page does not start on it.
// The two GLBs are made from the robot's AdvantageScope CAD folder: the sim's own reader puts the parts together, and the
// whole robot is exported fully stowed, then again with the hood, slapdown and hopper each moved by its full travel (a
// test fixture standing in for the team's own two exports of the same assembly).
// Usage: node tests/robotedit.mjs <dist> [AdvantageScope cad folder, default cad/robots/5829]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor');
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist')), cad = path.resolve(process.argv[3] || path.join(HERE, '..', 'cad', 'robots', '5829'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
// The pages come from a local web server, not file:// URLs: with file:// pages, a reload sometimes read an older copy of
// localStorage (without the saved draft, or empty) although nothing had removed it; 4 of 10 runs on 2026-11-25. Over
// HTTP: 10 of 10 kept it. The real sites are HTTPS.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.txt': 'text/plain' };
const server = http.createServer((q, s) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(dir + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = 'http://127.0.0.1:' + server.address().port, PAGE = ORIGIN + '/index.html';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
const errs = [], api = { posts: [], puts: [] };
// a stand-in robots API: accepts the submission and the model, answers 'pending'
await ctx.route('**/*', async r => { const u = r.request().url();
  for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
  if (/\/api\/robots/.test(u)) { const m = r.request().method(), j = d => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d), headers: { 'Access-Control-Allow-Origin': '*' } });
    if (m === 'POST') { api.posts.push(JSON.parse(r.request().postData() || '{}')); return j({ id: 'c0123abcd', upKey: 'k'.repeat(24) }); }
    if (m === 'PUT') { const b = r.request().postDataBuffer(); api.puts.push(b ? b.length : 0); return j({ ok: true, status: 'pending' }); }
    if (/status=/.test(u)) return j({ status: 'pending' });
    return j({ robots: [] }); }
  if (u.startsWith(ORIGIN + '/') || u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  return r.abort(); });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push('PAGE: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
// settings on the first load only. The context starts with empty storage, so "first" is "no settings saved yet". (It was
// a flag in sessionStorage, and the script cleared localStorage when the flag was missing: 2026-11-25 a page.goto reload
// came up with empty sessionStorage, and the script wiped the saved draft.)
await page.addInitScript(() => { if (localStorage.getItem('drivetrainer5829') === null) localStorage.setItem('drivetrainer5829', JSON.stringify({ robot: '5829', field: 'rebuilt', _v: 3, askedName: true, quality: 'low', driverName: 'Tester' })); });
const boot = async reload => { if (reload) await page.reload({ waitUntil: 'commit', timeout: 120000 }); else await page.goto(PAGE, { waitUntil: 'commit', timeout: 120000 }); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 }); await page.evaluate(() => { window.__noReload = 1; }); };
await boot();
const out = {};
// 1. CAD: the Robots screen has the Import button; the Robot Builder takes the team and name, the stowed GLB, then the
// moved GLB, and unlocks Next once the two compare
await page.evaluate(() => { nav('robots'); });
out.importBtn = await page.evaluate(() => !!document.getElementById('rImport'));
await page.evaluate(() => $('rImport').click());
await page.locator('#builderTeamNumber').fill('7777'); await page.locator('#builderRobotName').fill('Test Bot');
const files = fs.readdirSync(cad).filter(f => /^(config\.json|model(_\d+)?\.glb)$/.test(f)).map(f => path.join(cad, f));
const fixture = await ctx.newPage(); fixture.on('pageerror', e => errs.push('FIXTURE: ' + e.message));
await fixture.goto(PAGE, { waitUntil: 'commit', timeout: 120000 });
await fixture.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await fixture.evaluate(() => { window.__noReload = 1; window.__noDraw = 1; nav('rimport'); });
await fixture.setInputFiles('#riFileIn', files);
await fixture.waitForFunction(() => RI_EDITOR.src && RI_EDITOR.src.type === 'as' && !RI_EDITOR.busy, null, { timeout: 240000 });
await fixture.addScriptTag({ path: path.join(VENDOR, 'GLTFExporter.js') });
const glbs = await fixture.evaluate(async () => {
  __ri.go(2); document.querySelector('#riPanel [data-kind="dumper"]').click();
  const E = RI_EDITOR, F = new THREE.Matrix4().fromArray(RobotCAD.cfgMatrix(E.src.cfg.rotations, E.src.cfg.position));
  // the CAD may be quantized (KHR_mesh_quantization); this GLTFExporter writes float attributes, so copy them unpacked
  const MAXN = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 };
  const floatGeo = g0 => { const g = new THREE.BufferGeometry(); if (g0.index) g.setIndex(g0.index);
    for (const k of Object.keys(g0.attributes)) { const a = g0.attributes[k], arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, n = a.itemSize;
      if (arr instanceof Float32Array && !a.isInterleavedBufferAttribute) { g.setAttribute(k, a); continue; }
      const F32 = new Float32Array(a.count * n), type = arr.constructor.name, max = a.normalized ? MAXN[type] || 1 : 1, signed = a.normalized && /^Int/.test(type), get = [a.getX, a.getY, a.getZ, a.getW];
      for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) { const v = get[j].call(a, i) / max; F32[i * n + j] = signed ? Math.max(-1, v) : v; }
      g.setAttribute(k, new THREE.BufferAttribute(F32, n)); }
    return g; };
  // the robot as one assembly in the robot frame (Y up), each mechanism at rest or moved by its full travel
  const exportRobot = async moved => { const root = new THREE.Group(); root.name = 'Robot 5829';
    E.meshes.forEach((e, i) => { if (e.kind !== 'base' && e.kind !== 'comp') return;
      const mech = moved && e.kind === 'comp' ? E.mechs.find(m => m.sel.some(s => s.comp === e.comp)) : null;
      e.mesh.updateMatrixWorld(true); const W = new THREE.Matrix4().multiplyMatrices(F, e.mesh.matrixWorld); if (mech) W.premultiply(__ri.motion(mech, 1));
      const m = new THREE.Mesh(floatGeo(e.mesh.geometry), e.mesh.material); m.name = (e.kind === 'comp' ? 'Mechanism ' + e.comp + ' part ' : 'Part ') + i;
      m.matrixAutoUpdate = false; m.matrix.copy(W); root.add(m); });
    return new Uint8Array(await new Promise(ok => new THREE.GLTFExporter().parse(root, ok, { binary: true }))); };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  return { roles: E.mechs.map(m => m.type + ':' + m.travel), stowed: b64(await exportRobot(false)), extended: b64(await exportRobot(true)) }; });
await fixture.close();
// over 50 MB once unpacked: handed over as files, as a person picks them
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'robotedit-')), stowedFile = path.join(tmp, '5829_stowed.glb'), extendedFile = path.join(tmp, '5829_extended.glb');
fs.writeFileSync(stowedFile, Buffer.from(glbs.stowed, 'base64')); fs.writeFileSync(extendedFile, Buffer.from(glbs.extended, 'base64'));
const t0 = Date.now();
await page.setInputFiles('#builderStowedFile', stowedFile);
await page.waitForFunction(() => RI_EDITOR.src && !RI_EDITOR.busy && /^Loaded:/.test($('builderStowedStatus').textContent), null, { timeout: 240000 });
await page.setInputFiles('#builderExtendedFile', extendedFile);
await page.waitForFunction(() => !RI_EDITOR.busy && !/^Reading/.test($('builderExtendedStatus').textContent) && !/Required/.test($('builderExtendedStatus').textContent), null, { timeout: 240000 });
out.extended = await page.evaluate(r => ({ fixtureRoles: r, gate: $('builderExtendedStatus').textContent, compared: RI_EDITOR.pose && RI_EDITOR.pose.say }), glbs.roles);
await page.click('#riNext');
await page.waitForFunction(() => RI_EDITOR.step === 1 && RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 240000 });
out.readMs = Date.now() - t0;
out.measured = await page.evaluate(() => { const M = RI_EDITOR.M, r = x => x == null ? null : +x.toFixed(4); return { modX: r(M.modX), modY: r(M.modY), hx: r(M.hx), hy: r(M.hy), height: r(M.heightCAD), belly: r(M.belly), notes: M.notes, panel: !!document.querySelector('#riPanel [data-m="hx"]'), statusWithPreview: (l => !!l && l.contains($('riStatus')) && !$('riPanel').contains($('riStatus')))(document.querySelector('#scr-rimport .ri-left')) }; });
// 2. parts: the parts that move between the two exports get the robot type's roles, each role exactly the parts of the
// fixture component that had it (the fixture names them Mechanism_<component>_part_<n>, components in the robot type's order).
// This used to print m.sel[0].comp, which a part found by its motion does not have: every role read "undefined@..." and passed.
await page.evaluate(() => { __ri.go(2); document.querySelector('#riPanel [data-kind="dumper"]').click(); });
out.roles = await page.evaluate(() => { const name = x => x.e && x.e.mesh && x.e.mesh.name || '', comp = n => { const m = /^Mechanism_(\d+)_part_/.exec(n); return m ? +m[1] : n || '?'; }, all = {};
  for (const e of RI_EDITOR.meshes) { const c = comp(e.mesh.name || ''); if (typeof c === 'number') (all[c] = all[c] || new Set()).add(e.mesh.name); }
  return Object.fromEntries(RI_EDITOR.mechs.map(m => { const comps = [...new Set(m.sel.map(x => comp(name(x))))], parts = new Set(m.sel.map(name)).size;
    return [m.type, { comps, parts, of: comps.length === 1 && all[comps[0]] ? all[comps[0]].size : null, pivot: m.pivot.map(x => +x.toFixed(3)) }]; })); });
// try-it slider moves the hood in the preview without errors
await page.evaluate(() => { const m = RI_EDITOR.mechs.find(x => x.type === 'hood'), s = m && document.querySelector('[data-try="' + m.id + '"]'); if (s) { s.value = '1'; s.dispatchEvent(new Event('input')); } });
// 3. values, then save (builds the model); change a visible material and rebuild defaults to test auto-detection
await page.evaluate(() => __ri.go(3));
// the game's size rules (R102-R107) as the Values step shows them, measured from the two exports' CAD
out.rulesShown = await page.evaluate(() => [...document.querySelectorAll('#riPanel [data-rule]')].map(e => e.dataset.rule + ':' + e.dataset.ok).join());
// Exercise the actual material preview even when a headless runner disables continuous drawing for physics checks.
await page.evaluate(() => { window.__noDraw = false; __ri.view3d(); });
await page.evaluate(() => { const visible = new Set([...document.querySelectorAll('#riPanel [data-clear]')].map(b => b.dataset.clear)), e = RI_EDITOR.meshes.find(x => x.kind !== 'file' && x.mesh.material && x.c && visible.has(x.c.color.slice(0, 3).map(v => (+v).toFixed(2)).join(','))), m = e && (Array.isArray(e.mesh.material) ? e.mesh.material[0] : e.mesh.material); if (m) { m.name = 'polycarbonate test fixture'; RI_EDITOR.vals = null; __ri.go(3); } });
await page.evaluate(() => { const t = document.querySelector('#riPanel [data-top="net"]'); if (t) t.click(); });   // the net sliders show for a net (or flopper) top; a CAD import starts open
out.controls = await page.evaluate(() => { const get = k => document.querySelector('#riPanel [data-v="' + k + '"]');
  return { capMax: get('cap').max, fireMax: get('fireRate').max, netLengthMax: get('netLength').max, netWidthMax: get('netWidth').max,
    exitX: !!get('shotX'), exitZ: !!get('shotZ'), autoClear: [...document.querySelectorAll('#riPanel [data-clear]')].some(b => b.textContent.includes('auto') && b.getAttribute('aria-pressed') === 'true') }; });
const previewKey = await page.evaluate(() => { const b = [...document.querySelectorAll('#riPanel [data-clear]')].find(x => x.getAttribute('aria-pressed') !== 'true'); return b ? b.dataset.clear : null; });
const previewBefore = await page.evaluate(() => { const c = $('riCv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (Math.imul(h, 31) + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) | 0; return h; });
out.preview = await page.evaluate(({ key, before }) => { const b = [...document.querySelectorAll('#riPanel [data-clear]')].find(x => x.dataset.clear === key); if (b) b.click(); const c = $('riCv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let after = 0; for (let i = 0; i < d.length; i += 4) after = (Math.imul(after, 31) + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) | 0;
  const selected = [...document.querySelectorAll('#riPanel [data-clear]')].find(x => x.dataset.clear === key);
  return { key, selected: !!selected && selected.getAttribute('aria-pressed') === 'true', rendered: after !== before }; }, { key: previewKey, before: previewBefore });
await page.evaluate(() => { window.__noDraw = true; });
await page.evaluate(() => { const v = RI_EDITOR.vals; v.team = '7777'; v.name = 'Test Bot'; v.fireRate = 10; v.intakeRate = 30; v.cap = 40; });
const t1 = Date.now();
await page.evaluate(() => $('riNext').click());
await page.waitForFunction(() => RI_EDITOR.step === 4 || (!RI_EDITOR.busy && /Could not/.test($('riStatus').textContent)), null, { timeout: 300000 });
out.buildMs = Date.now() - t1;
out.draft = await page.evaluate(() => { const d = RI_EDITOR.draft; if (!d) return { error: $('riStatus').textContent }; const P = ROBOTS[d.key];
  return { key: d.key, tris: d.tris, size: d.size, kind: P.kind, model: P.model, fire: P.shot.rate, intake: P.intake.rate, cap: d.profile.cap /* the live RP.cap includes the hopper net */, hoodSpan: +(P.shot.hoodMax - P.shot.hoodMin).toFixed(2), modX: +P.modX.toFixed(4), shotX: P.shot.x, team: P.team, index: Object.keys(JSON.parse(localStorage.getItem(RI_KEYS.drafts) || '{}')) }; });
// the draft keeps what the rules found (for its Test step), and its profile a brief of it (for the owner's review list)
out.rules = await page.evaluate(() => { const d = RI_EDITOR.draft;
  return d && d.rules && { ok: d.rules.ok, rows: d.rules.rows.map(x => [x.rule, x.ok, x.value != null ? +x.value.toFixed(3) : null, x.by || null, x.side || (x.sides ? x.sides.join('/') : null)]), brief: d.profile.rules || null,
    shownAtTest: (__ri.go(4), [...document.querySelectorAll('#riPanel [data-rule]')].length) }; });
console.log('RULES', JSON.stringify(out.rules));
if (process.env.RULES_DETAIL) console.log('RULES DETAIL', JSON.stringify(await page.evaluate(() => { const r = RI_EDITOR.draft.rules; return { frame: r.frame, r106: r.rows.find(x => x.rule === 'R106'), r102: r.rows.find(x => x.rule === 'R102'),
  perMech: (RI_EDITOR.rules && RI_EDITOR.rules.r && null) }; })));
// 4. test drive: in free drive with the draft, the bar shows; it drives, intakes and shoots, and its parts are found
await page.evaluate(() => $('riTest').click());
await page.waitForFunction(k => RP && RP.key === k && RI_EDITOR.testing && !menuOpen, out.draft.key, { timeout: 120000 });
out.test = await page.evaluate(() => { const C = playerMesh.userData.comps || {}, r = { bar: !$('riBar').hidden, comps: Object.keys(C).sort(), hoodProf: !!hoodProfile(playerMesh), slap: !!slapField()||!!RP._interior?.some(F=>F.name==='comp_1'), lb: lbWhyNot() };
  const P = player, run = (sec, f) => { for (let i = 0; i < 4000 * sec; i++) { __sim.step(); if (f) f(); } };
  P.x = 8.27; P.y = 4.0; P.th = 0; P.vx = P.vy = P.w = 0; const x0 = P.x;
  window.__ap = () => { RS.want = true; RS.shoot = false; return { lx: 0, ly: -0.6, rx: 0 }; }; run(1.5); r.moved = +(P.x - x0).toFixed(2); window.__ap = null;
  // intake: drive through the neutral-zone fuel
  P.x = 7.4; P.y = 1.6; P.th = Math.PI / 2; P.vx = P.vy = P.w = 0; resetMech(); hopClear(); const h0 = RS.held; window.__ap = () => { RS.want = true; return { lx: -0.4, ly: 0, rx: 0 }; }; run(3); r.intook = RS.held - h0; window.__ap = null;
  // shoot from the alliance zone
  P.x = 2.6; P.y = 4.0; P.th = 0; P.vx = P.vy = P.w = 0; resetMech(); hopClear(); preloadFuel(16); const n0 = RS.held, s0 = GAME.shotsFired;
  window.__ap = () => { RS.want = false; RS.shoot = true; return { lx: 0, ly: 0, rx: 0 }; }; run(6); r.shot = GAME.shotsFired - s0; r.left = RS.held; r.preload = n0; window.__ap = null; RS.shoot = false;
  return r; });
// Esc goes back to the editor's last step
await page.keyboard.press('Escape');
await page.waitForFunction(() => mScreen === 'rimport' && menuOpen && RI_EDITOR.step === 4, null, { timeout: 20000 });
out.backInEditor = true;
// 5. submit (stubbed API)
await page.evaluate(() => $('riSubmit').click());
await page.waitForFunction(() => RI_EDITOR.draft.sub && RI_EDITOR.draft.sub.status === 'pending' && !RI_EDITOR.busy, null, { timeout: 60000 });
out.submit = { posts: api.posts.length, rules: api.posts[0] && api.posts[0].profile && api.posts[0].profile.rules, team: api.posts[0] && api.posts[0].team, kind: api.posts[0] && api.posts[0].kind, by: api.posts[0] && api.posts[0].by, privateKeys: api.posts[0] ? Object.keys(api.posts[0].profile).filter(k => k[0] === '_' || k === 'model' || k === 'key') : null, putBytes: api.puts[0] };
// leaving the editor puts 5829 back
await page.evaluate(() => nav('back'));
await page.waitForFunction(() => RP && RP.key === '5829', null, { timeout: 60000 });
out.restored = true;
// 6. reload, as a driver does: the draft is listed, the page started on 5829, and the draft's tile appears on the Robots
// screen
await boot(true);
// stored: the drafts in browser storage at the reload (tells a lost draft from one that is stored but not listed)
out.reload = await page.evaluate(() => ({ robot: RP.key, mass: S.mass, inExtra: Object.keys(window.ROBOTS_EXTRA || {}), stored: Object.keys(JSON.parse(localStorage.getItem(RI_KEYS.drafts) || '{}')) }));
await page.evaluate(() => nav('robots'));
await page.waitForFunction(k => ROSTER.includes(k) && !!PV.models['draft:' + k], out.draft.key, { timeout: 60000 }).catch(() => {});
out.reload.tile = await page.evaluate(k => { syncMenu(); return !!document.querySelector('#rGrid .rtile[data-k="' + k + '"]'); }, out.draft.key);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify(out));
const near = (a, b, t) => typeof a === 'number' && Math.abs(a - b) <= t;
// every role of the robot type has exactly the parts of the component that had it in the fixture (fixtureRoles: in component order)
const want = (out.extended.fixtureRoles || []).map(r => r.split(':')[0]), rolesOk = want.length === 3 && want.every((t, i) => out.roles[t] && out.roles[t].comps.length === 1 && out.roles[t].comps[0] === i && out.roles[t].parts > 0 && out.roles[t].parts === out.roles[t].of);
if (!rolesOk) console.log('ROLES', JSON.stringify({ want, roles: out.roles }));
// 5829 is a legal robot: every size rule passes, its slapdown reaches out the front only, and its hood is its highest point
const rowOf = id => (out.rules?.rows || []).filter(r => r[0] === id);
const rulesOk = out.rulesShown === 'R104:true,R104:true,R107:true,R105:true,R106:true,R102:true' && out.rules && out.rules.ok && out.rules.shownAtTest === 6 &&
  rowOf('R104')[0][2] > 2 && rowOf('R104')[0][2] < 2.794 && rowOf('R105')[0][2] > 0.05 && rowOf('R105')[0][4] === 'front' && rowOf('R106')[0][4] === 'front' &&
  out.rules.brief && out.rules.brief.ok === true && out.rules.brief.fails.length === 0 && out.submit.rules && out.submit.rules.ok === true;
if (!rulesOk) console.log('rules check failed', JSON.stringify({ shown: out.rulesShown, rules: out.rules, submitted: out.submit.rules }));
const ok = out.importBtn && near(out.measured.modX, 0.2985, 0.003) && near(out.measured.hx, 0.44, 0.003) && near(out.measured.height, 0.556, 0.01) && out.measured.panel && out.measured.statusWithPreview &&
  out.controls.capMax === '120' && out.controls.fireMax === '60' && +out.controls.netLengthMax < 1.4 && +out.controls.netWidthMax < 1.4 && out.controls.exitX && out.controls.exitZ && out.controls.autoClear && out.preview.selected && out.preview.rendered &&
  rolesOk && out.draft.key && out.draft.tris <= 300000 && out.draft.size < 7e6 && out.draft.kind === 'dumper' && out.draft.fire === 10 && out.draft.intake === 30 && out.draft.cap === 40 && out.draft.team === '7777' &&
  out.test.bar && ['comp_0', 'comp_1', 'comp_2'].every(c => out.test.comps.includes(c)) && out.test.hoodProf && out.test.slap && /draft/i.test(out.test.lb) && out.test.moved > 0.3 && out.test.intook > 0 && out.test.preload > 0 && out.test.shot === out.test.preload && out.test.left === 0 &&
  out.backInEditor && out.submit.posts === 1 && out.submit.team === '7777' && out.submit.kind === 'dumper' && out.submit.privateKeys.length === 0 && out.submit.putBytes === out.draft.size && out.restored &&
  out.reload.robot === '5829' && near(out.reload.mass, 58.97, 0.01) && out.reload.inExtra.includes(out.draft.key) && out.reload.tile && rulesOk && errs.length === 0;
console.log('ERRORS', JSON.stringify(errs));
console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); server.close(); process.exit(ok ? 0 : 1);
