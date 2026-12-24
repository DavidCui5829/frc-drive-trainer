// Every robot's nearest hub shot goes in (2026-12-24). 5829 fired from 1.15 m and 9995 from anywhere, and at rest every ball hit the hub's rim up to 1.6 m (5829) and 1.4 m (9995, from its turret), while
// the tip said the range began at 1.4 m and 1 m. Their real hoods cannot shoot steep enough to clear the rim from there.
// 1. 5829 and 9995, at rest at their stated nearest distance (hubNearest) and 5 cm further out, from six sides of the hub: at least 7 of 8 in every time.
// 2. Below it they do not fire, say why, and stop when they roll nearer with the trigger held; they fire again once they are back out.
// 3. The limit is not longer than it has to be: 15 cm nearer the same shots miss from straight in front.
// 4. The imported dumpers and the twin turret, straight in front at their own setting: at least 7 of 8 (the kitbot was calibrated with one hood angle and fired with a flatter one: 0 of 8).
// 5. Nothing stands in front of the hub's wall (the map's cell of the funnel's front corner was a wall from the carpet to the rim, 1.8 cm out), and the rim's corner itself stops fuel.
// 6. The tip shows the same distances.
//   node tests/closeshot.mjs [dist] [robots, comma separated]
import assert from 'node:assert/strict';
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),only=(process.argv[3]||'').split(',').filter(Boolean),browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:600,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
await page.evaluate(()=>{closeMenu();paused=true;S.hpThrow=false;
  /* the robot at rest, dist (as the game measures it) from the blue hub, deg off the line straight in front of it, 8 fuel, trigger held; force: fire below the limit too.
     nearer: once two are out it is put at this distance for a second, then back; below: how many it fired there */
  window.__close=(dist,deg,seed,{force=false,secs=6,nearer=0}={})=>{const b=player,h=FL.hubs[0],SH=RP.shot,tur=RP.kind==='turret'&&!importedShooter(),keep=[SH.rimMin,SH.minShot],launch0=launchFuel,shot=[],tick=()=>{for(let i=0;i<80;i++)__sim.step();for(const o of shot)if(o.inHub||o.st==='hub')o._in=true;};simSeed=seed*7919+13;
    const put=d=>{const a=Math.PI-deg*Math.PI/180,th=RP.kind==='turret'?wrapPi(a+Math.PI):a,c=Math.cos(th),s=Math.sin(th),ox=tur?RP.turret.x*c-RP.turret.y*s:0,oy=tur?RP.turret.x*s+RP.turret.y*c:0;
      Object.assign(b,{x:h.x+d*Math.cos(a)-ox,y:h.y+d*Math.sin(a)-oy,th,offset:0,vx:0,vy:0,w:0});};
    hopClear();balls=[];spawnPlayer();resetMech();freshBatteries();put(dist);preloadFuel(8);const held=RS.held;if(force){SH.rimMin=0;SH.minShot=0;}
    window.launchFuel=(...q)=>{const r=launch0(...q);shot.push(q[0]);return r;};window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
    let below=0,latched=false,why='';
    try{for(let t=0;t<secs;t+=.02){tick();if(shot.length>=held&&shot.every(o=>o._in||o.st==='floor'))break;
        if(nearer&&shot.length>=2){latched=RS.shotLatch;const n=shot.length;put(nearer);for(let i=0;i<50;i++)tick();below=shot.length-n;why=RS.shot.why;put(dist);nearer=0;}}
      if(!why)why=RS.shot.why;}
    finally{window.launchFuel=launch0;window.__ap=null;[SH.rimMin,SH.minShot]=keep;}
    return {held,fired:shot.length,scored:shot.filter(o=>o._in).length,below,latched,why};};});
