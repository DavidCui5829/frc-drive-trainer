// Collision poses, fuel and ownership transitions must share the same host timestamp on a joiner's display.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:640,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',p2:{robot:'9995',alliance:'blue',station:3}}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 await page.evaluate(()=>startSplit('free'));await page.waitForFunction(()=>SPLIT?.c.length===2&&SPLIT.c[1].mesh,null,{timeout:120000});
 const result=await page.evaluate(()=>{paused=true;closeMenu();const A=SPLIT.c[0],B=SPLIT.c[1];A.netId=99;B.netId=1;
   for(const [c,x,y]of [[A,2,6],[B,7.8,4]])netInCtx(c,()=>{Object.assign(player,{x,y,th:0,vx:0,vy:0,w:0,tz:0,pitch:0,roll:0});resetMech();updateApp();});
   const one=snapBuild().base,two=JSON.parse(JSON.stringify(one));one.n=two.n=5;one.st=1;two.st=1+1/30;
   one.rb.find(r=>r[0]===1)[24]=4;const row=two.rb.find(r=>r[0]===1);row[4]+=4/30;row[24]=4;
   const x0=7.8+B.player.hx+BALL_R,x1=row[4]+B.player.hx+BALL_R;
   const BA=Int16Array.from([Math.round(x0*100),400,8,850,400,8,10,-10,50,0,0,-32768,820,400,200]);
   const BB=Int16Array.from([Math.round(x1*100),400,8,55,0,20,880,410,70,500,500,70,0,0,-32768]),HA=Uint16Array.from([0,0,2,0,0]),HB=Uint16Array.from([0,2,0,0,0]);
   const before=[...BA,...BB,...HA,...HB],now=performance.now(),a={at:now-33,s:one,B:BA,H:HA},b={at:now,s:two,B:BB,H:HB};
   SPLIT.client=true;ONL.role='client';ONL.me=99;ONL.off=now-two.st*1000;ONL.rtt=200;ONL.ph=[];
   netDraw(a,b,.5,.2,99,now,.016,[a,b]);const mid={robot:B.player.x,fuel:balls[0].x,gap:balls[0].x-B.player.x-B.player.hx-BALL_R,
     caught:balls[1].st,catchOwner:balls[1].own===B.RS,release:balls[2].x,spawn:balls[3].st,scored:balls[4].st};
   netDraw(a,b,1,.2,99,now+16,.016,[a,b]);const end={caught:balls[1].st,owner:balls[1].own===B.RS,spawn:balls[3].st,scored:balls[4].st};
   const unchanged=before.every((v,i)=>v===[...BA,...BB,...HA,...HB][i]);
   const pose={};let low=Infinity,high=-Infinity;for(let i=0;i<=100;i++){netCurve(0,.1,5,-5,i/100,1/30,pose,'x','v');low=Math.min(low,pose.x);high=Math.max(high,pose.x);}
   const own=two.rb.find(r=>r[0]===99);own[4]=5;own[5]=6;own[31]=55;own[32]=0;A.player.x=2;A.player.y=6;ONL.ph=[{t:now-100,x:2,y:6,th:0,vx:0,vy:0,w:0},{t:now,x:2,y:6,th:0,vx:0,vy:0,w:0}];ONL.inT=new Map([[55,now-500]]);
   netDraw(b,b,1,0,99,now,.016,[b]);const placed=A.player.x;ONL.inT.set(55,now-50);netDraw(b,b,1,0,99,now+16,.016,[b]);const reset={placed,next:A.player.x};
   const remote=two.rb.find(r=>r[0]===1);remote[4]=7.82;remote[24]=0;one.rb.find(r=>r[0]===1)[24]=0;netDraw(a,b,.5,0,99,now+24,.016,[a,b]);const correctionSpeed=Math.hypot(B.player.netVx,B.player.netVy);
   remote[4]=12;netDraw(a,b,.5,0,99,now+32,.016,[a,b]);const teleport={before:B.player.x,speed:Math.hypot(B.player.netVx,B.player.netVy)};netDraw(a,b,1,0,99,now+48,.016,[a,b]);teleport.after=B.player.x;
   // Reusing an acknowledged snapshot must ease its velocity error, not add the same error every frame.
   Object.assign(A.player,{x:5,y:6,th:0,vx:0,vy:0,w:0});own[4]=5;own[5]=6;own[6]=0;own[24]=1;own[25]=.3;own[26]=.2;own[31]=77;own[32]=0;
   ONL.inT.set(77,now-50);ONL.ph=[{t:now-100,x:5,y:6,th:0,vx:0,vy:0,w:0},{t:now+100,x:5,y:6,th:0,vx:0,vy:0,w:0}];
   netDraw(b,b,1,0,99,now,.1,[b]);const firstVelocity=[A.player.vx,A.player.vy,A.player.w];netDraw(b,b,1,0,99,now,.1,[b]);
   const velocityFrame={first:firstVelocity,second:[A.player.vx,A.player.vy,A.player.w],gain:(1-Math.exp(-1))*.5};
   const tp={x:3,y:2,th:.4,tz:.1,pitch:.2,roll:-.15},world={};netFuelWorld(.3,-.2,.4,1,new Map([[0,{player:tp}]]),world);const reference=new THREE.Vector3(.3,.4,.2).applyEuler(new THREE.Euler(tp.roll,tp.th,tp.pitch,'YZX'));const transformError=Math.hypot(world.x-tp.x-reference.x,world.y-tp.y+reference.z,world.z-tp.tz-reference.y);
   // The local bumper stays immediate even when buffered fuel has an old timestamp or packets stop briefly.
   // Use a valid host separation and an advanced local pose; never alter the snapshot or apply a second impulse.
   const gapCases=[];
   for(const age of [60,350,1000])for(const receiveAge of [30,1000]){
     const sample=JSON.parse(JSON.stringify(two));sample.n=1;const local=sample.rb.find(r=>r[0]===99),remote=sample.rb.find(r=>r[0]===1);
     Object.assign(A.player,{x:7.4,y:4,th:0,vx:0,vy:0,w:0,tz:0});
     local[4]=7.2;local[5]=4;local[6]=local[24]=local[25]=local[26]=0;remote[4]=12;remote[5]=6;remote[24]=remote[25]=remote[26]=0;
     ONL.ph=[];ONL.rtt=0;ONL.lastRx=now-receiveAge;
     const raw=Int16Array.from([780,400,8]),frame={at:now-age,s:sample,B:raw,H:Uint16Array.from([0])};
     netDraw(frame,frame,1,0,99,now,.016,[frame]);
     gapCases.push({age,receiveAge,pen:circleVsBot(A.player,balls[0].x,balls[0].y,BALL_R)?.pen||0,rawX:raw[0],vx:A.player.vx,vy:A.player.vy});
   }
   ONL.role=null;SPLIT.client=false;endSplit();return {mid,end,unchanged,reset,velocityFrame,teleport,correctionSpeed,transformError,gapCases,curve:{low,high}};
 });
 console.log(JSON.stringify(result));assert.ok(Math.abs(result.mid.gap)<.015,'robot and touching fuel cannot be drawn hundreds of milliseconds apart');
 for(const r of result.gapCases){assert.ok(r.pen<1e-7,'visible fuel stays solid during timeline delay and packet gaps: '+JSON.stringify(r));assert.equal(r.rawX,780);assert.equal(r.vx,0);assert.equal(r.vy,0);}
 assert.equal(result.mid.caught,'air');assert.equal(result.mid.catchOwner,false,'a future snapshot cannot capture fuel early');
 assert.ok(result.mid.release>7.8&&result.mid.release<8.8,'release interpolates world positions, never local metres with world metres');
 assert.equal(result.mid.spawn,'hub');assert.equal(result.mid.scored,'air','future scoring cannot hide fuel early');
 assert.deepEqual(result.end,{caught:'held',owner:true,spawn:'air',scored:'hub'});assert.ok(result.unchanged);assert.ok(Math.abs(result.reset.placed-5)<1e-6&&Math.abs(result.reset.next-5)<1e-6,'a stale acknowledgement cannot apply a large correction twice');
 for(const [i,v]of [1,.3,.2].entries()){const g=result.velocityFrame.gain;assert.ok(Math.abs(result.velocityFrame.first[i]-v*g)<1e-8&&Math.abs(result.velocityFrame.second[i]-v*(1-(1-g)**2))<1e-8,'history velocities must move with reconciliation instead of duplicating an old impulse');}
 assert.equal(result.correctionSpeed,0,'position-only corrections cannot launch a touching local driver');assert.ok(Math.abs(result.teleport.before-7.8)<.001&&Math.abs(result.teleport.after-12)<.001&&result.teleport.speed===0,'respawns cannot sweep a kinematic collider through other drivers');assert.ok(result.transformError<1e-12,'handoffs preserve the rendered robot rotation and height');assert.ok(result.curve.low>=0&&result.curve.high<=.1,'interpolation cannot overshoot collision endpoints');assert.deepEqual(errors,[]);
 console.log('PASS shared collision/fuel timeline, catches, releases, spawn/scoring visibility and bounded stop curves ERRORS []');
}finally{await browser.close();}
