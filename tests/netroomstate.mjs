// Real room simulation: two robots, carried fuel, floor fuel, contact, steering, shooting and hub randomness.
// No Math.random replacement: cosmetic draws must not change a replay's outcome.
import assert from 'node:assert/strict';import path from 'node:path';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';
const site=await serveSite(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 const replicas=[];for(let replica=0;replica<2;replica++){
 const page=await browser.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
  if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith(site.origin)||/^(data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',arena:false}));});
 await page.goto(site.origin);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 const result=await page.evaluate(async()=>{
  netBegin('host');closeMenu();paused=true;CDOWN.t=0;simSeed=0x9e3779b9;   // a room's pages share the host's seed through the boot state
  const B=netAddCtx({robot:'5829',name:'Second driver',alliance:'blue',station:1,auto:'off'},7);if(!B)throw Error('Second robot did not load');
  // External network queues remain outside a physics restore. Script controls directly at the real 20 ms polling points.
  B.remote=false;const contexts=SPLIT.c,anchors=contexts.map(c=>[c.player,c.RS,c.battery,c.stick]);
  // They stop about 1.86 m from the hub (5829 holds its fire under 1.8 m, see closeshot.mjs), turned a little towards it: these controls do not aim.
  balls=[];for(const [i,c]of contexts.entries())netInCtx(c,()=>{spawnPlayer();resetMech();const y=3.5+i*1.05;Object.assign(player,{x:2.35,y,th:Math.PI+(i?-.28:.28),vx:0,vy:0,w:0});RS.deploy=RS.slide=RS.slapT=1;preloadFuel(8);});
  for(let i=0;i<8;i++)balls.push({st:'floor',x:3.25+(i%4)*.17,y:3.4+Math.floor(i/4)*.18,z:BALL_R,vx:0,vy:0,vz:0,m:BALL_M,w:0,q:new THREE.Quaternion()});rebuildBallMesh();
  const originalPoll=pollInput;let origin=simTime;
  pollInput=()=>{const t=simTime-origin,i=CUR.netId===7?1:0;Object.assign(stick,t<.7?{lx:i?.8:-.8,ly:-.6,rx:i?-.4:.4,a:false,b:false}:t<1.2?{lx:0,ly:0,rx:0,a:false,b:false}:{lx:0,ly:0,rx:0,a:true,b:false});RS.want=t<1;RS.shoot=t>1;RS.eject=false;RS.retract=false;};
  const values=()=>({robots:contexts.map(c=>({p:[c.player.x,c.player.y,c.player.th,c.player.vx,c.player.vy,c.player.w,c.player.tz,c.battery.V,c.battery.Isum,c.RS.held,c.RS.rpm,c.RS.deploy],mods:c.player.mods.map(m=>[m.az,m.spin,m.wheelV,m.tgt,m.cmdSpeed])})),
    fuel:balls.map(o=>[o.st,o.x,o.y,o.z,o.vx,o.vy,o.vz,o.hx,o.hy,o.hz,o.hvx,o.hvy,o.hvz,o.ft,o.hubT,o.own?contexts.findIndex(c=>c.RS===o.own):-1]),score:[GAME.score.blue,GAME.score.red,GAME.shotsFired],seed:simSeed,tick});
  const ownership=()=>contexts.every(c=>[...c.RS.hb,...c.RS.feedQ,...c.RS.intakeQ].every(o=>balls.includes(o)&&o.own===c.RS))&&balls.every(o=>!o.own||contexts.some(c=>c.RS===o.own));
  try{
   const before=simSave();
   // Restore must remove future-only properties and restore missing properties without replacing live roots.
   const expectedX=contexts[0].player.x;contexts[0].player.futureOnly={x:1};delete contexts[0].player.x;simLoad(before);
   const rootShapeRestored=!Object.hasOwn(contexts[0].player,'futureOnly')&&Object.is(contexts[0].player.x,expectedX);
   const cold=[];for(let i=0;i<16000;i++){step();if(i%800===799)cold.push(values());}simLoad(before);
   const liveAnchors=contexts.every((c,i)=>[c.player,c.RS,c.battery,c.stick].every((r,j)=>r===anchors[i][j]));const aliases=ownership();
   // Texture/audio/UI randomness is allowed between the two runs.
   for(let i=0;i<1000;i++)Math.random();const warm=[];for(let i=0;i<16000;i++){step();if(i%800===799)warm.push(values());}
   const exact=JSON.stringify(cold)===JSON.stringify(warm),held=contexts.map(c=>c.RS.held),shots=GAME.shotsFired;
   // Rewind from the middle, not just the beginning. Restore is reusable and immutable.
   simLoad(before);for(let i=0;i<3200;i++)step();const middle=simSave();for(let i=0;i<12800;i++)step();const finish=JSON.stringify(values());
   simLoad(middle);for(let i=0;i<12800;i++)step();const middleExact=finish===JSON.stringify(values());
   const finalAliases=ownership();const latest=simSave();let layoutRejected=false;B.S.robot='mk5n';try{simLoad(latest);}catch{layoutRejected=true;}finally{B.S.robot='5829';}
   const traceHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(cold))))).map(n=>n.toString(16).padStart(2,'0')).join('');
   return {traceHash,exact,middleExact,rootShapeRestored,liveAnchors,aliases,finalAliases,layoutRejected,held,shots,fuel:balls.length,robots:contexts.length,moved:Math.hypot(contexts[0].player.x-2.35,contexts[0].player.y-3.5),firstDiff:exact?-1:cold.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(warm[i]))};
  }finally{pollInput=originalPoll;ONL.role=null;}
 });
 console.log(JSON.stringify(result));assert.ok(result.exact,'cold/warm room runs must be identical');assert.ok(result.middleExact,'a mid-match rewind must reproduce the finish');
 for(const k of ['rootShapeRestored','liveAnchors','aliases','finalAliases','layoutRejected'])assert.ok(result[k],k);assert.equal(result.robots,2);assert.ok(result.fuel>=24);assert.ok(result.moved>.1);assert.ok(result.shots>0,'actually exercise shot spread and feed timing');assert.deepEqual(errors,[]);
 replicas.push(result);await page.close();}
 assert.equal(replicas[0].traceHash,replicas[1].traceHash,'two isolated browser pages must produce the same complete trace');
 console.log('PASS two isolated pages, exact room restore, mid-match replay, separate randomness and live fuel ownership ERRORS []');
}finally{await browser.close();await site.close();}
