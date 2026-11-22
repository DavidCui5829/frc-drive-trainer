// 5829 holding RT (aim + shoot) with the stick idle: once stopped it holds aim with every wheel tangential, so a defender
// shoving it has to slide the treads sideways (as with an X-lock) while the heading loop keeps the shooter on the hub.
// Checks: the hold engages once stopped (not while still rolling), a 0.7 m/s shove from the side or the back keeps the
// heading inside the shot tolerance and moves the robot no more than 40 cm in 4 s, and moving the stick lets go and
// drives away. Prints the numbers so another build can be compared (node tests/aimhold.mjs <dist>).
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',defLevel:'hard'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,D=defender,out={};window.__noDraw=1;
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};const brain=window.defenderBrain;
  const aimErr=()=>{const c=Math.cos(P.th),s=Math.sin(P.th),px=P.x+RP.shot.x*c,py=P.y+RP.shot.x*s,d=Math.max(0.5,Math.hypot(RS.aimX-P.x,RS.aimY-P.y));
    return {e:Math.abs(wrapPi(Math.atan2(RS.aimY-py,RS.aimX-px)+Math.PI-P.th))*180/Math.PI,tol:Math.atan2(RP.shot.shotTol||RP.shot.tolM,d)*180/Math.PI};};
  piecesOn=false;spawnBalls();rebuildBallMesh();
  // dir: the side the defender comes from (field angle), speed: how hard it drives into the robot (m/s, its own frame)
  const trial=(dir,speed)=>{defOn=true;spawnDefender();place(P,3.0,2.6,0);place(D,6.0,7.0,Math.PI);resetMech();
    let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=true;return ap;};window.defenderBrain=()=>{D.req={type:'brake'};DEF.push=0;};
    run(1.5);const held0=!!RS.aimHold;let k=0.2;do{place(D,P.x+Math.cos(dir)*k,P.y+Math.sin(dir)*k,dir+Math.PI);k+=0.005;}while(botGap(P,D)<0.015&&k<3);
    window.defenderBrain=()=>{D.req={type:'robot',vx:speed,vy:0,w:0};DEF.push=speed;};
    const x0=P.x,y0=P.y;let inTol=0,n=0,maxErr=0,holdN=0;
    run(4,()=>{n++;const a=aimErr();maxErr=Math.max(maxErr,a.e);if(a.e<=a.tol)inTol++;if(RS.aimHold)holdN++;});
    const moved=Math.hypot(P.x-x0,P.y-y0);
    // the driver moves the stick: the hold lets go and the robot drives away from the defender
    window.defenderBrain=()=>{D.req={type:'brake'};DEF.push=0;};const x1=P.x;ap={lx:0,ly:-0.6,rx:0};run(1.0);const drove=P.x-x1,heldAfter=!!RS.aimHold;
    window.__ap=null;window.defenderBrain=brain;defOn=false;
    return {dirDeg:Math.round(dir*180/Math.PI),speed,held0,holdFrac:+(holdN/n).toFixed(2),movedCm:+(moved*100).toFixed(1),maxErrDeg:+maxErr.toFixed(1),inTol:+(inTol/n).toFixed(2),droveM:+drove.toFixed(2),heldAfter};};
  out.side=trial(Math.PI/2,0.7);out.back=trial(Math.PI,0.7);
  // still rolling when the stick is let go: no hold (no tread-scrubbing stop) until it has slowed below 0.15 m/s.
  // Rolls along the alliance wall (field +y from y=1) with open floor ahead: since the motor/gearing drive model reaches
  // ~4 m/s in a second, the old run (+x from 2,2) ended on the bump and its rebound made the check depend on the bounce.
  {place(P,2.0,1.0,Math.PI/2);resetMech();let ap={lx:-1,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=true;return ap;};run(1.0);const v0=Math.hypot(P.vx,P.vy);
    ap={lx:0,ly:0,rx:0};let heldFast=false;run(1.0,()=>{if(RS.aimHold&&Math.hypot(P.vx,P.vy)>0.3)heldFast=true;});window.__ap=null;
    out.rolling={v0:+v0.toFixed(2),heldFast,heldEnd:!!RS.aimHold};}
  return out;});
console.log(JSON.stringify(R));
const ok=[R.side,R.back].every(t=>t.held0&&t.holdFrac>0.95&&t.inTol>=0.9&&t.movedCm<=40&&t.droveM>0.5&&!t.heldAfter)&&
  R.rolling.v0>1&&!R.rolling.heldFast&&R.rolling.heldEnd&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
