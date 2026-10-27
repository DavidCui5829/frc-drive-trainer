// Chase camera: it keeps its fixed offset behind the robot, except that it never ends up inside or behind a solid part
// of the field (the hub's upper structure and the tower are 3 m tall, the camera 2.7 m): with the robot just past the
// hub (the old camera sat inside the hub's funnel, its view of the robot through the hub's wall), the camera comes in to
// in front of the hub; in the open it stays exactly at its offset; once the view is clear
// again it eases back out. Also times the field grid (built once) and the per-frame check.   node tests/chasecam.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 560 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low',arena:false}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FIELD3D&&LD.done,null,{timeout:200000});
await page.keyboard.press('Enter');
const R=await page.evaluate(()=>{const P=player,out={};camMode='chase';
  const t0=performance.now();camVoxBuild();out.buildMs=Math.round(performance.now()-t0);
  const cam=()=>{const c=camera.position;return {x:c.x+L/2,y:W/2-c.z,z:c.y};};
  const inSolid=(x,y,z)=>{const V=CAMVOX,i=Math.floor((x-V.x0)/V.R),j=Math.floor((y-V.y0)/V.R),k=Math.floor((z-V.z0)/V.R);return !!V.g[(k*V.ny+j)*V.nx+i];};
  const place=(x,y)=>{P.x=x;P.y=y;P.th=0;P.vx=P.vy=P.w=0;delete P.camF;for(let i=0;i<30;i++)updateCamera(1/60);const c=cam();
    return {x:+c.x.toFixed(2),z:+c.z.toFixed(2),solid:inSolid(c.x,c.y,c.z),clear:camClear(P.x,P.y,0.9,c.x,c.y,c.z)>=0.999,back:+(P.x-c.x).toFixed(2)};};
  out.open=place(2.5,1.4);                       // open field: exact offset (3 m back, 2.7 m up)
  out.pastHub=place(7.4,W/2);                    // the old camera spot (x 4.4, 2.7 m) is inside the hub's upper structure
  out.behindHub=place(6.2,W/2);                  // hub between camera and robot
  const old=(x,y)=>({solid:inSolid(x-3,y,2.7),clear:camClear(x,y,0.9,x-3,y,2.7)>=0.999});out.oldPastHub=old(7.4,W/2);out.oldBehindHub=old(6.2,W/2);
  // drive back into the open: snaps in fast, eases out (never jumps back out in one frame)
  P.x=7.4;P.y=W/2;delete P.camF;for(let i=0;i<30;i++)updateCamera(1/60);const fIn=P.camF;P.x=2.5;P.y=1.4;updateCamera(1/60);const f1=P.camF;for(let i=0;i<90;i++)updateCamera(1/60);
  out.ease={in:+fIn.toFixed(2),afterOneFrame:+f1.toFixed(2),after1_5s:+P.camF.toFixed(3)};
  const t1=performance.now();for(let i=0;i<2000;i++)camClear(7.4,W/2,0.9,4.4,W/2,2.7);out.checkUs=+((performance.now()-t1)/2000*1000).toFixed(1);
  P.x=7.4;P.y=W/2;delete P.camF;return out;});
await page.waitForTimeout(1500);await page.screenshot({path:new URL('../dist/ux/1366x768_chase_hub.png',import.meta.url).pathname});
console.log(JSON.stringify(R));
const ok=R.open.back===3&&R.open.z===2.7&&!R.open.solid&&R.open.clear&&!R.oldPastHub.clear&&!R.pastHub.solid&&R.pastHub.clear&&R.pastHub.back<3&&!R.behindHub.solid&&R.behindHub.clear&&
  R.ease.afterOneFrame<0.6&&R.ease.after1_5s>0.99&&R.checkUs<50&&R.buildMs<3000&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
