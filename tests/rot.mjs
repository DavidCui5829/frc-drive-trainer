// rotation while translating: achieved yaw rate and path drift vs what CTRE FieldCentric would command
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3}));},robot);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player;piecesOn=false;spawnBalls();rebuildBallMesh();const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  const out={MaxAng:S.maxRot*TAU};
  const trial=(name,a,dur)=>{P.x=8.27;P.y=4.035;P.th=0;P.vx=P.vy=P.w=0;resetMech&&hasMech()&&resetMech();ap={lx:0,ly:0,rx:0};run(0.4);ap=a;const t0=simTime;let ws=[],vs=[],slips=0,n=0,sa=[],te=[];const th0=P.th;
    run(dur,()=>{if(simTime-t0>0.5){ws.push(P.w);vs.push(Math.hypot(P.vx,P.vy));let sl=0;for(let i=0;i<4;i++){const md=P.mods[i];const N=P.Nw?P.Nw[i]:P.m*9.81/4;sl+=Math.hypot(md.fl,md.ft)>0.95*S.mu*N?1:0;const c=Math.cos(P.th),s2=Math.sin(P.th),rfx=md.px*c-md.py*s2,rfy=md.px*s2+md.py*c,vcx=P.vx-P.w*rfy,vcy=P.vy+P.w*rfx;if(Math.hypot(vcx,vcy)>0.3){let d=Math.atan2(vcy,vcx)-(P.th+md.az);d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)>Math.PI/2)d=d-Math.sign(d)*Math.PI;sa.push(Math.abs(d)*180/Math.PI);let e=md.tgt-md.meas;te.push(Math.abs(Math.atan2(Math.sin(e),Math.cos(e)))*180/Math.PI);}}slips+=sl;n++;}});
    const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;out[name]={w:+avg(ws).toFixed(2),v:+avg(vs).toFixed(2),turned:+((P.th-th0)*180/Math.PI).toFixed(0),end:[+P.x.toFixed(2),+P.y.toFixed(2)],slipFrac:+(slips/(4*n)).toFixed(2),slipAngDeg:+avg(sa).toFixed(1),azErrDeg:+avg(te).toFixed(1),vbat:+battery.V.toFixed(2)};ap={lx:0,ly:0,rx:0};run(0.6);};
  trial('spinOnly',{lx:0,ly:0,rx:1},1.2);
  trial('fwdFullSpinFull',{lx:0,ly:-1,rx:1},1.0);
  trial('fwdHalfSpinFull',{lx:0,ly:-0.5,rx:1},1.0);
  trial('fwdFullSpinHalf',{lx:0,ly:-1,rx:0.5},1.0);
  // what CTRE would command: desaturate (v, w) to kSpeedAt12
  const r=Math.hypot(P.mods[0].px,P.mods[0].py),ms=S.speedAt12,W=S.maxRot*TAU;const ideal=(v,w)=>{const m=v+w*r;const k=m>ms?ms/m:1;return {v:+(v*k).toFixed(2),w:+(w*k).toFixed(2)};};
  out.idealFullFull=ideal(ms,W);out.idealHalfFull=ideal(ms/2,W);out.idealFullHalf=ideal(ms,W/2);out.modR=+r.toFixed(3);
  return out;});
console.log(robot,JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