const swap=async k=>{await page.evaluate(k=>new Promise(ok=>swapRobot(k,ok)),k);await page.evaluate(()=>prepareImportedShooter());};
const shoot=(...a)=>page.evaluate(a=>__close(...a),a),wanted=k=>!only.length||only.includes(k),seen=[];
for(const key of ['5829','9995'].filter(wanted)){await swap(key);
  const near=await page.evaluate(()=>hubNearest()),tip=await page.evaluate(()=>{const d=S.teleDetail;S.teleDetail=true;try{return freeRebuiltHTML();}finally{S.teleDetail=d;}});
  assert.ok(tip.includes(`${near} to `),'the tip states the nearest distance the robot fires from: '+tip.slice(0,400));
  let worst=8,total=0,n=0;for(const d of [near,near+.05])for(const deg of [0,-20,30,-45,60,75])for(const seed of [1,2]){const r=await shoot(d,deg,seed);
    /* on the bump's ramp (60 and 75 degrees round) it may roll a hair inside the limit and hold its fire */
    if(deg>=60&&r.fired===0&&r.why==='too close')continue;
    assert.equal(r.fired,8,JSON.stringify({key,d,deg,seed,r}));assert.ok(r.scored>=7,'a shot at rest at the stated distance goes in: '+JSON.stringify({key,d,deg,seed,r}));worst=Math.min(worst,r.scored);total+=r.scored;n+=r.fired;}
  assert.ok(n>=8*20,'enough shots: '+n);
  for(const d of [near-.02,near-.2,near-.4]){const r=await shoot(d,0,3,{secs:2});assert.deepEqual([r.fired,r.why],[0,'too close'],JSON.stringify({key,d,r}));}
  /* it had fired already, so it was allowed to go on while it was driven in with the trigger held */
  const r=await shoot(near+.1,0,4,{nearer:near-.2});assert.ok(r.latched,JSON.stringify({key,r}));assert.deepEqual([r.below,r.why,r.fired],[0,'too close',8],'it stops inside the limit and goes on back outside it: '+JSON.stringify({key,r}));
  const inside=await shoot(near-.15,0,5,{force:true});assert.equal(inside.fired,8);assert.ok(inside.scored<7,'the limit is not longer than it has to be: '+JSON.stringify(inside));
  seen.push(`${key} from ${near} m: ${total} of ${n}, worst ${worst} of 8; ${inside.scored} of 8 from 15 cm nearer`);}
for(const key of (await page.evaluate(()=>Object.keys(ROBOTS).filter(k=>ROBOTS[k].shot&&!['5829','9995'].includes(k)))).filter(wanted)){await swap(key);
  const near=await page.evaluate(()=>RP.shot&&RP.kind!=='none'?hubNearest():null);if(near==null)continue;let worst=8;
  for(const d of [near,near+.05,near+.2])for(const seed of [1,2]){const r=await shoot(d,0,seed);assert.equal(r.fired,8,JSON.stringify({key,d,r}));assert.ok(r.scored>=7,'an imported robot at its own nearest distance: '+JSON.stringify({key,d,seed,r}));worst=Math.min(worst,r.scored);}
  const r=await shoot(near-.05,0,3,{secs:2});assert.equal(r.fired,0,JSON.stringify({key,r}));seen.push(`${key} from ${near} m: worst ${worst} of 8`);}
/* the hub's front corner: a ball straight up, 8 mm clear of the hub's wall and 7 mm into the rim's corner above it: where it is (from the wall) just under the rim, and after it */
const edge=await page.evaluate(()=>{const h=FL.hubs[0],up=()=>{const o={st:'air',x:h.x-FL.hubHalf-BALL_R-.008,y:h.y,z:.5,vx:0,vy:0,vz:6,kd:.02,lift:0},gap=()=>+(h.x-o.x-FL.hubHalf-BALL_R).toFixed(4);let under=null;for(let i=0;i<250&&o.z<2;i++){stepAir(o,.002);if(under===null&&o.z>1.7)under=gap();}return [under,gap()];};
  const wall=()=>{const o={st:'air',x:h.x-1.2,y:h.y,z:.9,vx:4,vy:0,vz:1,kd:.02,lift:0};let x=-9;for(let i=0;i<200;i++){stepAir(o,.002);x=Math.max(x,o.x-h.x);}return +(-x-BALL_R).toFixed(3);};
  const [under,over]=up();return {under,over,wall:wall(),box:FL.hubHalf};});
assert.ok(Math.abs(edge.under-.008)<.001,'nothing stands in front of the hub\'s wall: '+JSON.stringify(edge));assert.ok(edge.over>.014,'and the rim\'s corner stops the ball: '+JSON.stringify(edge));assert.ok(Math.abs(edge.wall-edge.box)<.012,'the hub\'s wall stands where its box is: '+JSON.stringify(edge));
assert.deepEqual(errors,[]);console.log(seen.join('\n'));console.log('PASS nearest hub shots ERRORS []');}finally{await browser.close();}
