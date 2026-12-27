// pick what's under given pixels in the studio iso view (prints node, material, vertex colour)
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2]);const robot=process.argv[3];const pts=JSON.parse(process.argv[4]);const view=JSON.parse(process.argv[5]||'[0.9,0.85,-1.1]');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,uiOff:true,net:false}));},[robot]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
await page.evaluate(()=>{const P=player;P.x=8.27;P.y=4.035;P.th=0;RS.slide=1;RS.turret=0;window.__camHold=true;});
await page.waitForTimeout(500);
const out=await page.evaluate(([pts,d])=>{const P=player;const cam=__sim.camera;const t=fp(P.x,P.y,0.32);const L=Math.hypot(...d),D=9;cam.position.set(t.x+d[0]/L*D,t.y+d[1]/L*D,t.z+d[2]/L*D);cam.lookAt(t);cam.fov=6.6;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const pm=__sim.playerMesh;pm.updateMatrixWorld(true);const rc=new THREE.Raycaster();const res=[];
  for(const [x,y] of pts){rc.setFromCamera(new THREE.Vector2(x/1000*2-1,-(y/640*2-1)),cam);const hits=rc.intersectObject(pm,true).slice(0,3);
    res.push([x,y,hits.map(h=>{const o=h.object;let nm=[];let p=o;while(p&&p!==pm){nm.unshift(p.name);p=p.parent;}const ca=o.geometry.attributes.color;let col=null;if(ca&&h.face){col=[ca.getX(h.face.a),ca.getY(h.face.a),ca.getZ(h.face.a)].map(v=>+v.toFixed(2));}
      const lp=pm.worldToLocal(h.point.clone());return {path:nm.join('/'),mat:o.material.name||'',tr:!!o.material.transparent,col,mc:o.material.color?o.material.color.toArray().map(v=>+v.toFixed(2)):null,local:lp.toArray().map(v=>+v.toFixed(3))};})]);}
  return res;},[pts,view]);
console.log(JSON.stringify(out,null,1));await browser.close();
