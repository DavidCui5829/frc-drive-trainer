// Hopper net under the trench bar (0.565 m): the net is not a wall. Driving under at full speed, the bar presses the fuel
// in the net down (foam fuel squeezes up to 2 cm); fuel it cannot press down (a full net) is pushed over the side wall
// into the stretched net and hangs beside the robot, and the net pulls it back in once past the bar. Cases, both robots:
// some fuel stacked above the rim (passes, keeps it all, no jolt or turn), and a full net (passes, some fuel hangs in
// the stretched net, none is dropped, all of it is back inside after). While under the bar no fuel sits more than
// 2.5 cm into it. The full net is driven under from three different starts (how the fuel lies decides whether it gets in
// a part's way: 5829's went 8 cm into the bar from 3 starts in 10, 2026-12-22).   node tests/netbar.mjs <dist>
import { chromium } from 'playwright';
import { seedable } from './seeded.mjs';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });const errs=[],R={};
await Promise.all(['5829','9995'].map(async robot=>{
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',net:true}));},robot);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FMAP.top&&FMAP.sdfTr&&LD.done,null,{timeout:150000});
  await page.keyboard.press('Enter');await page.keyboard.press('p');await page.evaluate(()=>{closeMenu();paused=true;});await seedable(page);
  R[robot]=await page.evaluate(()=>{const P=player;window.__noDraw=1;const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%40===0&&f()===false)break;}};
    const barX=4.535,bar1=4.70,out={};
    const drive=(fill,seed)=>{window.__seed(seed);spawnBalls();rebuildBallMesh();hopClear();resetMech();P.x=2.6;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;
      if(fill==='full'){window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);
        for(let k=0;k<400&&RS.held<RP.cap;k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,(Math.random()-0.5)*0.5))balls.pop();run(0.03);}
        rebuildBallMesh();}
      else{window.__ap=()=>({lx:0,ly:0,rx:0});run(0.2);preloadFuel(16);}
      window.__ap=()=>({lx:0,ly:0,rx:0});run(0.6);P.x=2.6;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;
      const h0=RS.held,top0=Math.max(0,...RS.hb.map(o=>o.hz+BALL_R));RS.squeezed=0;let t=0,minV=9,maxTurn=0,deep=0,v0=null,bagMax=0;
      window.__ap=()=>{RS.want=false;RS.shoot=false;t+=0.02;return {lx:0,ly:-1,rx:0};};
      run(3,()=>{const c=Math.cos(P.th),s=Math.sin(P.th);bagMax=Math.max(bagMax,RS.hb.filter(o=>o.bag).length);maxTurn=Math.max(maxTurn,Math.abs(wrapPi(P.th-Math.PI)));
        if(P.x>barX-0.6&&P.x<bar1+0.6){if(v0==null)v0=P.vx;minV=Math.min(minV,P.vx);}
        // fuel under the bar: how far its top goes into the bar (fuel world position from the robot)
        for(const o of RS.hb){if(o.bag)continue;const wx=P.x+o.hx*c-o.hy*s,wy=P.y+o.hx*s+o.hy*c,oh=overheadAt(wx,wy);if(oh>0.3&&oh<0.7)deep=Math.max(deep,o.hz+(P.tz||0)+BALL_R-oh);}
        // Finish once the whole robot clears this trench; far-wall impacts are a separate contact test.
        return P.x<=bar1+.85;});
      window.__ap=()=>({lx:0,ly:0,rx:0});run(0.8);window.__ap=null;const behind=balls.filter(o=>o.squeezedOut).length;
      return {loaded:h0,topCm:+(top0*100).toFixed(1),x:+P.x.toFixed(2),kept:RS.held,squeezed:RS.squeezed,v0:+(v0||0).toFixed(2),minV:+minV.toFixed(2),turnDeg:+(maxTurn*180/Math.PI).toFixed(1),deepCm:+(deep*100).toFixed(1),bagMax,bagAfter:RS.hb.filter(o=>o.bag).length};};
    out.stacked=drive('stacked',1);out.full=[1,2,3].map(n=>drive('full',n));return out;});
  await page.close();}));
for(const [k,v] of Object.entries(R)){console.log(k,'stacked',JSON.stringify(v.stacked));for(const c of v.full)console.log(k,'full',JSON.stringify(c));}
const okCase=(c,full)=>c.x>5.5&&c.turnDeg<3&&c.deepCm<=2.5&&c.squeezed===0&&c.kept===c.loaded&&c.bagAfter===0&&(full?c.bagMax>0:c.minV>0.8*c.v0);
const ok=['5829','9995'].every(r=>okCase(R[r].stacked,false)&&R[r].full.every(c=>okCase(c,true)))&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
