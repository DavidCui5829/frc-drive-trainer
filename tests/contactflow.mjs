// Exercise the integrated host collision path, independently deployed hopper walls and client prediction/snapshots.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:640,height:400}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',p2:{robot:'9995',alliance:'blue',station:3}}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.evaluate(()=>startSplit('free'));await page.waitForFunction(()=>SPLIT&&SPLIT.c.length===2&&SPLIT.c[1].mesh,null,{timeout:120000});
  const R=await page.evaluate(()=>{
    closeMenu();paused=true;balls=[];rebuildBallMesh();const C=RobotContacts,A=SPLIT.c[0],B=SPLIT.c[1],result={};
    const position=(ctx,x,y,th=0)=>netInCtx(ctx,()=>{player.x=x;player.y=y;player.th=th;player.vx=player.vy=player.w=player.tz=player.pitch=player.roll=0;resetMech();updateApp();});
    const bumper=p=>p.parts.find(x=>x.kind==='bumper'),overlap=()=>C.contact(A.player,bumper(A.player),B.player,bumper(B.player))?.pen||0;
    A.netId=0;B.netId=1;position(A,7.8,4);position(B,7.8+A.player.hx+B.player.hx-.001,4);
    let peakV=0,peakW=0;for(let i=0;i<3200;i++){step();for(const ctx of SPLIT.c){peakV=Math.max(peakV,Math.hypot(ctx.player.vx,ctx.player.vy));peakW=Math.max(peakW,Math.abs(ctx.player.w));}}
    result.rest={peakV,peakW,penetration:overlap()};
    // Use the real driver/controller and drivetrain path to push the second driver, with its neutral controls.
    SPLIT.online=true;ONL.role='host';B.remote=true;B.netIn={};B.inAt=performance.now();window.__ap=()=>({lx:0,ly:-.5,rx:0});
    const x0=A.player.x,b0=B.player.x;let maxPen=0,crossed=false;
    for(let i=0;i<6000;i++){B.inAt=performance.now();step();if(i%4===0){maxPen=Math.max(maxPen,overlap());crossed||=A.player.x>B.player.x;}}
    window.__ap=null;result.push={moved:A.player.x-x0,otherMoved:B.player.x-b0,maxPen,crossed};
    SPLIT.online=false;ONL.role=null;B.remote=false;position(A,8,4,.3);position(B,8.7,4.05,-.4);
    const before=overlap();collideBots(A.player,B.player);result.rotated={before,after:overlap(),speed:Math.hypot(A.player.vx,A.player.vy,B.player.vx,B.player.vy)};
    // Only the sliding hopper can touch here: both bumper boxes have a positive gap and the slapdown is stowed.
    position(A,8,4);position(B,8.624+B.player.frameHX-.015,4);
    netInCtx(A,()=>{RS.deploy=0;RS.slide=1;updateApp();});
    const front=A.player.parts.find(p=>p.kind==='hopperFront'),frame=B.player.parts.find(p=>p.kind==='frame'),wallBefore=C.contact(A.player,front,B.player,frame)?.pen||0,bumpBefore=overlap();
    collideBots(A.player,B.player);result.hopper={intake:A.player.app,wallBefore,bumpBefore,wallAfter:C.contact(A.player,front,B.player,frame)?.pen||0,wallCount:A.player.parts.filter(p=>p.kind.startsWith('hopper')).length};
    netInCtx(A,()=>{const keep={sdfP:FMAP.sdfP,sdfH:FMAP.sdfH,sdfT:FMAP.sdfT,sdfTr:FMAP.sdfTr,minz:FMAP.minz,top:FMAP.top},N=FMAP.NX*FMAP.NY,wall=new Float32Array(N),wallX=8.55;
      for(let j=0;j<FMAP.NY;j++)for(let i=0;i<FMAP.NX;i++)wall[j*FMAP.NX+i]=wallX-(16.67-(i+.5)*FMAP.RES);
      try{FMAP.sdfP=FMAP.sdfH=FMAP.sdfT=wall;FMAP.sdfTr=null;FMAP.minz=new Uint16Array(N).fill(30);FMAP.top=new Uint8Array(N).fill(100);
        player.x=8;player.y=4;player.th=0;player.vx=player.vy=player.w=0;collideBotSDF(player);const stopped=player.x;
        player.x=8;FMAP.top.fill(20);collideBotSDF(player);const overLowObstacle=player.x;
        player.x=8;FMAP.minz.fill(565);FMAP.top.fill(60);collideBotSDF(player);result.field={stopped,overLowObstacle,underRoof:player.x};
      }finally{Object.assign(FMAP,keep);}});
    netInCtx(B,()=>{RS.push=.273;RS.slide=RS.deploy=RS.push/RP.push.ext;updateApp();});
    const built=snapBuild(),wire=netUnpack(netPack({...built.base,full:1,b:built.B.buffer,h:built.H.buffer}));result.snapshot={push:wire.rb.find(r=>r[0]===1)[33],expected:.273};
    // A predicted local robot has crossed the last authoritative contact; netDraw must enforce contacts after
    // interpolation without moving or accelerating the remote robot. The newest prediction-history sample follows it.
    position(A,8,4);position(B,8+A.player.hx+B.player.hx+.04,4);
    const snap=snapBuild(),now=performance.now(),shot={at:now,s:snap.base,B:snap.B,H:snap.H},remoteX=B.player.x;
    SPLIT.client=true;ONL.role='client';ONL.me=0;ONL.rtt=0;ONL.off=now-snap.base.st*1000;A.player.x+=.2;A.player.vx=2;
    ONL.ph=[{t:now-10,x:A.player.x,y:4,th:0,vx:2,vy:0,w:0},{t:now+1,x:A.player.x,y:4,th:0,vx:2,vy:0,w:0}];
    const predictedBefore=overlap();netDraw(shot,shot,1,0,0,now,.016,[shot]);
    result.client={before:predictedBefore,after:overlap(),remoteMovement:B.player.x-remoteX,remoteVelocity:Math.hypot(B.player.vx,B.player.vy),historyX:ONL.ph.at(-1).x,localX:A.player.x};
    ONL.role=null;SPLIT.client=false;endSplit();return result;
  });
  console.log(JSON.stringify(R));assert.deepEqual(errors,[]);
  assert.ok(R.rest.peakV<.02&&R.rest.peakW<.02&&R.rest.penetration<.0001,'stationary robots must not fling apart');
  assert.ok(R.push.moved>.1&&R.push.otherMoved>.02&&!R.push.crossed&&R.push.maxPen<.005,'host pushing must preserve solid bumper contacts');
  assert.ok(R.rotated.before>0&&R.rotated.after<.0001&&R.rotated.speed<1e-8,'rotated static contacts must resolve without a velocity kick');
  assert.ok(!R.hopper.intake&&R.hopper.wallCount===3&&R.hopper.bumpBefore===0&&R.hopper.wallBefore>.005&&R.hopper.wallAfter<.0001,'a stowed intake must leave the extended hopper wall solid');
  assert.ok(R.field.stopped<7.94&&Math.abs(R.field.overLowObstacle-8)<1e-8&&Math.abs(R.field.underRoof-8)<1e-8,'hopper walls stop at field geometry while clearing lower obstacles and higher roofs');
  assert.ok(Math.abs(R.snapshot.push-R.snapshot.expected)<1e-6,'the pushout position must survive the snapshot binary codec');
  assert.ok(R.client.before>.1&&R.client.after<.0001&&Math.abs(R.client.remoteMovement)<=R.client.before*0.6+1e-6&&R.client.remoteVelocity===0&&Math.abs(R.client.historyX-R.client.localX)<1e-8,'client prediction must stop phasing; the remote gives way on this page by at most its mass share of the overlap (pushing, 2026-11-13) and gets no velocity: '+JSON.stringify(R.client));
  console.log('PASS host contacts, sliding hopper, snapshot pushout and client prediction ERRORS []');
}finally{await browser.close();}
