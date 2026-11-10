// Robot editor with a single GLB (cad/drivebase/mk5n_drivebase.glb, a raw Onshape export: Z up, CAD origin, named
// sub-assemblies): the page finds the up axis, stands it on the floor and centres it on its wheels (modules at
// +-10.875 in); turning the front swaps X and Y. Picking parts in the view: a click takes the named part under the
// cursor, Bigger takes its sub-assembly, Smaller goes back; clicking a coloured part again, Take out mode or shift-click
// take it back out and Undo restores it; Box takes (or takes out) every part mostly inside a dragged box, lit up while dragging; Hinge puts the pivot
// where you click.
// Usage: node tests/robotglb.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
// Picking requires the live preview, even during a logic-only gameplay sweep.
await page.evaluate(() => { window.__noDraw = false; window.__noReload = 1; nav('rimport'); });
await page.setInputFiles('#riFileIn', [path.join(HERE, '..', 'cad', 'drivebase', 'mk5n_drivebase.glb')]);
await page.waitForFunction(() => RI_EDITOR.M && !RI_EDITOR.busy, null, { timeout: 240000 });
// this checks the editor's own tools on one file; the first-step gate (stowed + extended GLBs) exempts drafts
await page.evaluate(() => { RI_EDITOR.draft = RI_EDITOR.draft || { info: {} }; __ri.go(1); });
const r = await page.evaluate(() => { const E = RI_EDITOR, M = E.M, f = x => x == null ? null : +x.toFixed(4); return { up: E.orient.up, shift: E.shift.map(f), modX: f(M.modX), modY: f(M.modY), hx: f(M.hx), hy: f(M.hy), height: f(M.heightCAD), notes: M.notes, mods: Object.keys(M.modules) }; });
// rotate the front 90 degrees: X and Y swap
await page.evaluate(() => document.querySelector('[data-yaw="1"]').click());
r.turned = await page.evaluate(() => ({ modX: +RI_EDITOR.M.modX.toFixed(4), modY: +RI_EDITOR.M.modY.toFixed(4), hx: +RI_EDITOR.M.hx.toFixed(4) }));
await page.evaluate(() => document.querySelector('[data-yaw="0"]').click());
// picking: an arm, clicked in the middle of the view (the drive base), then Bigger, Smaller, shift-click, Box, Hinge
r.pick = await page.evaluate(() => { const E = RI_EDITOR, cnt = m => m.sel.reduce((a, s) => a + (s.k === 'tris' ? s.tris.length : 1e6), 0), n = () => { const m = E.mechs.find(x => x.id === E.act); return m.sel.length ? __ri.owners() && [...__ri.owners().values()].reduce((a, o) => a + o.filter(w => w === E.mechs.indexOf(m) + 1).length, 0) : 0; };
  __ri.go(2); __ri.addMech('arm'); __ri.view3d(); const o = {};
  o.hit = __ri.pickAt(0, -0.1, false); o.one = n(); o.node1 = E.pick.last && E.pick.last.s && E.pick.last.s.node.name;
  __ri.grow(1); o.bigger = n(); o.node2 = E.pick.last.s.node.name; __ri.grow(-1); o.smaller = n();
  // deselecting: clicking the coloured part again takes it out, Undo puts it back, Take out mode removes on click
  const m0 = E.mechs.find(x => x.id === E.act);
  __ri.pickAt(0, -0.1, false); o.again = n(); __ri.undo(m0); o.undone = n();
  E.pick.out = true; __ri.pickAt(0, -0.1, false); o.outMode = n(); E.pick.out = false; __ri.undo(m0);
  __ri.pickAt(0, -0.1, true); o.back = n();
  // Box: the parts it will take light up while dragging, then it takes them whole (named parts, not cut triangles)
  const bp = __ri.boxParts([-0.15, -0.3], [0.15, 0.1]); o.boxParts = bp.nodes.length + bp.pieces.length; o.preview = __ri.boxPreview(bp); __ri.boxPreview(null);
  const s0 = m0.sel.length; __ri.boxSelect([-0.15, -0.3], [0.15, 0.1], false); o.box = n(); o.boxWhole = m0.sel.slice(s0).every(s => s.k === 'node'); __ri.boxSelect([-0.15, -0.3], [0.15, 0.1], true); o.boxOut = n(); __ri.undo(m0); o.boxUndo = n();
  const m = E.mechs.find(x => x.id === E.act), p0 = m.pivot.slice(); E.pick.mode = 'hinge'; __ri.pickAt(0, -0.1, false); o.hinge = { moved: m.pivot.some((v, i) => Math.abs(v - p0[i]) > 1e-3), set: m.pivotSet };
  return o; });
// the same box with the real mouse, without switching to the Box tool: Ctrl + drag adds, right-drag with shift takes out
r.drag = await (async () => {
  const cnt = () => page.evaluate(() => { const E = RI_EDITOR, m = E.mechs.find(x => x.id === E.act); return [...__ri.owners().values()].reduce((a, o) => a + o.filter(w => w === E.mechs.indexOf(m) + 1).length, 0); });
  await page.evaluate(() => { const E = RI_EDITOR, m = E.mechs.find(x => x.id === E.act); m.sel = []; m.ver++; E.pick.mode = 'select'; __ri.view3d(); });
  const b = await page.locator('#riCv').boundingBox(), at = (nx, ny) => [b.x + (nx + 1) / 2 * b.width, b.y + (1 - ny) / 2 * b.height];
  const o = { before: await cnt() }, [x0, y0] = at(-0.15, 0.1), [x1, y1] = at(0.15, -0.3);
  await page.keyboard.down('Control'); await page.mouse.move(x0, y0); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await page.waitForTimeout(40); }
  await page.waitForTimeout(150); await page.mouse.move(x1 + 1, y1 + 1);
  await page.mouse.up(); await page.keyboard.up('Control'); o.ctrl = await cnt();
  await page.keyboard.down('Shift'); await page.mouse.move(x0, y0); await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8);
  await page.mouse.up({ button: 'right' }); await page.keyboard.up('Shift'); o.rightOut = await cnt();
  return o; })();
console.log(JSON.stringify(r));
const near = (a, b) => Math.abs(a - b) <= 0.003, P = r.pick;
const ok = r.up === 'z' && near(r.modX, 10.875 * 0.0254) && near(r.modY, 10.875 * 0.0254) && !r.notes.length && r.mods.length === 4 &&
  near(r.turned.modX, r.modY) && near(r.turned.hx, r.hy) &&
  P.hit && P.one > 0 && P.bigger > P.one && P.smaller === P.one && P.again === 0 && P.undone === P.one && P.outMode === 0 && P.back === 0 && P.box > 0 && P.boxParts > 0 && P.preview > 0 && P.boxWhole && P.boxOut === 0 && P.boxUndo === P.box && P.hinge.moved && P.hinge.set && r.drag.before === 0 && r.drag.ctrl === P.box && r.drag.rightOut === 0 && !errs.length;
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
