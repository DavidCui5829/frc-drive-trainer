// Single fuel driven at with the intake down, slow to fast, straight on and 30 degrees across, from one edge of the
// rollers to the other: every one is taken in. Fuel in the outer 4 cm of each side of the mouth used to be neither grabbed
// nor bounced off and was pushed along in front of the intake corner (14-17 % of these, every robot).
//                                                         node tests/intakecapture.mjs <dist> [robots, e.g. 5829,9995]
import { chromium } from 'playwright';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=(await import('node:path')).resolve(process.argv[2]||'dist');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const R={};
const LIBS=['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'];
for(const robot of (process.argv[3]||'5829,9995').split(',')){const p=await b.newPage({viewport:{width:800,height:500}});
  await p.route('**/*',r=>{const u=r.request().url();for(const f of LIBS)if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});if(/^(file|data|blob):/.test(u))return r.continue();return r.abort();});
  await p.addInitScript(r=>localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,stickCurve:'linear',robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low'})),robot);
  await p.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready,null,{timeout:200000});
  await p.keyboard.press('Enter');
  R[robot]=await p.evaluate(()=>{window.__noDraw=1;const P=player,run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%20===0&&f())return true;}return false;};
    balls.forEach(o=>{if(o.st!=='held'){o.x=-9;o.y=-9;o.z=-5;o.st='floor';o.vx=o.vy=o.vz=0;}});const o=balls.find(q=>q.st!=='held');const res=[],fails=[];
    const hw=RP.intake.halfW||0.3;
    for(const sp of [0.2,0.5,1.0])for(const ang of [0,0.5])for(const f of [-0.9,-0.6,-0.3,0,0.3,0.6,0.9]){
      P.x=6;P.y=4;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();window.__ap=()=>{RS.want=true;return {lx:0,ly:0,rx:0};};run(0.8);
      const reach=Math.max(P.hx+0.05,(P.app&&P.app.x1)||0)+0.35;o.x=P.x+reach;o.y=P.y+f*hw;o.z=BALL_R;o.vx=o.vy=o.vz=0;o.st='floor';
      // drive at the ball: straight (ang 0) or 30 degrees across it (ang 0.5 rad), field-relative stick
      const dx=Math.cos(ang),dy=Math.sin(ang)*(f>0?1:-1);window.__ap=()=>{RS.want=true;return {lx:-dy*sp,ly:-dx*sp,rx:0};};
      const got=run(2.0,()=>o.st==='intake'||o.st==='held'||RS.hb.includes(o));
      const c=Math.cos(P.th),s=Math.sin(P.th),rx=(o.x-P.x)*c+(o.y-P.y)*s,ry=-(o.x-P.x)*s+(o.y-P.y)*c;
      res.push(got?1:0);if(!got)fails.push({sp,ang,f,end:[+rx.toFixed(2),+ry.toFixed(2),+o.z.toFixed(2)],v:+Math.hypot(o.vx,o.vy).toFixed(2)});}
    window.__ap=null;return {hw,surf:intakeSurfaceSpeed(),speedAt12:S.speedAt12,ok:res.reduce((a,b)=>a+b,0),n:res.length,fails};});
  await p.close();}
console.log(JSON.stringify(R));const bad=Object.entries(R).filter(([,v])=>v.ok!==v.n);console.log('ERRORS []');console.log(bad.length?'FAIL '+bad.map(([k,v])=>k+' '+v.ok+'/'+v.n).join(', '):'PASS');await b.close();process.exit(bad.length?1:0);
