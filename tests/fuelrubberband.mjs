// Host fuel snapshots must not be projected through a collision and then pulled back by the next packet.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:480,height:300}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.evaluate(()=>{startSplit('free');paused=true;});await page.waitForFunction(()=>SPLIT&&SPLIT.c[1].mesh);
  const result=await page.evaluate(()=>{
    SPLIT.c.forEach((c,i)=>c.netId=i);openMenu();const base=snapBuild().base;
    const frame=t=>({s:{...base,st:t,n:3},at:t*1000,H:new Uint16Array(3),B:new Int16Array([
      Math.round((8-Math.abs(t-.5)*4)*100),400,8,
      Math.round((9-Math.abs(t-.5)*6)*100),200,100,
      Math.round((1+8*t)*100),100,100])});
    let error=0,overshoot=0,flightError=0,maxStep=0,prior=null;
    for(let i=0;i<120;i++){const t=i/120,lo=Math.floor(t*30)/30,a=frame(lo),b=frame(lo+1/30),u=(t-lo)*30;
      // Variable latency compensation up to 250 ms used to turn a single host bounce into repeated reversals.
      netDraw(a,b,u,i%9<4?.25:.12,0,t*1000,1/120,[a,b]);
      for(let k=0;k<2;k++){const expected=(a.B[k*3]+(b.B[k*3]-a.B[k*3])*u)/100;error=Math.max(error,Math.abs(balls[k].x-expected));}
      overshoot=Math.max(overshoot,balls[0].x-8,balls[1].x-9);
      flightError=Math.max(flightError,Math.abs(balls[2].x-(a.B[6]+(b.B[6]-a.B[6])*u)/100));
      if(prior!=null)maxStep=Math.max(maxStep,Math.abs(balls[0].x-prior));prior=balls[0].x;
    }
    const a=frame(1),b=frame(1+1/30);b.H[0]=2;b.B.set([14,22,42],0);netDraw(a,b,1,.25,0,1040,.008,[a,b]);
    const catchExact=balls[0].own===SPLIT.c[1].RS&&balls[0].hx===.14;
    const seek=frame(.1);netDraw(seek,seek,1,0,0,1050,.008,[seek]);const seekExact=balls[0].x===seek.B[0]/100;
    return {error,overshoot,flightError,maxStep,catchExact,seekExact};
  });
  console.log(JSON.stringify(result));assert.ok(result.error<.02&&result.overshoot<.001,'fuel must follow buffered host collisions');
  assert.ok(result.maxStep<.05&&result.flightError<1e-8&&result.catchExact&&result.seekExact);assert.deepEqual(errors,[]);
  console.log('PASS fuel collision reversals, variable relay delay, flight, catches and replay seek ERRORS []');
}finally{await browser.close();}
