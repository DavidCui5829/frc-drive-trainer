// 9128 (published community robot: flopper with nets from the flopper to the plates) with a full hopper at the trench.
// Its fuel is enclosed, so the bar cannot shove any off: the robot slides partly under while the foam and the pile give,
// then the packed pile jams against the bar and the robot stops (no fuel lost). It backs out freely. A part-full hopper
// still fits under (the pile drops below the bar).   node tests/trenchjam9128.mjs [dist]   (fetches 9128 from the live site)
import {chromium} from 'playwright';import {serve,openCommunity} from './support/community.mjs';
const srv=await serve(process.argv[2]||'dist'),browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});let R,errors=[];
try{const o=await openCommunity(browser,srv.url,'cbef0544f');errors=o.errors;
 R=await o.page.evaluate(()=>{const P=player;let state=5829;Math.random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%40===0&&f()===false)break;}};const barX=4.535,bar1=4.70;
  const trial=fill=>{spawnBalls();rebuildBallMesh();hopClear();resetMech();Object.assign(P,{x:2.6,y:0.66,th:Math.PI,vx:0,vy:0,w:0});
    window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);
    for(let k=0;k<400&&RS.held<(fill==='full'?RP.cap:30);k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,(Math.random()-0.5)*0.5))balls.pop();run(0.03);}
    window.__ap=()=>({lx:0,ly:0,rx:0});run(0.8);rebuildBallMesh();Object.assign(P,{x:2.6,y:0.66,th:Math.PI,vx:0,vy:0,w:0});
    const loaded=RS.held,top=Math.max(0,...RS.hb.map(o=>o.hz+BALL_R));RS.squeezed=0;let maxX=0,front=0;
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:-1,rx:0};};
    run(3,()=>{maxX=Math.max(maxX,P.x);return P.x<=bar1+.85;});
    const c=Math.cos(P.th),s=Math.sin(P.th);for(const q of RS.hb){const wx=P.x+q.hx*c-q.hy*s;front=Math.max(front,wx);}   // furthest fuel along +x
    const stopX=P.x,kept=RS.held,squeezed=RS.squeezed,turn=Math.abs(wrapPi(P.th-Math.PI))*180/Math.PI;
    window.__ap=()=>({lx:0,ly:1,rx:0});run(2);const backX=P.x;window.__ap=()=>({lx:0,ly:0,rx:0});run(0.3);window.__ap=null;
    return {loaded,topCm:+(top*100).toFixed(1),maxX:+maxX.toFixed(3),stopX:+stopX.toFixed(3),frontFuelPastBarEdgeCm:+((front+BALL_R-barX)*100).toFixed(1),kept,squeezed,turnDeg:+turn.toFixed(1),backX:+backX.toFixed(3),heldAfter:RS.held};};
  return {hx:P.hx,full:trial('full'),part:trial('part')};});
 console.log(JSON.stringify(R));
}finally{await browser.close();srv.close();}
const f=R.full,p=R.part,front=f.stopX+R.hx;   // the robot's leading bumper edge
const ok=f.squeezed===0&&f.kept===f.loaded&&f.maxX<R.hx?0:1;
const jam=f.squeezed===0&&f.kept===f.loaded&&f.stopX<4.70&&front>4.535&&f.backX<f.stopX-1&&f.turnDeg<5&&p.stopX>5.5&&p.squeezed===0&&p.kept===p.loaded&&!errors.length;
console.log('ERRORS',JSON.stringify(errors));console.log(jam?'PASS 9128 full hopper jams slightly under the trench and backs out; part-full fits':'FAIL');process.exit(jam?0:1);
