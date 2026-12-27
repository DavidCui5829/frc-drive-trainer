// "CAD studio" renders of a robot on white: right side, left side, rear, iso.
// Used to compare in-sim materials against Onshape screenshots.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'9995';const tag=process.argv[4]||'';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,real])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,uiOff:true,net:false,realistic:real}));},[robot,process.env.REAL==='1']);
await page.addInitScript(([tg,dd])=>{window.__TGT=tg?JSON.parse(tg):null;window.__D=+dd||0;},[process.env.TGT||'',process.env.D||'']);
await page.addInitScript(([h,sl,t,nh])=>{window.__HOOD=+h;window.__SLIDE=+sl;window.__TUR=!!t;window.__NOHOOD=!!nh;},[process.env.HOOD||0,process.env.SLIDE??1,process.env.TURRET||'',process.env.NOHOOD||'']);
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||(window.__cadLoaded===true&&typeof robotUsesCad==='function'&&robotUsesCad(RP)))&&FMAP.ready&&(typeof LD==='undefined'||LD.done),null,{timeout:240000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
await page.addStyleTag({content:'#pausedTag,#toast,#bcast,.hud{display:none!important}'});
const views=process.env.VIEWS?JSON.parse(process.env.VIEWS):process.env.TOP?{warm:[0.9,0.85,-1.1],top:[0.001,1,0],side:[0,0.05,-1]}:process.env.TURRET?{tleft:[0,0.1,1],tright:[0,0.1,-1],tiso:[-0.9,0.7,1.0]}:{warm:[0.9,0.85,-1.1],right:[0,0.15,-1],left:[0,0.15,1],rear:[-1,0.12,0],front:[1,0.12,0],iso:[0.9,0.85,-1.1]};
for(const [nm,d] of Object.entries(views)){
  await page.evaluate(([d,studio])=>{const P=player;P.x=8.27;P.y=4.035;P.th=0;P.vx=P.vy=P.w=0;piecesOn=false;spawnBalls();rebuildBallMesh();
    RS.slide=+(window.__SLIDE??1);if(window.__NOHOOD){const h=__sim.playerMesh.userData.hood;if(h)h.visible=false;}RS.turret=0;if(RP.shot){RS.hoodDeg=RP.shot.hoodMin+(window.__HOOD||0)*(RP.shot.hoodMax-RP.shot.hoodMin);}window.__camHold=true;
    const pm=__sim.playerMesh;let sc=pm;while(sc.parent)sc=sc.parent;
    if(studio){sc.traverse(o=>{if(o.isLight)o.layers.enable(1);});pm.traverse(o=>o.layers.enable(1));sc.background=new THREE.Color(0xffffff);sc.fog=null;}
    const cam=__sim.camera;let t=fp(P.x,P.y,0.32),D=9;if(window.__TGT){const pm2=__sim.playerMesh;pm2.updateMatrixWorld(true);t=pm2.localToWorld(new THREE.Vector3(...window.__TGT));D=window.__D||3;}else if(window.__TUR){const pm2=__sim.playerMesh;pm2.updateMatrixWorld(true);t=pm2.localToWorld(new THREE.Vector3(-0.125,0.5,-0.2));D=4.2;}const L=Math.hypot(...d);cam.position.set(t.x+d[0]/L*D,t.y+d[1]/L*D,t.z+d[2]/L*D);cam.up.set(0,1,0);cam.lookAt(t);cam.fov=6.6;cam.near=1;cam.far=40;if(studio)cam.layers.set(1);cam.updateProjectionMatrix();},[d,process.env.STUDIO!=='0']);
  await page.waitForTimeout(700);await page.screenshot({path:dir+'/st_'+robot+tag+'_'+nm+'.png'});}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
