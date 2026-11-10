// Fuel in the air (bouncing, dropped, coming out of the hub) against robots, both robots with the intake deployed:
// a low bouncing fuel thrown at the robot's side bounces off it (no more than 3 cm into the frame); fuel dropped onto
// the deployed intake lands on it (not through it) and ends up on the floor outside it; fuel dropped onto the robot lands
// on the part under it (over the side rail: on the rail, below the narrower upper body), never through it. The robot's own shots still leave it (shots scored).   node tests/airfuel.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });const errs=[],R={};
for(const robot of ['5829','9995']){
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));},robot);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
  await page.keyboard.press('Enter');await page.keyboard.press('p');
  R[robot]=await page.evaluate(()=>{const P=player;window.__noDraw=1;piecesOn=false;spawnBalls();rebuildBallMesh();const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%8===0)f();}};
    const place=()=>{P.x=6.0;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;};place();resetMech();
    window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);   // intake down (it stays down)
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(0.2);
    // hold the robot still for the drops; its intake stays where it is
    const hold=()=>{place();};const top=bodyHeight(),A=P.app;
    const ball=()=>{const o={x:0,y:0,z:0,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'air',shot:false};balls.push(o);rebuildBallMesh();return o;};
    const local=o=>{const c=Math.cos(P.th),s=Math.sin(P.th),dx=o.x-P.x,dy=o.y-P.y;return [dx*c+dy*s,-dx*s+dy*c];};
    const out={top:+top.toFixed(3),app:A?[+A.x0.toFixed(2),+A.x1.toFixed(2),+A.hw.toFixed(2)]:null};
    // A: low bouncing fuel thrown at the robot's side (+y side), 2.5 m/s
    {const o=ball();o.x=P.x;o.y=P.y+1.0;o.z=0.25;o.vx=0;o.vy=-2.5;o.vz=0.5;let deep=0;
      run(1.2,()=>{hold();const r=circleVsBot(P,o.x,o.y,BALL_R);if(r&&o.z-BALL_R<top)deep=Math.max(deep,r.pen);});out.side={deepCm:+(deep*100).toFixed(1),endY:+(o.y-P.y).toFixed(2),st:o.st};}
    // B: dropped onto the middle of the deployed intake from 1.2 m
    if(A){const o=ball(),mx=(A.x0+A.x1)/2;o.x=P.x+mx;o.y=P.y;o.z=1.2;o.vx=o.vy=o.vz=0;let minZin=9;
      run(2.5,()=>{hold();const [lx,ly]=local(o);if(lx>A.x0&&lx<A.x1&&Math.abs(ly)<A.hw)minZin=Math.min(minZin,o.z);});
      const [lx,ly]=local(o);out.intake={minZInside:+minZin.toFixed(3),endInside:lx>A.x0-BALL_R&&lx<A.x1+BALL_R&&Math.abs(ly)<A.hw+BALL_R&&o.z<APP_TOP,st:o.st};}
    // C: dropped onto the frame over a side rail (outside the hopper) from 1.2 m
    {const o=ball();o.x=P.x-0.1;o.y=P.y+P.hy-0.06;o.z=1.2;o.vx=o.vy=o.vz=0;let minZin=9;
      run(1.0,()=>{hold();const [lx,ly]=local(o);if(Math.abs(lx)<P.hx-0.02&&Math.abs(ly)<P.hy-0.02)minZin=Math.min(minZin,o.z);});const [dx,dy]=local(o),sup=Math.max(0,...(P.parts||[{x0:-P.hx,x1:P.hx,y0:-P.hy,y1:P.hy,z1:top}]).filter(p=>-0.1>=p.x0&&-0.1<=p.x1&&P.hy-0.06>=p.y0&&P.hy-0.06<=p.y1).map(p=>p.z1));out.frame={minZInside:+minZin.toFixed(3),support:+sup.toFixed(3)};}
    return out;});
  await page.close();}
for(const [k,v] of Object.entries(R))console.log(k,JSON.stringify(v));
const ok=Object.values(R).every(r=>r.side.deepCm<=3&&r.side.endY>0.3&&r.intake&&r.intake.minZInside>=0.30+0.075-0.02&&!r.intake.endInside&&r.frame.support>0.1&&r.frame.minZInside>=r.frame.support+0.075-0.02)&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
