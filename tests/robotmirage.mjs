// Robot editor with a real two-file export (Mirage public release, assets/: Onshape, 69 547 parts, the moved file at a
// finer detail level). Both files picked at once: the one named "moved" is the moved pose; each part's motion comes from
// its placement; the front is turned to the side the intake reaches out of; six mechanisms come out: two turrets, a
// hood riding on each, the intake (slapdown) and the hopper slide. Chains, belts and spinning wheels are not mechanisms.
// Skipped when the files are not in assets/.                                  node tests/robotmirage.mjs <dist>
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, 'vendor'), dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'dist'));
const FA = path.join(HERE, '..', 'assets', 'Mirage Public Release stowed real (1).glb'), FB = path.join(HERE, '..', 'assets', 'Mirage Public Release really moved (1).glb');
if (!fs.existsSync(FA) || !fs.existsSync(FB)) { console.log('skipped: Mirage files not in assets/'); console.log('ERRORS []'); process.exit(0); }
const LIBS = ['three.min.js', 'GLTFLoader.js', 'meshopt_decoder.js', 'DRACOLoader.js', 'GLTFExporter.js', 'meshopt_simplifier.js', 'draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6144'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route('**/*', r => { const u = r.request().url(); for (const f of LIBS) if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(VENDOR, f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' }); if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + dir + '/index.html'); await page.waitForFunction(() => window.__robotLoaded === true && FMAP.ready && LD.done, null, { timeout: 240000 });
await page.evaluate(() => { window.__noReload = 1; window.__noDraw = 1; nav('rimport'); });
const t0 = Date.now();
// the builder's two upload slots: the stowed export, then the moved (fully extended) one
await page.locator('#builderTeamNumber').fill('1706'); await page.locator('#builderRobotName').fill('Mirage');
await page.setInputFiles('#builderStowedFile', [FA]);
await page.waitForFunction(() => !RI_EDITOR.busy && /Loaded|Stowed CAD:/.test($('builderStowedStatus').textContent), null, { timeout: 900000 });
await page.setInputFiles('#builderExtendedFile', [FB]);
await page.waitForFunction(() => RI_EDITOR.pose && !RI_EDITOR.busy && RI_EDITOR.mechs.some(m => m.pose), null, { timeout: 900000 });
await page.waitForTimeout(2000); await page.waitForFunction(() => !RI_EDITOR.busy, null, { timeout: 600000 });
const R = await page.evaluate(() => { const E = RI_EDITOR, P = E.mechs.filter(m => m.pose), f = v => +(+v).toFixed(3);
  return { base: E.src.name, yaw: E.orient.yaw, say: E.pose.say, status: document.getElementById('riStatus').textContent, n: P.length, mechs: P.map(m => ({ type: m.type, travel: m.travel, flip: m.flip, parent: m.parent ? E.mechs.find(x => x.id === m.parent).type : null, axis:m.poseMotion?.axis,pivot: m.pivot.map(f) })) }; });
R.s = Math.round((Date.now() - t0) / 1000);
console.log(JSON.stringify(R));
const T = t => R.mechs.filter(m => m.type === t);
const ok = /stowed/.test(R.base) && R.yaw === 2 && R.n === 6 && T('turret').length === 2 && T('hood').length === 2 && T('hood').every(m => m.parent === 'turret') &&
  T('slap').length === 1 && Math.abs(T('slap')[0].travel - 109.9) < 1 && T('hopper').length === 1 && Math.abs(T('hopper')[0].travel - 0.305) < 0.003 && /placement/.test(R.status) && !errs.length;
// Verify the geometry roles and the receiving compartment, not just the number of labels.
assert.ok(T('turret').every(m=>Math.abs(m.axis[1])>.99));
assert.ok(T('hood').every(m=>Math.abs(m.axis[2])>.99));
const ui=await page.evaluate(async()=>{const E=RI_EDITOR;__ri.go(3);E.vals.closed=false;E.vals.top='net';__ri.go(3);
  const C=E.hopperRegion,m=__ri.hopperMech(),old=m.travel,initial=E.vals.netLength;
  m.travel+=.1;__ri.go(3);const extended=E.vals.netLength;m.travel=old;
  const slider=document.querySelector('[data-v="netLength"]');slider.value=String(initial-.05);slider.dispatchEvent(new Event('input'));
  const manual=E.vals.netLength;m.travel+=.1;__ri.go(3);const kept=E.vals.netLength;m.travel=old;document.getElementById('riAutoNet').click();
  window.__noDraw=false;__ri.view3d();const before={...E.previewExit},overlay=E.valueGuides;
  const marker=overlay.userData.exit,geometries=[];overlay.traverse(o=>{if(o.geometry)geometries.push(o.geometry.uuid);});
  const edit=(k,v)=>{const i=document.querySelector('[data-v="'+k+'"]');i.value=String(v);i.dispatchEvent(new Event('input'));return +i.value;};
  const start=performance.now(),expectedX=edit('shotX',E.vals.shotX+.025),expectedZ=edit('shotZ',E.vals.shotZ+.03);await new Promise(requestAnimationFrame);
  const after={...E.previewExit},afterGeometries=[];overlay.traverse(o=>{if(o.geometry)afterGeometries.push(o.geometry.uuid);});
  const ms=performance.now()-start;window.__noDraw=true;
  Object.assign(E.vals,{team:'1706',name:'Fresh dual-turret CAD test',cap:60,hubMin:1.2,hubMax:5});
  document.getElementById('riAutoExit').click();
  return {expectedX:expectedX+E.mechs.find(m=>m.type==='turret').pivot[0],expectedZ,cargo:C,initial,extended,manual,kept,before,after,sameOverlay:overlay===E.valueGuides,sameGeometry:JSON.stringify(geometries)===JSON.stringify(afterGeometries),ms,estimate:E.shooterEstimate&&{x:E.shooterEstimate.x,z:E.shooterEstimate.z,method:E.shooterEstimate.method},exit:[E.vals.shotX,E.vals.shotZ]};
});
console.log('import UI',JSON.stringify(ui));
assert.ok(ui.cargo.storageDetected&&ui.cargo.x0>-.05,'storage belongs in front of both towers');
assert.ok(Math.abs(ui.extended-ui.initial-.1)<.002,'auto net uses the full hopper travel, including turret robots with a separate hopper slide');
assert.equal(ui.kept,ui.manual,'later comparisons/travel changes preserve a manual net');
assert.ok(Math.abs(ui.after.x-ui.expectedX)<1e-6&&Math.abs(ui.after.z-ui.expectedZ)<1e-6,'muzzle sliders update the live position');
assert.ok(ui.sameOverlay&&ui.sameGeometry,'slider changes reuse preview geometry');
await page.evaluate(async()=>{if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);});
if(process.env.SIM_EXPORT_FIXTURE_DIR){const destination=path.resolve(process.env.SIM_EXPORT_FIXTURE_DIR);fs.mkdirSync(destination,{recursive:true});const data=await page.evaluate(async()=>{const d=RI_EDITOR.draft,b=new Uint8Array(await riGet('glb','draft:'+d.key));let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {profile:d.profile,model:btoa(s)};});fs.writeFileSync(path.join(destination,'1706-profile.json'),JSON.stringify(data.profile));fs.writeFileSync(path.join(destination,'1706-model.glb'),Buffer.from(data.model,'base64'));}
const physics=await page.evaluate(async()=>{await __ri.startTest();paused=true;closeMenu();const P=player;P.x=8.27;P.y=4;P.th=P.vx=P.vy=P.w=P.tz=P.pitch=P.roll=0;resetMech();hopClear();balls=[];
  RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;RS.rollersOn=true;updateApp();cadFuelPose();
  for(let i=0;i<70;i++){const o={st:'floor',x:0,y:0,z:0,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M};if(hopAdd(o,[0,.15,-.15][i%3]))balls.push(o);for(let j=0;j<60;j++)stepHopper(.004);}
  const loaded=RS.held,overlap=RS.hb.filter(o=>!shooterFuelClear(o.hx,o.hy,o.hz-.002)).length;
  const towerProbes=[];for(const c of RS.cadShooters){const B=c.F.bounds;if(!B)continue;const p=new THREE.Vector3((B[0]+B[3])/2,(B[1]+B[4])/2,(B[2]+B[5])/2).applyMatrix4(c.pose),o={hx:p.x,hy:-p.z,hz:p.y,hvx:0,hvy:0,hvz:0};
    let min=1,best;for(let x=B[0];x<=B[3];x+=.025){const d=RobotInterior.distance(c.F,x,(B[1]+B[4])/2,(B[2]+B[5])/2);if(d<min){min=d;best=x;}}
    if(best!=null){p.set(best,(B[1]+B[4])/2,(B[2]+B[5])/2).applyMatrix4(c.pose);Object.assign(o,{hx:p.x,hy:-p.z,hz:p.y});const before=shooterFuelDistance(c,o.hx,o.hy,o.hz);for(let i=0;i<12;i++)shooterFuelContact(o);towerProbes.push({before,after:shooterFuelDistance(c,o.hx,o.hy,o.hz)});}}
  const h=hubOf(ownAl()),side=ownAl()==='red'?1:-1;P.x=h.x+side*2.5;P.y=h.y;P.th=side>0?Math.PI:0;P.vx=P.vy=P.w=0;RS.want=false;/* in front of the hub, in its own alliance zone: from behind, its shots met the frame of the backstop net and some came back into the robot */RS.deploy=RS.slide=1;const n0=GAME.shotsFired;
  window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};for(let i=0;i<4000*12;i++)__sim.step();window.__ap=null;
  return {loaded,overlap,towerProbes,shot:GAME.shotsFired-n0,left:RS.held,feed:RS.feedQ.length,fields:RS.cadShooters.length};
});
console.log('import collision/shooting',JSON.stringify(physics));
assert.ok(physics.loaded>=35,'the receiving compartment must load a useful hopper');assert.equal(physics.overlap,0,'stored fuel clears the actual shooter surfaces');
assert.ok(physics.fields>=4&&physics.towerProbes.length>=4);for(const p of physics.towerProbes)assert.ok(p.after>.06,'CAD tower and hood surfaces physically push fuel clear');
assert.equal(physics.left,0);assert.equal(physics.feed,0);assert.equal(physics.shot,physics.loaded,'collision protection cannot jam shooting');
console.log('ERRORS', JSON.stringify(errs)); console.log(ok ? 'PASS' : 'FAIL'); await browser.close(); process.exit(ok ? 0 : 1);
