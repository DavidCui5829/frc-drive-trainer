// Real 2910 CAD: unchanged editable hopper bounds, CAD shooter/wall contacts, sustained continuous intake.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=6144']});
const page=await browser.newPage({viewport:{width:900,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();if(u.includes('/cad-fixture/'))return r.fulfill({path:path.resolve('assets',u.endsWith('/rest')?'2910 stowed (1).glb':'2910 moved (1).glb'),contentType:'model/gltf-binary'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    return /^(file|blob|data):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const result=await page.evaluate(async()=>{
    nav('robots');$('rImport').click();const files=await Promise.all(['rest','moved'].map(async n=>new File([await(await fetch('/cad-fixture/'+n)).arrayBuffer()],n+'.glb')));await __ri.readFiles(files);
    __ri.go(2);document.querySelector('[data-kind="dumper"]').click();__ri.go(3);Object.assign(RI_EDITOR.vals,{team:'2910',name:'CAD interior regression',closed:true,cap:55});
    const bounds=['hopLength','hopWidth','hopFloor','hopTop'].map(k=>RI_EDITOR.vals[k]);if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);
    const build={tris:RI_EDITOR.draft.tris,size:RI_EDITOR.draft.size};await __ri.startTest();paused=true;closeMenu();
    const P=player;P.x=8.27;P.y=4;P.th=P.vx=P.vy=P.w=P.tz=P.pitch=P.roll=0;resetMech();hopClear();balls=[];RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;RS.rollersOn=true;updateApp();cadFuelPose();
    const fields=RP._interior,profile={hop:RP.hop,app:P.app,kind:RP.kind},samples=[];let captured=0,maxStep=0;
    for(let i=0;i<7500;i++){
      simTime+=.004;if(i%5===0){RS.want=true;stepMech(.02);}
      if(i%55===0&&RS.held+RS.intakeQ.length<RP.cap){const ly=[0,.18,-.18,.08,-.08][captured%5],x=Math.max(P.hx+.1,P.app?.x1||0),o={x:P.x+x,y:P.y+ly,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};if(intakeCapture(o,ly)){balls.push(o);captured++;}}
      const previous=new Map(RS.intakeQ.map(o=>[o,[o.hx,o.hy,o.hz]]));stepHopper(.004);for(const [o,p] of previous)maxStep=Math.max(maxStep,Math.hypot(o.hx-p[0],o.hy-p[1],o.hz-p[2]));
      if(i%500===499)samples.push([+(i*.004).toFixed(1),RS.held,RS.intakeQ.length]);
    }
    // The editable hopper planes define its floor/ceiling, and only the deployed intake port is open.
    // Measure every other CAD surface independently, including the entire fixed shooter/chassis.
    let clearance=Infinity,shooterClearance=Infinity;
    for(const o of RS.hb)for(const c of RS.cadContacts){const p=cadFuelPoint(c,o.hx,o.hy,o.hz),F=c.F,d=RobotInterior.distance(F,...p),h=F.VS;
      if(F.name==='chassis')shooterClearance=Math.min(shooterClearance,d);
      const gx=RobotInterior.distance(F,p[0]+h,p[1],p[2])-RobotInterior.distance(F,p[0]-h,p[1],p[2]),gy=RobotInterior.distance(F,p[0],p[1]+h,p[2])-RobotInterior.distance(F,p[0],p[1]-h,p[2]),gz=RobotInterior.distance(F,p[0],p[1],p[2]+h)-RobotInterior.distance(F,p[0],p[1],p[2]-h);
      if(F.name==='comp_2'&&(Math.abs(gy)>2*Math.max(Math.abs(gx),Math.abs(gz))||o.intakeEntry&&cadIntakePort(c,o.hx,o.hy,o.hz)&&Math.abs(gx)>2*Math.max(Math.abs(gy),Math.abs(gz))))continue;
      clearance=Math.min(clearance,d);
    }
    return {bounds,build,profile,fields:fields.map(F=>({name:F.name,size:F.size,bounds:F.bounds})),held:RS.held,pending:RS.intakeQ.length,captured,samples,maxStep,clearance,shooterClearance,conserved:new Set([...RS.hb,...RS.intakeQ]).size===captured};
  });
  console.log(JSON.stringify(result));
  assert.ok(Math.abs(result.bounds[0]-.6786)<.005&&Math.abs(result.bounds[1]-.666)<.005&&Math.abs(result.bounds[2]-.155)<.005&&Math.abs(result.bounds[3]-.546)<.005,'keep existing 2910 hopper dimensions');
  assert.ok(result.fields.some(f=>f.name==='chassis')&&result.fields.some(f=>f.name==='comp_2'),'shooter and moving hopper walls need CAD contact fields');
  assert.ok(result.build.tris<=350000&&result.build.size<=7000000);assert.ok(result.held>=42,'sustained intake must get beyond an early shallow jam');assert.ok(result.conserved&&result.maxStep<.025);
  assert.ok(result.shooterClearance>.055,'fixed shooter must remain solid');assert.ok(result.clearance>.055,'held fuel must not phase deeply into CAD shooter/walls');assert.deepEqual(errors,[]);
  console.log('PASS 2910 CAD hopper boundaries, shooter contacts and sustained intake ERRORS []');
}finally{await browser.close();}
