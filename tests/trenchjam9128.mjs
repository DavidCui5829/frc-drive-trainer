// 9128 (published community robot: flopper with nets from the flopper to the plates) at the trench. Its fuel is
// enclosed, so the bar can't shove any off: the pile is squeezed, pushes back on the bar and slows the robot (a soft stop,
// owner 2026-11-05), and driven on it squeezes through keeping all its fuel. Full hopper: clearly slowed, never a wall-like
// jolt. A pile slightly above the bar: a light drag. Part-full: unaffected.
//   node tests/trenchjam9128.mjs [dist]   (fetches 9128 from the live site)
import {chromium} from 'playwright';import {serve,openCommunity} from './support/community.mjs';
const srv=await serve(process.argv[2]||'dist'),browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});let R,errors=[];
try{const o=await openCommunity(browser,srv.url,'cbef0544f');errors=o.errors;
 R=await o.page.evaluate(()=>{const P=player;let state=5829;Math.random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%40===0&&f()===false)break;}};const barX=4.535,bar1=4.70;
  const trial=fill=>{spawnBalls();rebuildBallMesh();hopClear();resetMech();Object.assign(P,{x:2.6,y:0.66,th:Math.PI,vx:0,vy:0,w:0});
    window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);
    const topNow=()=>Math.max(0,...RS.hb.map(o=>o.hz+BALL_R));for(let k=0;k<400&&(fill==='full'?RS.held<RP.cap:fill==='slight'?true:RS.held<30);k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,(Math.random()-0.5)*0.5))balls.pop();run(0.03);if(fill==='slight'&&k%3===2){run(0.4);if(topNow()>=0.6)break;}}
    window.__ap=()=>({lx:0,ly:0,rx:0});run(0.8);rebuildBallMesh();Object.assign(P,{x:2.6,y:0.66,th:Math.PI,vx:0,vy:0,w:0});
    const loaded=RS.held,top=Math.max(0,...RS.hb.map(o=>o.hz+BALL_R));RS.squeezed=0;let minAfter=9,v0=null,minV=9,maxCrush=0,maxF=0,maxN=0,maxX=0,front=0,firstX=null,firstV=null,peakDecel=0,pv=null,pt=null;
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:-1,rx:0};};
    run(3,()=>{maxX=Math.max(maxX,P.x);if(P.x>barX-0.9&&P.x<bar1+0.6){if(v0==null)v0=P.vx;minV=Math.min(minV,P.vx);}if(firstX==null&&P.barJam&&[...P.barJam.values()].some(e=>e.crush>0)){firstX=P.x;firstV=P.vx;}if(P.barJam){let f=0,n=0;for(const e of P.barJam.values()){if(e.crush>0){f+=JAM_K*e.crush;n++;maxCrush=Math.max(maxCrush,e.crush);}}maxF=Math.max(maxF,f);maxN=Math.max(maxN,n);}if(firstX!=null)minAfter=Math.min(minAfter,P.vx);if(pv!=null){const a=(pv-P.vx)/(simTime-pt);if(firstX!=null)peakDecel=Math.max(peakDecel,a);}pv=P.vx;pt=simTime;return P.x<=bar1+.85;});
    const c=Math.cos(P.th),s=Math.sin(P.th);for(const q of RS.hb){const wx=P.x+q.hx*c-q.hy*s;front=Math.max(front,wx);}   // furthest fuel along +x
    const stopX=P.x,kept=RS.held,squeezed=RS.squeezed,turn=Math.abs(wrapPi(P.th-Math.PI))*180/Math.PI;
    window.__ap=()=>({lx:0,ly:1,rx:0});run(2);const backX=P.x;window.__ap=()=>({lx:0,ly:0,rx:0});run(0.3);window.__ap=null;
    return {minAfter:+minAfter.toFixed(2),v0:+(v0||0).toFixed(2),minV:+minV.toFixed(2),firstX:firstX==null?null:+firstX.toFixed(3),firstV:firstV==null?null:+firstV.toFixed(2),stopDistCm:firstX==null?null:+((stopX-firstX)*100).toFixed(1),maxCrushCm:+(maxCrush*100).toFixed(1),maxSpringN:Math.round(maxF),maxJammed:maxN,peakDecel:+peakDecel.toFixed(1),hard:P.barJam?[...P.barJam.values()].filter(e=>e.r!=null).length:0,loaded,topCm:+(top*100).toFixed(1),maxX:+maxX.toFixed(3),stopX:+stopX.toFixed(3),frontFuelPastBarEdgeCm:+((front+BALL_R-barX)*100).toFixed(1),kept,squeezed,turnDeg:+turn.toFixed(1),backX:+backX.toFixed(3),heldAfter:RS.held};};
  /* the full pile is filled five times from different seeds: how a pile lands decides how hard it pushes back on the bar
     (peak deceleration 20-33 m/s2 from the seed alone, on the deployed build too), and every other part of the sim that draws
     a random number shifts which pile a single seed gives. The typical stop must stay soft and none may be wall-like.
     Each trial also seeds the simulation's own generator (simSeed, which the hopper fill draws from): it was left as page load
     set it, so the same build gave different piles from run to run. (Hashed: it is the same generator as the Math.random above.) */
  const seed=sd=>{state=sd;simSeed=Math.imul(sd,2654435761)>>>0;};
  const fulls=[5829,5830,5831,1234,777].map(sd=>{seed(sd);return trial('full');});const pk=fulls.map(f=>f.peakDecel).sort((a,b)=>a-b);
  const full=Object.assign({},fulls[0],{peakDecel:pk[2],peakDecelMax:pk[4],peakDecels:fulls.map(f=>f.peakDecel)});
  seed(4242);const slight=trial('slight');seed(4243);const part=trial('part');
  return {hx:P.hx,full,fulls,slight,part};});
 console.log(JSON.stringify(R));
}finally{await browser.close();srv.close();}
const f=R.full,sl=R.slight,p=R.part,through=c=>c.stopX>5.5&&c.squeezed===0&&c.kept===c.loaded&&c.turnDeg<5;
// slowed by the pile: the typical (median) fill to under 60% of its speed, every fill to under 70% (how a pile lands is seed-dependent, as above)
const slow=R.fulls.map(x=>x.minAfter/x.firstV).sort((a,b)=>a-b);
const jam=R.fulls.every(x=>through(x)&&x.firstX!=null&&x.minAfter<0.7*x.firstV&&x.topCm>70)&&slow[2]<0.6&&f.peakDecel<30&&f.peakDecelMax<40&&f.topCm>70&&through(sl)&&sl.topCm>57&&sl.peakDecel<30&&through(p)&&p.firstX===null&&!errors.length;
console.log('ERRORS',JSON.stringify(errors));console.log(jam?'PASS 9128 enclosed pile: soft stop under the trench, squeezes through keeping all fuel; part-full unaffected':'FAIL');process.exit(jam?0:1);
