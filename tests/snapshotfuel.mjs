// Exercise the real client/replay drawing path with noisy host snapshots, robot-held fuel and fast flight.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:480,height:300}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',askedName:true,quality:'low',p2:{robot:'9995',alliance:'red',station:1}}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.evaluate(()=>{startSplit('free');paused=true;});await page.waitForFunction(()=>SPLIT&&SPLIT.c[1].mesh);
  const result=await page.evaluate(()=>{
    SPLIT.c.forEach((c,i)=>c.netId=i);openMenu();const base=snapBuild().base,span=xs=>Math.max(...xs)-Math.min(...xs),shown=[],held=[],raw=[];let flightError=0;
    const frame=t=>{const noise=Math.floor(t*30)%2,B=new Int16Array([800+noise,400,8,10+noise,20,40,Math.round((1+8*t)*100),200,100]);return {s:{...base,st:t,n:3},B,H:new Uint16Array([0,2,0]),at:t*1000};};
    for(let i=0;i<360;i++){const t=i/120,lo=Math.floor(t*30)/30,a=frame(lo),b=frame(lo+1/30),u=(t-lo)*30;netDraw(a,b,u,0,0,t*1000,1/120,[a,b]);
      if(i>120){shown.push(balls[0].x);held.push(balls[1].hx);raw.push((a.B[0]+(b.B[0]-a.B[0])*u)/100);}
      flightError=Math.max(flightError,Math.abs(balls[2].x-(a.B[6]+(b.B[6]-a.B[6])*u)/100));
    }
    const a=frame(3),b=frame(3+1/30);b.H[0]=2;b.B.set([14,22,42],0);netDraw(a,b,1,0,0,3034,1/120,[a,b]);const catchExact=balls[0].hx===.14&&balls[0].own===SPLIT.c[1].RS;
    const seek=frame(1);seek.B[0]=810;netDraw(seek,seek,1,0,0,3050,1/120,[seek]);const seekExact=balls[0].x===8.1;
    return {worldJitter:span(shown),heldJitter:span(held),rawJitter:span(raw),flightError,catchExact,seekExact};
  });
  assert.ok(result.worldJitter<result.rawJitter*.4&&result.heldJitter<result.rawJitter*.4,JSON.stringify(result));
  assert.ok(result.flightError<1e-8&&result.catchExact&&result.seekExact,JSON.stringify(result));assert.deepEqual(errors,[]);
  console.log(JSON.stringify(result));console.log('PASS client/replay snapshot fuel jitter, flight, catches and seeking ERRORS []');
}finally{await browser.close();}
