// Driving full speed through a big pile with the intake held (net up, hopper filling to full): no fuel leaves the
// intake channel flying (over the net, or popping up in front of the intake). Seen before the channel had a roof and an
// end stop: fuel released from the channel at the rollers' speed went up 6.5 m/s over a full 5829's net and 3 m/s in
// front of 9995's intake.                                                        node tests/intakebounce.mjs <dist>
import { chromium } from 'playwright';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=(await import('node:path')).resolve(process.argv[2]||'dist');const R={},errs=[];for(const robot of (process.argv[3]||'5829,9995').split(',')){
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:600,height:400}});
p.on('pageerror',e=>errs.push(robot+': '+e.message));
const LIBS=['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'];
await p.route('**/*',r=>{const u=r.request().url();for(const f of LIBS)if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});if(/^(file|data|blob):/.test(u))return r.continue();return r.abort();});
await p.addInitScript(r=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low'})),robot);
await p.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready,null,{timeout:200000});await p.keyboard.press('Enter');
R[robot]=(await p.evaluate(()=>{window.__noDraw=1;closeMenu();paused=true;const P=player;
  // Off-field floor fuel is valid human-player corral input. Parking unused balls at (-9,-9) made the
  // HP throw them across this test's robot at ~8 m high, falsely counting an intake-channel launch.
  // Start with only the intended pile and clear the chute's references to the previous scene.
  rbHpReset();hopClear();balls=[];simSeed=58299995;
  for(let i=0;i<330;i++)balls.push({x:6.6+Math.floor(i/15)*.155,y:4+(i%15)*.155-1.08,z:BALL_R,st:'floor',vx:0,vy:0,vz:0,m:BALL_M,w:0,q:new THREE.Quaternion()});
  rebuildBallMesh();
  P.x=5.9;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:-1,rx:0};};
  const top=netTop()||(RP.hop.top+0.05),ev={aboveNet:0,flyUp:0,maxVz:0,maxZ:0,samples:[]};const c=()=>[Math.cos(P.th),Math.sin(P.th)];
  for(let i=0;i<4000*5;i++){__sim.step();if(i%20)continue;const [cs,sn]=c();
    for(const o of balls){const dx=o.x-P.x,dy=o.y-P.y,lx=dx*cs+dy*sn,ly=-dx*sn+dy*cs;if(o.st==='held'||o.st==='intake'){const z=o.hz;if(z>top+0.02){ev.aboveNet++;if(ev.samples.length<6)ev.samples.push([o.st,+o.hx.toFixed(2),+o.hy.toFixed(2),+z.toFixed(2),+(o.hvz||0).toFixed(1)]);}ev.maxZ=Math.max(ev.maxZ,z);}
      else if(Math.abs(ly)<P.hy+0.2&&lx>-P.hx&&lx<P.hx+0.6&&o.z>0.25&&o.vz>1.2){ev.flyUp++;ev.maxVz=Math.max(ev.maxVz,o.vz);if(ev.samples.length<12)ev.samples.push(['air',+lx.toFixed(2),+ly.toFixed(2),+o.z.toFixed(2),+o.vz.toFixed(1)]);}}}
  return {held:RS.held,cap:RP.cap,top:+top.toFixed(2),...ev,maxZ:+ev.maxZ.toFixed(2),maxVz:+ev.maxVz.toFixed(1),speed:+Math.hypot(P.vx,P.vy).toFixed(1)};}));
await b.close();}
console.log(JSON.stringify(R));const bad=Object.entries(R).filter(([k,x])=>x.flyUp>0||x.aboveNet>0||x.held<x.cap-10).map(([k,x])=>k+': '+x.flyUp+' flying up, '+x.aboveNet+' above the net, '+x.held+'/'+x.cap+' held');
console.log('ERRORS',JSON.stringify(errs));if(errs.length)bad.push('uncaught browser errors');
console.log(bad.length?'FAIL '+bad.join('; '):'PASS');process.exit(bad.length?1:0);
