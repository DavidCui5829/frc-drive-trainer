// The real snapshot renderer must keep loose fuel outside a predicted moving bumper without changing host state.
import assert from 'node:assert/strict';import path from 'node:path';import fs from 'node:fs';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:800,height:500}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',p2:{robot:'9995',alliance:'blue',station:3}}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});await page.evaluate(()=>startSplit('free'));await page.waitForFunction(()=>SPLIT.c[1].mesh,null,{timeout:120000});
 const result=await page.evaluate(()=>{paused=true;closeMenu();const A=SPLIT.c[0],B=SPLIT.c[1];A.netId=99;B.netId=1;for(const c of SPLIT.c)netInCtx(c,()=>{Object.assign(player,{x:7,y:4,th:0,vx:0,vy:0,w:0,tz:0,pitch:0,roll:0});resetMech();updateApp();});B.player.x=3;B.player.y=6;
  const base=snapBuild().base;SPLIT.client=true;ONL.role='client';ONL.me=99;ONL.rate=1;ONL.rtt=160;ONL.inT=new Map();const reports=[];
  for(const angle of [0,Math.PI/2,Math.PI,-.8]){balls=[];let maxPen=0,maxStep=0,last=null;const co=Math.cos(angle),si=Math.sin(angle);
   for(let i=0;i<90;i++){const t=2+i/60,px=6+i*.025,py=4,lead=.32,one=JSON.parse(JSON.stringify(base)),two=JSON.parse(JSON.stringify(base));one.st=t;two.st=t+1/30;one.n=two.n=2;
    const ra=one.rb.find(r=>r[0]===99),rb=two.rb.find(r=>r[0]===99);Object.assign(ra,{4:px,5:py,6:angle,24:0,25:0,26:0,31:1,32:0});Object.assign(rb,{4:px,5:py,6:angle,24:0,25:0,26:0,31:1,32:0});
    // This bumper is locally ahead of its matching buffered host pose; the input history agrees with that host pose.
    Object.assign(A.player,{x:px+co*lead,y:py+si*lead,th:angle,vx:co*1.5,vy:si*1.5,w:0});
    const now=performance.now(),h={x:px,y:py,th:angle,vx:0,vy:0,w:0};ONL.inT.set(1,now);ONL.ph=[{...h,t:now-1},{...h,t:now+1}];ONL.off=now-two.st*1000;
    const x=px+co*(A.player.hx+BALL_R),y=py+si*(A.player.hx+BALL_R),raw=Int16Array.from([Math.round(x*100),Math.round(y*100),8,1200,650,150]),ha=new Uint16Array(2),a={s:one,at:now-33,B:raw.slice(),H:ha},b={s:two,at:now,B:raw.slice(),H:ha.slice()},before=Array.from(raw);
    netDraw(a,b,.5,0,99,now,1/60,[a,b]);const r=circleVsBot(A.player,balls[0].x,balls[0].y,BALL_R);maxPen=Math.max(maxPen,r?.pen||0);if(last)maxStep=Math.max(maxStep,Math.hypot(balls[0].x-last[0],balls[0].y-last[1]));last=[balls[0].x,balls[0].y];
    if(!a.B.every((v,j)=>v===before[j])||!b.B.every((v,j)=>v===before[j]))throw Error('Authoritative snapshot mutated');
    if(Math.abs(balls[1].x-12)>1e-9||Math.abs(balls[1].y-6.5)>1e-9||Math.abs(balls[1].z-1.5)>1e-9)throw Error('Distant flight changed');
   }reports.push({angle,maxPen,maxStep});
  }
  // Snapshots straddling a respawn must not invent a bumper sweeping through fuel halfway across the field.
  const one=JSON.parse(JSON.stringify(base)),two=JSON.parse(JSON.stringify(base));one.st=10;two.st=10+1/30;one.n=two.n=2;
  const ra=one.rb.find(r=>r[0]===99),rb=two.rb.find(r=>r[0]===99);for(const r of [ra,rb])Object.assign(r,{5:4,6:0,24:0,25:0,26:0});ra[4]=7;rb[4]=12;
  const now=performance.now(),raw=Int16Array.from([1002,400,8,1200,650,150]),a={s:one,at:now-33,B:raw,H:new Uint16Array(2)},b={s:two,at:now,B:raw.slice(),H:new Uint16Array(2)};
  ONL.ph=[];openMenu();netDraw(a,b,.5,0,99,now,1/60,[a,b]);const respawnFuel=balls[0].x;closeMenu();
  return {reports,respawnFuel};
 });
 console.log(JSON.stringify(result));// at angle pi the bumper pins the fuel against the hub: there the foam squeezes 3 cm (PIN_SQ) as on the host; free fuel stays outside it
 for(const r of result.reports)assert.ok(r.maxPen<(Math.abs(r.angle-Math.PI)<1e-9?.0301:.012),'Moving local bumper must not swallow delayed loose fuel: '+JSON.stringify(r));assert.ok(Math.abs(result.respawnFuel-10.02)<.01,'A respawn cannot drag unrelated fuel across the field');assert.deepEqual(errors,[]);console.log('PASS multiplayer moving-bumper fuel contact, unchanged host snapshots and distant flight ERRORS []');
}finally{await browser.close();}
