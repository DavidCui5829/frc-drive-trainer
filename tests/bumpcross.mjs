// Bumps (2026-12-17). The manual (5.5): each BUMP is 16.54 cm tall, 1.128 m deep, two HDPE ramps at 15 degrees. The collision
// map used to stamp the bump's inner socket bulkheads over the ramps: a 4.6 cm step 20 cm up each ramp and a 9 degree upper
// slope. A robot creeping into the step stalled there. Checks:
//  1. the map's bump surface: two straight ramps of 13-17 degrees, no step over 1.5 cm between 2 cm cells, crest 16-17 cm;
//  2. crossings at 30% and full stick, four headings, both ways, two lanes: every one gets over;
//  3. at full speed the robot leaves the crest (airborne, wheel plane 12-30 cm up, lands within 2 m of the crest); at 30% it stays down.
//   node tests/bumpcross.mjs [dist]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||'dist');const fails=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const ROB of ['5829','9995']){
const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(r=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:r,field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue'}));},ROB);
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();window.__noDraw=1;piecesOn=false;balls.length=0;rebuildBallMesh();const P=player;
  // 1. the bump surface along three lines across the blue alliance's first bump
  const prof=[];for(const y of [1.8,2.4,3.0]){let worstStep=0,rise=[],fall=[],peak=0;
    for(let x=FL.bumpX[0]-0.05;x<=FL.bumpX[1]+0.05;x+=0.02){const a=bumpAt(x,y),b=bumpAt(x+0.02,y);worstStep=Math.max(worstStep,Math.abs(b-a));peak=Math.max(peak,a);}
    const xm=(FL.bumpX[0]+FL.bumpX[1])/2,s1=(bumpAt(xm-0.12,y)-bumpAt(xm-0.42,y))/0.30,s2=(bumpAt(xm+0.12,y)-bumpAt(xm+0.42,y))/0.30;
    prof.push({y,worstStepCm:+(worstStep*100).toFixed(2),peakCm:+(peak*100).toFixed(1),upDeg:+(Math.atan(s1)*57.3).toFixed(1),downDeg:+(Math.atan(s2)*57.3).toFixed(1)});}
  // stick directions in field coordinates, measured (they depend on the alliance and the driver's view)
  const probe=ax=>{P.x=8.27;P.y=4.03;P.th=0;P.vx=P.vy=P.w=0;window.__ap=()=>ax;for(let i=0;i<1200;i++)__sim.step();window.__ap=null;const v=Math.hypot(P.vx,P.vy)||1;return [P.vx/v,P.vy/v];};
  const U=probe({lx:0,ly:1,rx:0}),Rt=probe({lx:1,ly:0,rx:0}),det=Rt[0]*U[1]-Rt[1]*U[0],fs=(fx,fy,k)=>({lx:k*(fx*U[1]-fy*U[0])/det,ly:k*(Rt[0]*fy-Rt[1]*fx)/det,rx:0});
  const x0=FL.bumpX[0]-1.1,x1=FL.bumpX[1]+0.7,runs=[];
  const run=(k,y,th,dir)=>{placeBot(P,dir>0?x0:x1+0.4,y,th);window.__ap=()=>fs(dir,0,k);let t=0,air=0,airT=0,maxZ=0,landX=null,bad=false;
    for(;t<4000*12;t++){__sim.step();if(!isFinite(P.x+P.y+(P.tz||0)))bad=true;maxZ=Math.max(maxZ,P.tz||0);if(P.air){air++;}else if(air>airT){airT=air;landX=P.x;}
      if(t%400===0&&air>0&&!P.air){}if(dir>0?P.x>x1:P.x<x0+0.4)break;}
    window.__ap=null;for(let i=0;i<4000;i++)__sim.step();
    return {k,y,th:+th.toFixed(2),dir,crossed:(dir>0?P.x>x1:P.x<x0+0.4),s:+(t/4000).toFixed(2),airS:+(Math.max(air,airT)/4000).toFixed(3),maxZcm:+(maxZ*100).toFixed(1),landX:landX&&+landX.toFixed(2),bad};};
  for(const k of [0.3,1])for(const y of [2.4,3.0])for(const th of [0,Math.PI/4,Math.PI/2,0.4])for(const dir of [1,-1])runs.push(run(k,y,th,dir));
  return {prof,runs};});
const crest=(await page.evaluate(()=>(FL.bumpX[0]+FL.bumpX[1])/2));
for(const p of R.prof){if(p.worstStepCm>1.5)fails.push(ROB+' bump step '+p.worstStepCm+' cm at y '+p.y);if(p.peakCm<16||p.peakCm>17)fails.push(ROB+' crest '+p.peakCm+' cm');
  for(const d of [p.upDeg,p.downDeg])if(d<13||d>17)fails.push(ROB+' ramp '+d+' deg at y '+p.y);}
for(const r of R.runs){const tag=ROB+' '+JSON.stringify(r);if(!r.crossed)fails.push('did not cross: '+tag);if(r.bad)fails.push('NaN: '+tag);
  if(r.k===1&&r.th===0){if(!(r.airS>0.12&&r.maxZcm>=12&&r.maxZcm<=30))fails.push('full speed should fly over the crest: '+tag);
    if(r.landX!==null&&Math.abs(r.landX-crest)>2)fails.push('lands too far: '+tag);}
  if(r.k===0.3&&r.airS>0.12)fails.push('30% should stay on the ground: '+tag);}
console.log(ROB,JSON.stringify(R.prof));console.log(ROB,'runs',R.runs.length,'slowest',Math.max(...R.runs.map(r=>r.s)),'s',JSON.stringify(R.runs.slice().sort((a,b)=>b.s-a.s).slice(0,3)),'full-speed flights',JSON.stringify(R.runs.filter(r=>r.k===1&&r.th===0).map(r=>[r.airS,r.maxZcm,r.landX])));
if(errs.length)fails.push(ROB+' page errors '+errs.join(' | '));await page.close();}
await browser.close();
console.log(fails.length?'FAIL '+fails.join('\n'):'PASS bumps: 15 degree ramps from the CAD, every crossing gets over, flies off the crest at full speed only ERRORS []');process.exit(fails.length?1:0);
