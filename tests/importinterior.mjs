// Real 2910 CAD: unchanged editable hopper bounds, collision metadata and continuous shared intake.
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
  // the builder's first step: robot details, then the stowed and fully extended (moved) exports in their slots
  await page.evaluate(()=>nav('rimport'));await page.locator('#builderTeamNumber').fill('2910');await page.locator('#builderRobotName').fill('CAD interior regression');
  await page.setInputFiles('#builderStowedFile',path.resolve('assets','2910 stowed (1).glb'));
  await page.waitForFunction(()=>!RI_EDITOR.busy&&/Loaded|Stowed CAD:/.test($('builderStowedStatus').textContent),null,{timeout:600000});
  await page.setInputFiles('#builderExtendedFile',path.resolve('assets','2910 moved (1).glb'));
  await page.waitForFunction(()=>!RI_EDITOR.busy&&/^Compared|No matching|Could not/.test($('builderExtendedStatus').textContent),null,{timeout:600000});
  const result=await page.evaluate(async()=>{
    __ri.go(2);document.querySelector('[data-kind="dumper"]').click();__ri.go(3);
    // Editor ranges now mean bumper-to-hub gap; keep this flight fixture at 1.2–4.8 m centre distances.
    const gap=RB_LAYOUT.hubHalf+RI_EDITOR.M.hx;Object.assign(RI_EDITOR.vals,{team:'2910',name:'CAD interior regression',closed:true,cap:55,hubMin:1.2-gap,hubMax:4.8-gap});
    const bounds=['hopLength','hopWidth','hopFloor','hopTop'].map(k=>RI_EDITOR.vals[k]);if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);
    const build={tris:RI_EDITOR.draft.tris,size:RI_EDITOR.draft.size};await __ri.startTest();paused=true;closeMenu();
    const P=player;P.x=8.27;P.y=4;P.th=P.vx=P.vy=P.w=P.tz=P.pitch=P.roll=0;resetMech();hopClear();balls=[];RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;RS.rollersOn=true;updateApp();cadFuelPose();
    const fields=RP._interior,profile={hop:RP.hop,app:P.app,kind:RP.kind,hubMin:RP.shot.hubMin,hubMax:RP.shot.hubMax},samples=[];let captured=0,maxStep=0;
    for(let i=0;i<7500;i++){
      simTime+=.004;if(i%5===0){RS.want=true;stepMech(.02);}
      if(i%55===0&&RS.held+RS.intakeQ.length<RP.cap){const ly=[0,.18,-.18,.08,-.08][captured%5],x=intakeThroat().ax-.003,o={x:P.x+x,y:P.y+ly,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};if(intakeCapture(o,ly)){balls.push(o);captured++;}}
      const previous=new Map(RS.intakeQ.map(o=>[o,[o.hx,o.hy,o.hz]]));stepHopper(.004);for(const [o,p] of previous)maxStep=Math.max(maxStep,Math.hypot(o.hx-p[0],o.hy-p[1],o.hz-p[2]));
      if(i%500===499)samples.push([+(i*.004).toFixed(1),RS.held,RS.intakeQ.length]);
    }
    // A ball above an open rim can overhang it; below the rim the full radius must stay between the walls.
    const H=RP.hop,inside=RS.hb.every(o=>o.hx>=H.x0+BALL_R-.005&&o.hx<=hopFront()-BALL_R+.005&&(o.hz>=H.top-BALL_R||(o.hy>=H.y0+BALL_R-.005&&o.hy<=H.y1-BALL_R+.005))&&o.hz>=hopFloor(o.hx)+BALL_R-.005&&o.hz<=hopCeil(o.hx,o.hy)+.005);
    const back={x:P.x+H.x0,y:P.y,z:BALL_R,vx:0,vy:0,vz:0};const rearRefused=!intakeCapture(back,0);
    window.__storedFuel=RS.hb.map(o=>({...o,q:o.q.clone()}));
    const fixed=fields.find(f=>f.name==='chassis'),guards=[];
    // Press into the shooter from its storage boundary, not inside the intentionally compressible feeder channel.
    // Exercise the full contact sequence used by stepHopper; hopWalls alone only handles the coarse envelope.
    for(const y of [-.2,0,.2])for(const z of [.35,.45]){const o={hx:storageRearCAD(y,z)-.03,hy:y,hz:z,hvx:-1,hvy:0,hvz:0};for(let i=0;i<4;i++){hopWalls(o,hopFront());shooterFuelContact(o);hopperCADContact(o);}guards.push({y:o.hy,z:o.hz,x:o.hx,distance:RobotInterior.distance(fixed,o.hx,o.hz,-o.hy)});}
    const shooterOverlap=RS.hb.filter(o=>o.hx<.17&&o.hz>.30&&RobotInterior.distance(fixed,o.hx,o.hz,-o.hy)<BALL_R-.015).length;
    return {guards,shooterOverlap,surfaceSpeed:intakeSurfaceSpeed(),bounds,build,profile,fields:fields.map(F=>({name:F.name,size:F.size,bounds:F.bounds})),held:RS.held,pending:RS.intakeQ.length,captured,samples,maxStep,inside,rearRefused,conserved:new Set(balls).size===captured&&balls.length===captured,capacity:RP.cap};
  });
  if(process.env.SIM_EXPORT_FIXTURE_DIR){const destination=path.resolve(process.env.SIM_EXPORT_FIXTURE_DIR);fs.mkdirSync(destination,{recursive:true});const data=await page.evaluate(async()=>{const d=RI_EDITOR.draft,b=new Uint8Array(await riGet('glb','draft:'+d.key));let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {profile:d.profile,model:btoa(s)};});fs.writeFileSync(path.join(destination,'2910-profile.json'),JSON.stringify(data.profile));fs.writeFileSync(path.join(destination,'2910-model.glb'),Buffer.from(data.model,'base64'));}
  console.log(JSON.stringify(result));
  assert.ok(Math.abs(result.bounds[0]-.6786)<.005&&Math.abs(result.bounds[1]-.666)<.005&&Math.abs(result.bounds[2]-.155)<.005&&Math.abs(result.bounds[3]-.546)<.005,'keep existing 2910 hopper dimensions');
  assert.ok(Math.abs(result.profile.hubMin-1.2)<.001&&Math.abs(result.profile.hubMax-4.8)<.001,'bumper-gap inputs convert to the configured centre distances');
  assert.ok(result.fields.some(f=>f.name==='chassis')&&result.fields.some(f=>f.name==='comp_2'),'shooter and moving hopper walls need CAD contact fields');
  assert.ok(result.build.tris<=350000&&result.build.size<=7000000);assert.ok(result.held>=42,'sustained intake must get beyond an early shallow jam');assert.ok(result.conserved&&result.maxStep<.004*result.surfaceSpeed);assert.equal(result.shooterOverlap,0,'stored fuel must stay clear of the fixed shooter');for(const g of result.guards)assert.ok(g.distance>=.06,'the shooter must block fuel at '+JSON.stringify(g));
  assert.ok(result.inside&&result.rearRefused,'fuel stays inside its hopper and cannot enter through the robot rear');assert.ok(result.held+result.pending<=result.capacity);assert.deepEqual(errors,[]);
  const shots=await page.evaluate(async()=>{
    const results=[];for(const C of [{d:1.2,n:8},{d:1.2,n:__storedFuel.length},{d:2.5,n:__storedFuel.length},{d:4.8,n:__storedFuel.length}]){
      resetMech();hopClear();balls=[];const b=player,h=hubOf(ownAl());b.x=C.d<3?h.x-C.d:.75;b.y=C.d<3?h.y:h.y-Math.sqrt(C.d*C.d-(h.x-b.x)**2);b.th=Math.atan2(h.y-b.y,h.x-b.x)-Math.PI;b.vx=b.vy=b.w=b.tz=b.pitch=b.roll=0;
      RS.want=false;RS.deploy=RS.slide=RS.slapT=1;RS.hopOut=true;RS.feedQ=[];RS.feeding=RS.rollersOn=false;RS.hb=__storedFuel.slice(0,C.n).map(o=>({...o,st:'held',own:RS,q:o.q.clone(),hvx:0,hvy:0,hvz:0}));RS.held=RS.hb.length;balls.push(...RS.hb);updateApp();rebuildBallMesh();
      const initial=new Set(RS.hb),count=new Map(),firstScores=new Set(),launch0=launchFuel,score0=enterHub;let first=null,last=null;
      window.launchFuel=(...args)=>{const o=args[0];if(initial.has(o)){count.set(o,(count.get(o)||0)+1);first??=simTime;last=simTime;}return launch0(...args);};
      window.enterHub=(o,h)=>{if(initial.has(o)&&count.get(o)===1)firstScores.add(o);return score0(o,h);};
      let seed=58291706;const random=Math.random;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};try{for(let i=0;i<4000*12;i++)__sim.step();}finally{window.__ap=null;Math.random=random;window.launchFuel=launch0;window.enterHub=score0;}
      results.push({...C,shot:count.size,firstScores:firstScores.size,left:RS.held,feed:RS.feedQ.length,bps:(count.size-1)/(last-first)});
    }
    let last=performance.now(),gap=0;const tick=setInterval(()=>{const now=performance.now();gap=Math.max(gap,now-last);last=now;},10),start=performance.now();RP.shot.hubMin=1.3;
    try{await prepareImportedShooter();}finally{clearInterval(tick);}const background={ms:performance.now()-start,maxTimerGap:gap};
    const h=hubOf(ownAl());player.x=h.x-1.2;player.y=h.y;player.th=Math.PI;player.vx=player.vy=0;RS.shoot=true;RS.shotLatch=true;stepShooter(.02);const rejected=!RS.shot.ready&&RS.shot.why==='outside configured hub range';
    return {results,background,rejected,autoTune:RP.shot.autoTune};
  });
  console.log(JSON.stringify({shots}));for(const r of shots.results){assert.equal(r.shot,r.n);assert.ok(r.firstScores>=r.n*.9,'requested range must score through actual flight: '+JSON.stringify(r));assert.equal(r.left,0);assert.equal(r.feed,0);}
  assert.ok(shots.autoTune&&shots.rejected);assert.ok(shots.background.maxTimerGap<150,'calibration must not block gameplay');assert.deepEqual(errors,[]);
  console.log('PASS real 2910 CAD bounds, shared intake, rear rejection, capacity and continuous travel ERRORS []');
}finally{await browser.close();}
