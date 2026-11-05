// Visual check after rebuilding a robot model: renders the robot on the field from six angles (four corners, front, back)
// and writes one contact sheet. With a second build folder it puts the old build (left) next to the new one (right) for
// every view, so anything the CAD pipeline cut, recoloured or flattened shows up at a glance.
//   node tests/robotcheck.mjs <dist> <robot> [old dist] [out.png]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor', import.meta.url).pathname;
const [dirA,rob='5829',dirB,outArg]=process.argv.slice(2);const OUT=outArg||path.resolve(dirA,'robotcheck_'+rob+'.png');
const VIEWS={'front-left':[[0.95,0.9,0.6],[0.2,0.25,0.2]],'front-right':[[0.95,-0.9,0.6],[0.2,-0.25,0.2]],'back-left':[[-0.95,0.9,0.6],[-0.2,0.25,0.2]],
  'back-right':[[-0.95,-0.9,0.6],[-0.2,-0.25,0.2]],front:[[1.25,0,0.75],[0.1,0,0.25]],back:[[-1.25,0,0.75],[-0.1,0,0.25]]};
const browser=await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
async function shots(dir){const p=await browser.newPage({viewport:{width:640,height:440}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await p.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'high',robot:r,uiOff:true}));},rob);
  await p.goto('file://'+path.resolve(dir)+'/index.html',{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>(window.__robotLoaded===true||(window.__cadLoaded===true&&typeof robotUsesCad==='function'&&robotUsesCad(RP)))&&FMAP.ready&&LD.done,null,{timeout:240000});
  await p.evaluate(()=>{closeMenu();startFromMenu('free');const P=player;P.x=8.27;P.y=4.03;P.th=0;P.vx=P.vy=P.w=0;piecesOn=false;spawnBalls();rebuildBallMesh();paused=true;window.__noDraw=true;});
  // Render full-quality frames explicitly; an ongoing SwiftShader loop can starve screenshot capture.
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await p.addStyleTag({content:'#hudToggle,.hud,#toast{display:none!important}'});const out=[];
  for(const [c,t] of Object.values(VIEWS)){await p.evaluate(([c,t])=>{const P=player;window.__camHold=true;const cam=__sim.camera;cam.position.copy(fp(P.x+c[0],P.y+c[1],c[2]));cam.lookAt(fp(P.x+t[0],P.y+t[1],t[2]));cam.fov=34;cam.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;renderMain();renderer.getContext().finish();},[c,t]);
    out.push(await p.screenshot({type:'png'}));}
  await p.close();return {out,errs};}
const A=await shots(dirA),B=dirB?await shots(dirB):null;
// contact sheet: one row per view, [old | new] or just [new]
const page=await browser.newPage({viewport:{width:dirB?1300:660,height:100}});const names=Object.keys(VIEWS);
const img=b=>'data:image/png;base64,'+b.toString('base64');
await page.setContent(`<body style="margin:0;background:#111;font:14px system-ui;color:#ddd">${names.map((n,i)=>`<div style="display:flex;gap:10px;padding:6px 10px">${B?`<figure style="margin:0"><img src="${img(B.out[i])}" width=640><figcaption>old · ${n}</figcaption></figure>`:''}<figure style="margin:0"><img src="${img(A.out[i])}" width=640><figcaption>${B?'new':rob} · ${n}</figcaption></figure></div>`).join('')}</body>`);
await page.screenshot({path:OUT,fullPage:true});await browser.close();
console.log('wrote',OUT,'ERRORS',JSON.stringify([...A.errs,...(B?B.errs:[])]));
