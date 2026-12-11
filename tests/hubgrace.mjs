// Hub scoring window (2026 manual 6.5: "Assessment of FUEL scored in the HUB continues for 3 seconds after the HUB
// deactivates to account for FUEL processing time"; also 3 s after 0:00 following AUTO and TELEOP): fuel counted by the
// hub's sensors within 3 s of a deactivation scores, later fuel does not, and nothing scores once the match is over.
// node tests/hubgrace.mjs [dist]
import assert from 'node:assert/strict';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
try{const page=await browser.newPage({viewport:{width:800,height:500}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f)});return r.continue();});
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'drive'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const R=await page.evaluate(()=>{startFromMenu('match');closeMenu();player.x=1;player.y=1;
    const run=s=>{for(let i=0;i<Math.round(s*4000);i++)step();};
    // drop one fuel straight into a hub's opening
    const drop=al=>{const h=RB_LAYOUT.hubs.find(q=>q.alliance===al),b={x:h.x,y:h.y,z:2.3,vx:0,vy:0,vz:-0.5,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'air',shot:false};balls.push(b);rebuildBallMesh();return b;};
    // jump to the end of the transition period: RB_SHIFT.first's hub goes inactive at 2:10 (t 130)
    match.phase='teleop';match.t=131;match.ph=1;RB_SHIFT.first='blue';RB_HUBWAS.blue=RB_HUBWAS.red=true;run(0.05);
    const out={};const t0=()=>simTime;let deact=null;
    const marks=[];const score=()=>GAME.score.blue;
    // one fuel every 0.5 s from 1.5 s before to 4 s after the deactivation; record when each counted and whether it scored
    const fuel=[];for(let k=0;k<14;k++){const at=-1.5+k*0.5;fuel.push({at,b:null,counted:null,scored:null});}
    const start=simTime;let s0=score(),f0=GAME.fuel.blue;
    for(let i=0;i<4000*9;i++){const rel=match.t>130?-(match.t-130):(simTime-(deact??simTime));if(deact==null&&match.t<=130)deact=simTime;
      for(const f of fuel)if(!f.b&&((deact==null&&-(match.t-130)>=f.at)||(deact!=null&&simTime-deact>=f.at))){f.b=drop('blue');f.dropT=simTime;}
      const sb=score(),fb=GAME.fuel.blue;step();
      if(GAME.fuel.blue>fb){const f=fuel.find(f=>f.b&&f.counted==null&&f.b.st!=='hub');if(f){f.counted=+(simTime-deact).toFixed(2);f.scored=score()>sb;f.transit=+(simTime-f.dropT).toFixed(2);}}}
    out.shift=fuel.map(f=>({in:+f.at.toFixed(1),counted:f.counted,transit:f.transit,scored:f.scored}));
    // end of the match: 3 s of assessment after 0:00, then nothing
    match.phase='teleop';match.t=1.0;match.over=false;run(0.02);const e=[];
    for(const at of [-0.5,1.0,2.5,4.0,6.0]){e.push({at,b:null});}
    let zero=null;const e0=GAME.score.blue,ef=GAME.fuel.blue;
    for(let i=0;i<4000*10;i++){if(zero==null&&match.phase!=='teleop')zero=simTime;const rel=zero==null?-match.t:simTime-zero;for(const x of e)if(!x.b&&rel>=x.at)x.b=drop('blue');
      const sb=GAME.score.blue,fb=GAME.fuel.blue;step();if(GAME.fuel.blue>fb){const x=e.find(x=>x.b&&x.counted==null&&x.b.st!=='hub');if(x){x.counted=+(simTime-zero).toFixed(2);x.scored=GAME.score.blue>sb;}}}
    out.end=e.map(x=>({in:x.at,counted:x.counted,scored:x.scored}));out.over=match.over;return out;});
  console.log(JSON.stringify(R));
  for(const f of R.shift){assert.ok(f.counted!=null,`fuel dropped ${f.in}s was never counted`);assert.equal(f.scored,f.counted<3,`fuel dropped at ${f.in}s, counted ${f.counted}s after the deactivation: scored ${f.scored}`);}
  assert.ok(R.shift.some(f=>f.in>0&&f.scored),'fuel entering just after the deactivation and processed within 3 s still scores');
  for(const x of R.end)if(x.counted!=null)assert.equal(x.scored,x.counted<3,`after 0:00: fuel counted ${x.counted}s after scored ${x.scored}`);
  assert.ok(R.end.some(x=>x.counted!=null&&x.counted>=3&&!x.scored),'fuel counted after the post-match assessment does not score');
  assert.deepEqual(errors,[]);console.log('PASS hub assessment: 3 s after each deactivation and after 0:00, nothing after ERRORS []');
}finally{await browser.close();}
