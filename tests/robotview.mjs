// close-up renders of a robot (side + 3/4) for checking models, materials and mechanism poses
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'9995';const tag=process.argv[4]||'';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,real])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,uiOff:true,net:false,realistic:real}));},[robot,process.env.REAL==='1']);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>(window.__robotLoaded===true||(window.__cadLoaded===true&&typeof robotUsesCad==='function'&&robotUsesCad(RP)))&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(400);await page.addStyleTag({content:'#pausedTag,#toast{display:none!important}'});
for(const [nm,hood,view] of [['side_min',0,0],['side_max',1,0],['q34',0.5,1],['front',0,2]]){
  await page.evaluate(([hood,view])=>{const P=player;P.x=8.27;P.y=4.035;P.th=Math.PI/2;P.vx=P.vy=P.w=0;piecesOn=false;spawnBalls();rebuildBallMesh();
    if(RP.shot){RS.hoodDeg=RP.shot.hoodMin+hood*(RP.shot.hoodMax-RP.shot.hoodMin);RS.hood=hood;}RS.turret=0;window.__camHold=true;
    const cam=__sim.camera;const pm=__sim.playerMesh;pm.updateMatrixWorld(true);const hd=pm.userData.hood;const t=new THREE.Vector3();if(hd&&view<2)hd.getWorldPosition(t);else pm.getWorldPosition(t).add(new THREE.Vector3(0,0.32,0));const sc=view<2&&hd?0.45:1;const d=[[2.1,0.25,0],[1.5,0.9,1.5],[0,0.3,2.1]][view].map(v=>v*sc);cam.position.set(t.x+d[0],t.y+d[1],t.z+d[2]);cam.up.set(0,1,0);cam.lookAt(t);cam.fov=28;cam.updateProjectionMatrix();},[hood,view]);
  await page.waitForTimeout(900);await page.screenshot({path:dir+'/rv_'+robot+tag+'_'+nm+'.png'});}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
