// Loading work (2026-11-27): the driver station's tread plate texture (diamondPlate) used to blur its 768 bars one at a
// time, 1.6 s of frozen loading screen on the test machine. It now blurs one layer per pass.
// 1. Making the texture takes well under the old time.
// 2. Its normal map matches one made the old way (the reference drawing below) within a few levels of 255.
// 3. It still tiles: the normal map's left and right edges, and top and bottom, continue each other.
//                                                                              node tests/loadwork.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const ctx=await b.newContext({viewport:{width:1280,height:720}});
await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
  for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
  if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'}));});
const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
const r=await page.evaluate(()=>{
  // the page's texture, made again
  diamondPlate.T=null;let t=performance.now();const T=diamondPlate();const ms=performance.now()-t;
  const N=512,n=14,st=N/n,nm=T.normalMap.image.getContext('2d').getImageData(0,0,N,N).data;
  // the old way: each bar blurred on its own, then the same normal map formula (image data rounds to the nearest level)
  const H=document.createElement('canvas');H.width=H.height=N;const h=H.getContext('2d');h.fillStyle='#000';h.fillRect(0,0,N,N);
  const bar=(g,cx,cy,a)=>{g.save();g.translate(cx,cy);g.rotate(a);const w=st*0.74,th=st*0.2;g.beginPath();g.ellipse(0,0,w/2,th/2,0,0,Math.PI*2);g.fill();g.restore();};
  const cells=[];for(let iy=0;iy<n;iy++)for(let ix=0;ix<n;ix++)cells.push([ix*st+st/2,iy*st+st/2,((ix+iy)%2?1:-1)*Math.PI/4]);
  t=performance.now();
  for(const [blur,v] of [[4,90],[2,170],[0.8,255]]){h.filter='blur('+blur+'px)';h.fillStyle=`rgb(${v},${v},${v})`;
    for(const [cx,cy,a] of cells)for(const ox of [-N,0,N])for(const oy of [-N,0,N])if(cx+ox>-st&&cx+ox<N+st&&cy+oy>-st&&cy+oy<N+st)bar(h,cx+ox,cy+oy,a);}
  h.filter='none';const hd=h.getImageData(0,0,N,N).data,oldMs=performance.now()-t,   // (the readback included: an accelerated canvas does the blurs then)
  ht=(x,y)=>hd[(((y+N)%N)*N+((x+N)%N))*4]/255,k=3.2;
  let max=0,sum=0;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const q=(y*N+x)*4,dx=(ht(x+1,y)-ht(x-1,y))*k,dy=(ht(x,y+1)-ht(x,y-1))*k,l=Math.hypot(dx,dy,1);
    const ref=[(-dx/l*0.5+0.5)*255,(dy/l*0.5+0.5)*255,(1/l*0.5+0.5)*255];for(let c=0;c<3;c++){const d=Math.abs(Math.min(255,Math.max(0,Math.round(ref[c])))-nm[q+c]);max=Math.max(max,d);sum+=d;}}
  // tiling: neighbouring texels across the wrap differ no more than neighbours inside the tile do
  let edge=0,inner=0;for(let y=0;y<N;y++){edge=Math.max(edge,Math.abs(nm[(y*N)*4]-nm[(y*N+N-1)*4]));inner=Math.max(inner,Math.abs(nm[(y*N+N/2)*4]-nm[(y*N+N/2-1)*4]));}
  for(let x=0;x<N;x++){edge=Math.max(edge,Math.abs(nm[x*4+1]-nm[((N-1)*N+x)*4+1]));inner=Math.max(inner,Math.abs(nm[((N/2)*N+x)*4+1]-nm[((N/2-1)*N+x)*4+1]));}
  return {ms:+ms.toFixed(0),oldMs:+oldMs.toFixed(0),maxDiff:max,meanDiff:+(sum/(N*N*3)).toFixed(3),edge,inner};});
console.log('tread plate',JSON.stringify(r));
ok(r.ms<400&&r.ms*3<r.oldMs,'the tread plate texture is made in '+r.ms+' ms (the old way: '+r.oldMs+' ms)');
ok(r.maxDiff<=12&&r.meanDiff<1,'its normal map matches the old one (max '+r.maxDiff+', mean '+r.meanDiff+' of 255)');
ok(r.edge<=r.inner+8,'it still tiles (edge step '+r.edge+', inside '+r.inner+')');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS loading work: the tread plate texture is quick, unchanged and still tiles ERRORS []');process.exit(ck.length||errs.length?1:0);
