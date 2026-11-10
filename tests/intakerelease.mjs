// Letting go of the intake after driving through a big pile: the hopper fills through the intake (no jam in the
// intake channel) and nothing spills out of it when the intake stops; at most the couple of fuel caught in the
// intake mouth drop at the front. Seen on the live build before the shared intake channel: 17 fuel jammed in the
// channel and all poured out around the robot on release.                    node tests/intakerelease.mjs <dist>
import { chromium } from 'playwright';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=(await import('node:path')).resolve(process.argv[2]||'dist');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[],ck=[],R={};
const LIBS=['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'];
for(const robot of ['5829','9995']){const p=await b.newPage({viewport:{width:800,height:500}});p.on('pageerror',e=>errs.push(robot+': '+e.message));
  await p.route('**/*',r=>{const u=r.request().url();for(const f of LIBS)if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});if(/^(file|data|blob):/.test(u))return r.continue();return r.abort();});
  await p.addInitScript(r=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low'})),robot);
  await p.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:200000});
  await p.keyboard.press('Enter');
  R[robot]=await p.evaluate(()=>{window.__noDraw=1;const P=player,run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
    // a dense 330-fuel pile in the neutral zone, driven through at half speed with the intake held
    balls.forEach(o=>{if(o.st!=='held'){o.x=-9;o.y=-9;o.z=-5;o.st='floor';o.vx=o.vy=o.vz=0;}});
    let k=0;for(const o of balls){if(o.st==='held')continue;if(k>=330)break;const i=k++;o.x=6.6+Math.floor(i/15)*0.155;o.y=4.0+(i%15)*0.155-1.08;o.z=BALL_R;o.st='floor';}
    P.x=5.9;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();
    let ap={lx:0,ly:-0.5,rx:0},want=true;window.__ap=()=>{RS.want=want;RS.shoot=false;return ap;};
    let qMax=0;run(7,()=>{qMax=Math.max(qMax,RS.intakeQ.length);});const held=RS.held,cap=RP.cap,q=RS.intakeQ.length;
    ap={lx:0,ly:0,rx:0};want=false;const owned=new Set([...RS.hb,...RS.intakeQ]),left=[];
    run(1.5,()=>{for(const o of owned){if(o.st==='held'||o.st==='intake')continue;owned.delete(o);const c=Math.cos(P.th),s=Math.sin(P.th),dx=o.x-P.x,dy=o.y-P.y;left.push(+(dx*c+dy*s).toFixed(2));}});
    window.__ap=null;return {held,cap,q,qMax,after:RS.held,left:left.length,fronts:left};});
  await p.close();}
console.log(JSON.stringify(R));
for(const [r,x] of Object.entries(R)){
  if(!(x.held>=x.cap-4))ck.push(r+': fills to capacity through the intake ('+x.held+'/'+x.cap+')');
  if(!(x.qMax<=20&&x.q<=3))ck.push(r+': no jam in the intake channel (max '+x.qMax+' in it at once, '+x.q+' left when full)');   // fuel moving through at speed is not a jam (the rollers take fuel across their full width: up to ~18 in flight in a dense pile)
  if(!(x.after>=x.held))ck.push(r+': nothing leaves the hopper when the intake stops');   // one still on its way in may finish going in
  if(!(x.left<=3&&x.fronts.every(v=>v>0)))ck.push(r+': only the fuel in the intake mouth drops, at the front ('+x.left+')');}
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS');await b.close();process.exit(ck.length||errs.length?1:0);
