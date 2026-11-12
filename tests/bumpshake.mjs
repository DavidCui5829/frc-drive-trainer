// Crossing a bump: the robot tips over the crest once and smoothly. Balanced on its belly on the crest, its support used to flip
// between the front and the rear wheels every few ms (the pitch jumped +8 / -10 degrees many times: the robot shook).
//   node tests/bumpshake.mjs [dist]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||'dist');let bad=0;const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const ROB of ['5829','9995']){
const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3,askedName:true,autoMode:'off',alliance:'blue'}));},ROB);
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
const R=(await page.evaluate(()=>{startFromMenu('free');closeMenu();window.__noDraw=1;piecesOn=false;balls=[];rebuildBallMesh();const P=player;
  let by=0;for(let y=0.5;y<W/2;y+=0.05)if(bumpAt(4.6,y)>0.1){by=y;break;}let y0=by;for(let y=by;y<W/2;y+=0.05)if(bumpAt(4.6,y)>0.1)y0=y;const yc=(by+y0)/2;
  P.x=2.6;P.y=yc;P.th=0;P.vx=P.vy=P.w=0;window.__ap=()=>({lx:0,ly:-1,rx:0});const rows=[];
  for(let i=0;i<4000*3.2;i++){__sim.step();if(i%8===0)rows.push([+(i/4000).toFixed(3),+P.x.toFixed(4),+P.y.toFixed(4),+(P.tz||0).toFixed(4),+((P.pitch||0)*57.3).toFixed(2),+((P.roll||0)*57.3).toFixed(2),+P.vx.toFixed(3),+P.vy.toFixed(3),+(P.w||0).toFixed(3),(P.N||[]).map(n=>Math.round(n))+'',+(P.bodyN||0).toFixed(0)]);}
  // oscillation: sign changes in d(pitch)/dt and in vy, w over the run on the bump
  const on=rows.filter(r=>r[1]>3.6&&r[1]<5.6);let sp=0,sw=0,svy=0,maxdp=0;for(let k=2;k<on.length;k++){const d1=on[k][4]-on[k-1][4],d0=on[k-1][4]-on[k-2][4];if(d1*d0<0&&Math.abs(d1)>0.05)sp++;maxdp=Math.max(maxdp,Math.abs(d1));if(on[k][8]*on[k-1][8]<0&&Math.abs(on[k][8])>0.02)sw++;if(on[k][7]*on[k-1][7]<0&&Math.abs(on[k][7])>0.02)svy++;}
  let rev=0,dir=0,ext=on.length?on[0][4]:0;for(const r of on){const p=r[4];if(dir>=0&&p<ext-0.5){if(dir>0){rev++;(window.__revAt=window.__revAt||[]).push([r[1],ext,p]);}dir=-1;ext=p;}else if(dir<=0&&p>ext+0.5){if(dir<0){rev++;(window.__revAt=window.__revAt||[]).push([r[1],ext,p]);}dir=1;ext=p;}else ext=dir>0?Math.max(ext,p):dir<0?Math.min(ext,p):ext;}
  return {yc:+yc.toFixed(2),n:on.length,pitchFlips:sp,maxDpitchDeg:+maxdp.toFixed(2),wFlips:sw,vyFlips:svy,maxW:Math.max(...on.map(r=>Math.abs(r[8]))),maxVy:Math.max(...on.map(r=>Math.abs(r[7]))),rev,revAt:window.__revAt,trace:on.filter((r,k)=>k%4===0).map(r=>[r[1],r[4],(r[9]||'').split(',').map(Number).filter(Boolean).length,r[10]])};}));
  const ok=R.n>100&&R.maxDpitchDeg<3&&R.rev<=2&&R.maxW<0.2&&!errs.length;if(!ok)bad++;const tr=R.trace;delete R.trace;console.log(ok?'ok  ':'FAIL',ROB,JSON.stringify(R),errs.join(';'));if(process.env.TRACE)console.log(JSON.stringify(tr));await page.close();}
console.log(bad?'FAIL':'PASS','ERRORS []');await browser.close();process.exit(bad?1:0);
