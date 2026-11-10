// Consecutive CAD comparisons through the editor: a turret, its independently moved hood, then another subsystem.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'poses-'));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.addScriptTag({path:path.join(vendor,'GLTFExporter.js')});
  const files=await page.evaluate(async()=>{
    const root=new THREE.Group();root.name='RobotAssembly';
    function group(name,parent=root,x=0,y=0,z=0){const g=new THREE.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;}
    function box(name,parent,size,at){const m=new THREE.Mesh(new THREE.BoxGeometry(...size,3,3,3),new THREE.MeshStandardMaterial({color:0x888888}));m.name=name;m.position.set(...at);parent.add(m);}
    box('FixedFrame',root,[.65,.08,.65],[0,.08,0]);
    const turret=group('AssemblyA',root,-.12,.32,0);box('TurretBody',turret,[.26,.08,.18],[.08,.04,0]);box('TurretBracket',turret,[.04,.14,.08],[-.06,.08,-.05]);
    const hood=group('AssemblyB',turret,0,.12,0);box('HoodPlate',hood,[.2,.025,.18],[.07,.02,0]);
    const slide=group('AssemblyC',root,.32,.12,0);box('SlideCrossbar',slide,[.07,.07,.48],[0,0,0]);box('SlideRail',slide,[.20,.04,.04],[.06,.06,.20]);
    const lift=group('AssemblyD',root,-.28,.15,.22);box('LiftPlate',lift,[.06,.28,.12],[0,.12,0]);
    const files={};for(const [name,t,h,s,l] of [['rest',0,0,0,0],['pose1',.6,0,0,0],['pose2',0,.4,.18,0],['pose3',.8,.5,.22,.12]]){
      turret.rotation.y=t;hood.rotation.z=h;slide.position.x=.32+s;lift.position.y=.15+l;root.updateMatrixWorld(true);
      const b=await new Promise(ok=>new THREE.GLTFExporter().parse(root,ok,{binary:true})),a=new Uint8Array(b);let text='';for(let i=0;i<a.length;i+=8192)text+=String.fromCharCode(...a.subarray(i,i+8192));files[name]=btoa(text);
    }return files;
  });
  for(const [name,b64] of Object.entries(files))await fs.writeFile(path.join(tmp,name+'.glb'),Buffer.from(b64,'base64'));
  // the builder's first step: robot details, the stowed GLB and the first moved pose as the extended GLB; the Mechanisms
  // step then takes further poses (riPoseIn)
  await page.evaluate(()=>nav('rimport'));await page.locator('#builderTeamNumber').fill('1234');await page.locator('#builderRobotName').fill('Pose test');
  await page.setInputFiles('#builderStowedFile',path.join(tmp,'rest.glb'));
  await page.waitForFunction(()=>RI_EDITOR.M&&!RI_EDITOR.busy&&/Loaded/.test($('builderStowedStatus').textContent),null,{timeout:120000});await page.evaluate(()=>{RI_EDITOR.orient.userYaw=true;});
  await page.setInputFiles('#builderExtendedFile',path.join(tmp,'pose1.glb'));await page.waitForFunction(()=>RI_EDITOR.poseFiles?.length===1&&!RI_EDITOR.busy&&/^Compared/.test($('builderExtendedStatus').textContent),null,{timeout:120000});
  await page.evaluate(()=>__ri.go(2));
  const first=await page.evaluate(()=>{const E=RI_EDITOR;const m=E.mechs.find(m=>m.pose);m.pivot[0]+=.002;m.travel=77;m.flip=true;m.drive='shoot';window.__original=m;return {id:m.id,pivot:m.pivot.slice(),count:E.mechs.length,parts:m.sel.reduce((n,s)=>n+s.tris.length,0)};});assert.equal(first.count,1);
  // The second pose returns the turret to rest, exposes its hood and moves an unrelated slide. The third exposes a lift.
  await page.setInputFiles('#riPoseIn',[path.join(tmp,'pose2.glb'),path.join(tmp,'pose3.glb')]);
  await page.waitForFunction(()=>RI_EDITOR.poseFiles?.length===3&&!RI_EDITOR.busy,null,{timeout:120000});
  const result=await page.evaluate(()=>{const E=RI_EDITOR,m=__original,hood=E.mechs.find(m=>m.type==='hood');return {count:E.mechs.length,identity:E.mechs.includes(m),first:{id:m.id,pivot:m.pivot.slice(),travel:m.travel,flip:m.flip,drive:m.drive,parts:m.sel.reduce((n,s)=>n+s.tris.length,0)},hood:hood&&{parent:hood.parent,count:hood.sel.reduce((n,s)=>n+s.tris.length,0)},types:E.mechs.map(m=>m.type),ids:E.mechs.map(m=>m.id),status:E.pose.say};});
  assert.equal(result.count,4,JSON.stringify(result));assert.ok(result.identity);assert.deepEqual(result.first,{id:first.id,pivot:first.pivot,travel:77,flip:true,drive:'shoot',parts:first.parts});
  assert.ok(result.hood&&result.hood.parent===first.id&&result.hood.count>60,'the newly discovered hood belongs to the preserved turret');
  assert.ok(result.types.includes('elevator'));
  await page.setInputFiles('#riPoseIn',path.join(tmp,'pose3.glb'));await page.waitForFunction(()=>!RI_EDITOR.busy,null,{timeout:120000});
  assert.deepEqual(await page.evaluate(()=>RI_EDITOR.mechs.map(m=>m.id)),result.ids,'re-uploading a pose cannot duplicate or remove mechanisms');
  await page.evaluate(()=>__ri.addPose(new File([new Uint8Array([1,2,3])],'invalid.glb')));
  assert.deepEqual(await page.evaluate(()=>RI_EDITOR.mechs.map(m=>m.id)),result.ids,'a failed comparison leaves prior mechanisms intact');
  await page.evaluate(()=>__ri.go(1));await page.click('[data-yaw="2"]');
  assert.deepEqual(await page.evaluate(()=>RI_EDITOR.mechs.map(m=>m.id)),result.ids,'changing orientation preserves mechanisms from every comparison');
  await page.setInputFiles('#riFileIn',['rest','pose1','pose2','pose3'].map(n=>path.join(tmp,n+'.glb')));
  await page.waitForFunction(()=>RI_EDITOR.poseFiles?.length===3&&!RI_EDITOR.busy,null,{timeout:120000});
  assert.equal(await page.evaluate(()=>RI_EDITOR.mechs.length),4,'a rest file and several poses may also be selected together');
  assert.deepEqual(errors,[]);console.log(JSON.stringify(result));console.log('PASS consecutive pose uploads, nested hood, settings/identity preservation, repeat, failed file and reorientation ERRORS []');
}finally{await browser.close();await fs.rm(tmp,{recursive:true,force:true});}
