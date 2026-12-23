// Randomized stress of the whole simulation (the real game, REBUILT, robot 5829), checking physical invariants every
// 20 ms. Three scenarios: (1) a storm: 150 of the field's balls thrown in random directions up to 20 m/s, some hard at
// the HUB, the TOWER and the TRENCH, three pairs and a stack of four put exactly on top of each other, while the robot
// drives with random full sticks, intake and shooter toggling; (2) the robot at full speed into every wall, both
// HUBs and the TRENCH, at many headings and spins; (3) everything left alone to settle.
// Invariants: every number finite; no ball lost or made (the game keeps all of them in one list); no ball below the
// carpet, inside a wall more than the 3 cm a robot may press it (FUEL_WALL_GIVE) or 3 cm into a field structure, on the
// floor more than 4 cm inside the robot's bumpers (the CORRAL behind the OUTPOST counts as on the field); the robot on
// the field, out of the HUBs, under its free speed; and after the storm, the field comes to rest.
//   node tests/physicsfuzz.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });const errs=[];
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FMAP.top&&LD.done,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{window.__noDraw=1;piecesOn=true;spawnBalls();rebuildBallMesh();const P=player;
  let seed=20261216;const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x6d2b79f5|0)>>>0)/4294967296,uni=(a,b)=>a+(b-a)*rnd();
  const N0=balls.length,FL_L=16.54,FL_W=8.07,known=new Set(['floor','air','hub','store','held']);
  const airBlocked=(x,y,z)=>{const T=fieldTop(x,y);return T>0&&z-BALL_R<T&&z+BALL_R>fieldLow(x,y)&&!inHubBox(x,y);};   // fuel whose middle stands in a column of the height map
  const bad=[],worst={wallCm:0,botCm:0,structCm:0,below:0,speed:0,spin:0};const kinds={};const fail=(k,info)=>{kinds[k]=(kinds[k]||0)+1;if(kinds[k]<=3)bad.push([k,+simTime.toFixed(3),info]);};
  const fin=(...v)=>v.every(Number.isFinite);
  const check=(where)=>{
    if(balls.length!==N0)fail('count',{where,n:balls.length,N0});
    const top=bodyHeight()+(P.tz||0);
    for(let i=0;i<balls.length;i++){const o=balls[i];
      if(!known.has(o.st))fail('state',{where,i,st:o.st});
      if(!fin(o.x,o.y,o.z,o.vx,o.vy,o.vz||0))fail('nan',{where,i,st:o.st,x:o.x,y:o.y,z:o.z});
      if(o.st!=='floor'&&o.st!=='air')continue;
      const below=BALL_R-o.z;worst.below=Math.max(worst.below,below);if(below>0.01)fail('below carpet',{where,i,z:o.z});
      if((o.x<-0.2||o.x>FL_L+0.2||o.y<-0.2||o.y>FL_W+0.2)&&!(GM.corral&&GM.corral(o)))fail('off field',{where,i,st:o.st,x:+o.x.toFixed(3),y:+o.y.toFixed(3)});
      if(o.st==='floor'&&!o.wg){const c={...o},cor=!!(GM.corral&&GM.corral(c));floorWalls(c,cor,FMAP.sdfB,0);const d=Math.hypot(c.x-o.x,c.y-o.y);worst.wallCm=Math.max(worst.wallCm,d*100);if(d>FUEL_WALL_GIVE+0.005)fail('in wall',{where,i,cm:+(d*100).toFixed(1),x:+o.x.toFixed(2),y:+o.y.toFixed(2)});}
      if(o.st==='air'&&!o.inHub&&airBlocked(o.x,o.y,o.z)){const T=fieldTop(o.x,o.y),d=Math.min(T-(o.z-BALL_R),o.z+BALL_R-fieldLow(o.x,o.y));worst.structCm=Math.max(worst.structCm,d*100);if(d>0.03)fail('in structure',{where,i,cm:+(d*100).toFixed(1),x:+o.x.toFixed(2),y:+o.y.toFixed(2),z:+o.z.toFixed(2)});}
      if(o.st==='floor'){const r=circleVsBot(P,o.x,o.y,BALL_R);if(r&&!(P.app&&(()=>{const c=Math.cos(P.th),s=Math.sin(P.th),lx=(o.x-P.x)*c+(o.y-P.y)*s;return lx>P.hx-0.02;})())){worst.botCm=Math.max(worst.botCm,r.pen*100);if(r.pen>0.04)fail('in robot',{where,i,st:o.st,cm:+(r.pen*100).toFixed(1)});}}}
    if(!fin(P.x,P.y,P.th,P.vx,P.vy,P.w))fail('robot nan',{where});
    if(P.x<0||P.x>FL_L||P.y<0||P.y>FL_W)fail('robot off field',{where,x:P.x,y:P.y});
    for(const h of FL.hubs)if(Math.abs(P.x-h.x)<FL.hubHalf-0.05&&Math.abs(P.y-h.y)<FL.hubHalf-0.05)fail('robot in hub',{where,x:P.x,y:P.y});
    worst.speed=Math.max(worst.speed,Math.hypot(P.vx,P.vy));worst.spin=Math.max(worst.spin,Math.abs(P.w));
    if(Math.hypot(P.vx,P.vy)>7||Math.abs(P.w)>20)fail('robot too fast',{where,v:Math.hypot(P.vx,P.vy),w:P.w});};
  const run=(sec,where,ap)=>{window.__ap=ap;for(let i=0;i<4000*sec;i++){__sim.step();if(i%80===79)check(where);}window.__ap=null;};
  const out={N0};
  // 1. the storm
  {const floor=balls.filter(o=>o.st==='floor');for(let k=0;k<150;k++){const o=floor[k];Object.assign(o,{st:'air',x:uni(0.5,FL_L-0.5),y:uni(0.5,FL_W-0.5),z:uni(0.15,3),vx:uni(-20,20),vy:uni(-12,12),vz:uni(-10,15),sl:0,shot:false,rvx:0,rvy:0});}
    const targets=[...FL.hubs.map(h=>[h.x,h.y,1.9]),[FL.trenchX?.[0]??4.6,0.66,0.6],[FL.tower?.x??1.1,FL.tower?.y??3.7,0.5]];
    for(let k=150;k<170;k++){const o=floor[k],[tx,ty,tz]=targets[k%targets.length],a=uni(0,6.28),r=uni(1.5,3),sp=uni(12,22);
      Object.assign(o,{st:'air',x:Math.min(FL_L-.3,Math.max(.3,tx+r*Math.cos(a))),y:Math.min(FL_W-.3,Math.max(.3,ty+r*Math.sin(a))),z:tz,sl:0,shot:false});
      const dx=tx-o.x,dy=ty-o.y,d=Math.hypot(dx,dy)||1;o.vx=sp*dx/d;o.vy=sp*dy/d;o.vz=uni(-2,3);}
    for(const [k,x,y] of [[170,6,2],[172,10,6],[174,12,2.5]]){for(const j of [k,k+1])Object.assign(floor[j],{st:'floor',x,y,z:BALL_R,vx:0,vy:0,vz:0,rvx:0,rvy:0,sl:0});}
    for(let j=176;j<180;j++)Object.assign(floor[j],{st:'floor',x:7.5,y:6.5,z:BALL_R,vx:0,vy:0,vz:0,rvx:0,rvy:0,sl:0});
    rebuildBallMesh();P.x=2.5;P.y=2;P.th=0;P.vx=P.vy=P.w=0;let stick={lx:0,ly:0,rx:0},t=0;
    run(10,'storm',()=>{if((t+=1/4000)>0.4){t=0;const a=uni(0,6.28);stick={lx:Math.cos(a),ly:Math.sin(a),rx:uni(-1,1)};RS.want=rnd()<0.6;RS.shoot=rnd()<0.3;}return stick;});
    const pairs=[[170,171],[172,173],[174,175],[176,177],[176,178],[176,179],[177,178],[177,179],[178,179]].map(([a,b])=>{const A=floor[a],B=floor[b];return (A.st==='floor'&&B.st==='floor')?Math.hypot(A.x-B.x,A.y-B.y,A.z-B.z):null;});
    out.storm={coincidentMinGap:Math.min(...pairs.filter(v=>v!=null)),shots:GAME.shotsFired};}
  // 1b. fuel coming down on the edges of everything it can land on, from both sides: it lands or bounces off, it does not drop through the corner
  {const edges=[];for(let x=.6;x<FL_L-.6;x+=.06)for(let y=.6;y<FL_W-.6;y+=.06){const T=fieldTop(x,y);if(T>.25&&T<1.3&&!inHubBox(x,y)&&(!fieldTop(x+.05,y)||!fieldTop(x-.05,y)||!fieldTop(x,y+.05)||!fieldTop(x,y-.05)))edges.push([x,y,T]);}
    const floor=balls.filter(o=>o.st==='floor').slice(0,220);P.x=8;P.y=4;P.vx=P.vy=P.w=0;let n=0;for(const o of floor){const [x,y,T]=edges[Math.floor(rnd()*edges.length)],vx=uni(-3,3),vy=uni(-3,3),h=uni(.35,1.3),vz=-uni(0,3),t=(-(-vz)+Math.sqrt(vz*vz+2*9.81*h))/9.81;
      Object.assign(o,{st:'air',x:x-vx*t+uni(-.05,.05),y:y-vy*t+uni(-.05,.05),z:T+BALL_R+h,vx,vy,vz,sl:0,shot:false,inHub:null,rvx:0,rvy:0});if(o.x<.2||o.x>FL_L-.2||o.y<.2||o.y>FL_W-.2){o.x=8;o.y=2;}n++;}
    out.edges={places:edges.length,dropped:n};run(1.6,'edges',()=>({lx:0,ly:0,rx:0}));}
  // 2. full-speed crashes: every wall, both HUBs, the TRENCH, at headings and with spin
  {const hits=[];const L=FL_L,Wd=FL_W,hub=FL.hubs;
    // which way each stick axis drives the robot on the field (measured, not assumed): then any field direction has its stick
    const probe=ax=>{P.x=L/2;P.y=Wd/2;P.th=0;P.vx=P.vy=P.w=0;window.__ap=()=>ax;for(let i=0;i<1200;i++)__sim.step();window.__ap=null;const v=Math.hypot(P.vx,P.vy)||1;return [P.vx/v,P.vy/v];};
    const U=probe({lx:0,ly:1,rx:0}),Rt=probe({lx:1,ly:0,rx:0}),det=Rt[0]*U[1]-Rt[1]*U[0];
    const fieldStick=(fx,fy)=>({lx:(fx*U[1]-fy*U[0])/det,ly:(Rt[0]*fy-Rt[1]*fx)/det});out.stickAxes={up:U.map(v=>+v.toFixed(2)),right:Rt.map(v=>+v.toFixed(2))};
    const cases=[[L/2,Wd/2,0,1],[L/2,Wd/2,Math.PI,1],[L/2,Wd/2,Math.PI/2,1],[L/2,Wd/2,-Math.PI/2,1],[hub[0].x-2.2,hub[0].y,0,1],[hub[1].x+2.2,hub[1].y,Math.PI,1],
      [hub[0].x,hub[0].y-1.75,Math.PI/2,1]/* clear of the trench's side: put down onto fuel lying there, the robot held it 5 cm deep for a moment */,[3.0,0.66,0,1],[L/2,Wd/2,0.7,1],[2,2,-2.4,1]];
    for(const [x,y,dirn] of cases)for(const spin of [0,0.8,-1]){P.x=x;P.y=y;P.th=uni(-3,3);P.vx=P.vy=P.w=0;RS.want=false;RS.shoot=false;
      const fx=Math.cos(dirn),fy=Math.sin(dirn);   /* field direction of travel; the stick is field-relative from the blue driver station */
      run(1.6,'crash '+x.toFixed(1)+','+y.toFixed(1)+'@'+dirn.toFixed(1),()=>({...fieldStick(fx,fy),rx:spin}));hits.push([+P.x.toFixed(2),+P.y.toFixed(2)]);}
    out.crash=hits.length;}
  // 3. leave it: the robot parked, nothing driving, for 8 s
  {P.x=2.0;P.y=6.5;P.vx=P.vy=P.w=0;RS.want=false;RS.shoot=false;run(8,'settle',()=>({lx:0,ly:0,rx:0}));
    const moving=balls.filter(o=>o.st==='floor'&&Math.hypot(o.vx,o.vy)>0.04),fast=balls.filter(o=>o.st==='floor'&&Math.hypot(o.vx,o.vy)>0.5);
    out.settle={moving:moving.length,fast:fast.length,air:balls.filter(o=>o.st==='air').length,hub:balls.filter(o=>o.st==='hub').length};
    if(fast.length)fail('still rolling fast after 8 s',{n:fast.length});if(moving.length>3)fail('not settling',{n:moving.length});}
  out.worst=Object.fromEntries(Object.entries(worst).map(([k,v])=>[k,+v.toFixed(2)]));out.bad=bad;out.kinds=kinds;return out;});
console.log(JSON.stringify(R));
const ok=!R.bad.length&&R.storm.coincidentMinGap>=0.148&&!errs.length;
console.log(ok?'PASS':'FAIL','physics fuzz: storm, crashes and settling keep every ball and robot finite, counted, out of walls and robots, on the field; the field comes to rest','ERRORS',JSON.stringify(errs));
await browser.close();process.exit(ok?0:1);
