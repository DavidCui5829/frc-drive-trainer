// Robots at the field's edges (2026-12-19). A robot driven along the trench wall, the hub or the depot was thrown 40-58 cm into the
// air (the owner saw 9128 fly): the floor map had wall tops baked into it, the depot's 2.9 cm rim rose 2.9 cm in one 10 ms floor
// read, and that rise became 2.9 m/s of upward speed. Checks, for 5829 and 9995, from legal starting places only:
//  1. random driving near every bump, trench, hub and depot edge (stick changes every 0.3 s, spins): never higher than a bump
//     crossing (35 cm), never launched faster than a 15 degree ramp at top speed allows (1.6 m/s), no flight over 0.45 s,
//     never inside a wall, never moved 3 cm in 10 ms more than its speed explains (the push-out jitter), no NaN;
//  2. 24 full-speed depot crossings from different spots, headings and slants: the rim lifts it, it does not fly. Single crossings differ
//     a lot (the drop off the 2.9 cm rim, wheel by wheel), so the middle one is judged (under 3.5 cm, 0.1 s in the air) and the worst
//     (under 6.5 cm, 0.2 s, launched under 1 m/s): 60 crossings gave 2.1 cm and 0.05 s, at worst 5.3 cm, 0.16 s and 0.84 m/s, the same
//     before and after the work of 2026-12-22 (three or four crossings were held to 4 cm and 0.12 s, which one in ten exceeds);
//  2b. full speed slanted into the trench's side (both sides) and the hub's faces, along them: no lift (under 20 cm, the bump at
//     most), no launch, no flight, no jitter, never inside;
//  3. continuous collision: a robot pressed against the hub and shoved 4 cm into it is back where it last touched by its next
//     wall check (they run every 4th step, 1 kHz).
//   node tests/edgefuzz.mjs [dist] [episodes per robot]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||'dist'),N=+(process.argv[3]||48);const fails=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const ROB of ['5829','9995']){
const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(r=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:r,field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue'}));},ROB);
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(N=>{startFromMenu('free');closeMenu();window.__noDraw=1;piecesOn=false;balls.length=0;rebuildBallMesh();const P=player;
  let seed=20261219;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
  const map=()=>{if(!FMAP.sdfP||FMAP.sdfP.lim!==Math.round(bodyHeight()*1000))FMAP.sdfP=buildSDF(bodyHeight());return FMAP.sdfP;};
  /* a legal place: the bumper outline clear of every wall by 3 cm and no wall under the footprint */
  const free=()=>{const M=map(),c=Math.cos(P.th),s=Math.sin(P.th);for(const [u,v] of edgePoints(P))if(sdfAt(M,P.x+u*c-v*s,P.y+u*s+v*c)<0.03)return false;
    for(let u=-P.hx;u<=P.hx;u+=0.05)for(let v=-P.hy;v<=P.hy;v+=0.05)if(sdfAt(M,P.x+u*c-v*s,P.y+u*s+v*c)<0)return false;return true;};
  // stick directions in field coordinates, measured (as tests/bumpcross.mjs)
  const probe=ax=>{placeBot(P,8.27,4.03,0);window.__ap=()=>ax;for(let i=0;i<1200;i++)__sim.step();window.__ap=null;const v=Math.hypot(P.vx,P.vy)||1;return [P.vx/v,P.vy/v];};
  const U=probe({lx:0,ly:1,rx:0}),Rt=probe({lx:1,ly:0,rx:0}),det=Rt[0]*U[1]-Rt[1]*U[0],fs=(fx,fy,k,rx=0)=>({lx:k*(fx*U[1]-fy*U[0])/det,ly:k*(Rt[0]*fy-Rt[1]*fx)/det,rx});
  const D=RB_LAYOUT.depot,feats=[];
  for(const by of FL.bumpY)for(const x of FL.bumpX)for(const y of by)feats.push([x,y]);
  for(const x of FL.trenchX)feats.push([x,FL.lane],[x,W-FL.lane]);
  for(const h of HUBS.filter(h=>h.x<L/2))for(const [dx,dy] of [[-0.6,-0.6],[0.6,-0.6],[-0.6,0.6],[0.6,0.6],[0,-0.6],[0,0.6],[-0.6,0]])feats.push([h.x+dx,h.y+dy]);
  feats.push([D.x1,D.y0],[D.x1,D.y1],[(D.x0+D.x1)/2,D.y0],[(D.x0+D.x1)/2,D.y1],[D.x1,(D.y0+D.y1)/2]);
  const run=(steps,ctl)=>{let mz=0,mtvz=0,air=0,flight=0,inWall=0,jump=0,bad=false,mvz=0,px=P.x,py=P.y,vmax=0;
    for(let t=0;t<steps;t++){window.__ap=()=>ctl(t);__sim.step();const z=P.tz||0;if(!isFinite(z+P.x+P.y+P.th)){bad=true;break;}
      mz=Math.max(mz,z);mtvz=Math.max(mtvz,Math.abs(P.tvz||0));if(P.air){air++;flight=Math.max(flight,air);}else air=0;vmax=Math.max(vmax,Math.hypot(P.vx,P.vy));
      if(t%40===39){if(sdfAt(map(),P.x,P.y)<0)inWall++;const d=Math.hypot(P.x-px,P.y-py);jump=Math.max(jump,d-vmax*0.01);px=P.x;py=P.y;vmax=0;}
      if(t%67===0){syncBotMesh(P,playerMesh);mvz=Math.max(mvz,P.vz||0);}}
    window.__ap=null;return {mz:+(mz*100).toFixed(1),mvz:+(mvz*100).toFixed(1),tvz:+mtvz.toFixed(2),flightS:+(flight/4000).toFixed(3),inWall,jumpCm:+(Math.max(0,jump)*100).toFixed(1),bad};};
  const eps=[];let skipped=0;
  for(let e=0;e<N;e++){let tries=0,ok=false;
    do{const f=feats[Math.floor(rnd()*feats.length)];placeBot(P,f[0]+(rnd()*2-1)*1.1,f[1]+(rnd()*2-1)*1.1,rnd()*6.283);ok=P.x>0.3&&P.x<L/2-0.3&&P.y>0.3&&P.y<W-0.3&&free();}while(!ok&&++tries<300);
    if(!ok){skipped++;continue;}const x=+P.x.toFixed(2),y=+P.y.toFixed(2);let c={lx:0,ly:0,rx:0};
    eps.push({e,x,y,...run(4000*3,t=>{if(t%1200===0){const a=rnd()*6.283,k=rnd()<0.5?1:0.3+rnd()*0.7;c=fs(Math.cos(a),Math.sin(a),k,rnd()<0.35?rnd()*2-1:0);}return c;})});}
  // 2. the depot at full speed: across its two rims (y), across its open side (x), slanted
  const depot=[];for(let n=0;n<90&&depot.length<24;n++){const q=()=>rnd()-0.5,way=n%7,up=n%2?1:-1,[x0,y0,fx,fy]=way===5?[D.x1+0.85+q()*0.2,(D.y0+D.y1)/2+q()*0.6,-1,0.0001]:way===6?[1.4+q()*0.2,up>0?D.y0-0.7:D.y1+0.7,-0.6,0.8*up]:[0.57+q()*0.24,up>0?D.y0-1+q()*0.5:D.y1+1+q()*0.5,q()*0.2,up];
    placeBot(P,x0,y0,(n%4)*Math.PI/2+q()*0.12);if(!free())continue;const r=run(4000*1.4,()=>fs(fx,fy,1));depot.push({x0:+x0.toFixed(2),y0:+y0.toFixed(2),fx:+fx.toFixed(2),fy,...r});}
  /* 2b. full speed along and into the walls where robots flew: the trench's side (from the lane and from the bump), the hub's faces.
     Each run starts at the nearest legal place to its spot and drives slanted into the wall, along it, for 1.5 s */
  const slides=[],HB=HUBS.find(h=>h.x<L/2);
  const nearFree=(x,y,th)=>{for(let r=0;r<=1.2;r+=0.02)for(let k=0;k<8;k++){placeBot(P,x+r*Math.cos(k*Math.PI/4),y+r*Math.sin(k*Math.PI/4),th);if(free())return true;}return false;};
  for(const [x,y,fx,fy] of [[3.6,0.6,0.75,0.66],[5.6,0.6,-0.75,0.66],[3.6,2.0,0.75,-0.66],[5.6,2.0,-0.75,-0.66],[HB.x-1.2,HB.y-0.4,0.66,0.75],[HB.x-1.2,HB.y+0.4,0.66,-0.75],[HB.x,HB.y-1.3,0.75,0.66],[HB.x,HB.y+1.3,-0.75,-0.66]])
    for(const th of [0,0.8]){if(!nearFree(x,y,th))continue;const x0=+P.x.toFixed(2),y0=+P.y.toFixed(2);slides.push({x0,y0,th,...run(4000*1.5,()=>fs(fx,fy,1))});}
  // 3. pressed against the hub, then shoved 4 cm into it in one step
  const H=HUBS.find(h=>h.x<L/2);let x=H.x-2;placeBot(P,x,H.y,0);while(free()&&x<H.x)placeBot(P,x+=0.005,H.y,0);placeBot(P,x-0.005,H.y,0);
  run(2000,()=>fs(1,0,0.6));const before=[P.x,P.y];window.__ap=()=>fs(1,0,0.6);P.x+=0.04;for(let i=0;i<4;i++)__sim.step();window.__ap=null;
  const shove={back:+(Math.hypot(P.x-before[0],P.y-before[1])*100).toFixed(2),after:run(400,()=>fs(1,0,0.6))};
  return {eps,skipped,depot,slides,shove};},N);
console.log(ROB,'episodes',R.eps.length,'skipped',R.skipped,'max tz cm',Math.max(...R.eps.map(r=>r.mz)),'max drawn cm',Math.max(...R.eps.map(r=>r.mvz)),'max launch m/s',Math.max(...R.eps.map(r=>r.tvz)),
  'longest flight s',Math.max(...R.eps.map(r=>r.flightS)),'worst jump cm',Math.max(...R.eps.map(r=>r.jumpCm)));
console.log(ROB,'wall slides',R.slides.length,'max tz cm',Math.max(...R.slides.map(r=>r.mz)),'max launch m/s',Math.max(...R.slides.map(r=>r.tvz)),'longest flight s',Math.max(...R.slides.map(r=>r.flightS)),'worst jump cm',Math.max(...R.slides.map(r=>r.jumpCm)));
const mid=k=>R.depot.map(r=>r[k]).sort((a,b)=>a-b)[R.depot.length>>1],top=k=>Math.max(...R.depot.map(r=>r[k]));
console.log(ROB,'depot crossings',R.depot.length,'middle / worst: height cm',mid('mz'),top('mz'),'in the air s',mid('flightS'),top('flightS'),'launched m/s',mid('tvz'),top('tvz'),'shove',JSON.stringify(R.shove));
if(R.eps.length<N*0.75)fails.push(ROB+' too few legal starts: '+R.eps.length);
for(const r of R.eps){const tag=ROB+' '+JSON.stringify(r);if(r.bad)fails.push('NaN: '+tag);if(r.mz>35||r.mvz>37)fails.push('thrown up: '+tag);if(r.tvz>1.6)fails.push('launched too fast: '+tag);
  if(r.flightS>0.45)fails.push('flew too long: '+tag);if(r.inWall)fails.push('inside a wall: '+tag);if(r.jumpCm>3)fails.push('jumped sideways: '+tag);}
for(const r of R.slides){const tag=ROB+' wall slide '+JSON.stringify(r);if(r.bad)fails.push('NaN: '+tag);if(r.mz>20||r.mvz>22)fails.push('thrown up at a wall: '+tag);if(r.tvz>1)fails.push('launched at a wall: '+tag);if(r.flightS>0.05)fails.push('flew at a wall: '+tag);if(r.inWall)fails.push('inside a wall: '+tag);if(r.jumpCm>3)fails.push('jittered at a wall: '+tag);}
if(R.slides.length<12)fails.push(ROB+' wall slides '+R.slides.length);
if(R.depot.length<20)fails.push(ROB+' depot runs '+R.depot.length);if(mid('mz')>3.5||mid('flightS')>0.1)fails.push(ROB+' the depot rim throws it as a rule: '+mid('mz')+' cm, '+mid('flightS')+' s in the air');
for(const r of R.depot){const tag=ROB+' depot '+JSON.stringify(r);if(r.mz>6.5||r.flightS>0.2||r.tvz>1)fails.push('flew over the depot rim: '+tag);if(r.bad||r.inWall)fails.push('depot run broke: '+tag);}
if(R.shove.back>1)fails.push(ROB+' a shove into the hub stayed in it: '+JSON.stringify(R.shove));if(R.shove.after.inWall||R.shove.after.jumpCm>3)fails.push(ROB+' after the shove: '+JSON.stringify(R.shove));
if(errs.length)fails.push(ROB+' page errors: '+errs.slice(0,3).join(' | '));
await page.close();}
await browser.close();
console.log('ERRORS',JSON.stringify(fails.slice(0,12)));
if(fails.length){console.log('FAIL edge fuzz: '+fails.length+' problems');process.exit(1);}
console.log('PASS edge fuzz: no launches, flights, wall entries or jitter at the bumps, trenches, hub and depot; the depot rim does not throw a robot; a shove into a wall is undone');
