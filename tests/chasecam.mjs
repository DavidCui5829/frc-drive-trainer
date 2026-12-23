// Chase camera: always the same offset behind the robot (3 m back, 2.7 m up), never moving in or out by itself. Where the
// hub or the tower stands between the camera and the robot, that part of the field is left out of the picture whole (CUT, was a soft
// screen-door window along the camera-robot line) so the robot stays in view: the pixels around the robot must look
// much more like the robot with no field at all than like the field drawn solid. In the open nothing is cut.
// (pastHub: only the hub's net is between them; since 2026-12-22 it is netting, not a board, and still goes with the hub.)
//   node tests/chasecam.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 560 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low',arena:false}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FIELD3D&&LD.done,null,{timeout:200000});
await page.evaluate(()=>closeMenu());   // Enter now opens the Singleplayer hub; start driving directly

const R=await page.evaluate(async()=>{const P=player,out={};camMode='chase';camVoxBuild();
  const cam=()=>{const c=camera.position;return {x:c.x+L/2,y:W/2-c.z,z:c.y};};
  const place=(x,y)=>{P.x=x;P.y=y;P.th=0;P.vx=P.vy=P.w=0;window.__camHold=false;for(let i=0;i<30;i++)updateCamera(1/60);const c=cam();
    return {back:+(P.x-c.x).toFixed(2),z:+(c.z).toFixed(2),blocked:camClear(P.x,P.y,0.6,c.x,c.y,c.z)<0.999};};
  // the robot's patch on screen (64 px around its projected centre), drawn now
  const patch=()=>{renderer.render(scene,camera);const gl=renderer.getContext(),v=fp(P.x,P.y,0.3).project(camera),w=renderer.domElement.width,h=renderer.domElement.height;
    const px=Math.round((v.x+1)/2*w)-32,py=Math.round((v.y+1)/2*h)-32,buf=new Uint8Array(64*64*4);gl.readPixels(px,py,64,64,gl.RGBA,gl.UNSIGNED_BYTE,buf);return buf;};
  const diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return +(s/(a.length/4)/3).toFixed(1);};
  const see=(x,y)=>{const pose=place(x,y);window.__camHold=true;CUT.on.value=1;const cut=patch();CUT.on.value=0;const solid=patch();const others=[scene.getObjectByName('aprilTags'),...HUBLIGHTS.map(h=>h.grp)].filter(Boolean);FIELD3D.visible=false;others.forEach(o=>o.visible=false);const bare=patch();FIELD3D.visible=true;others.forEach(o=>o.visible=true);window.__camHold=false;
    return Object.assign(pose,{cutVsBare:diff(cut,bare),solidVsBare:diff(solid,bare)});};
  // backed up to the alliance wall: the camera stays just over the wall (at most 0.6 m past it) and higher, not behind the driver stations
  {const w=place(0.8,W/2),c=cam();out.atWall=Object.assign(w,{camX:+c.x.toFixed(2)});}
  out.open=see(2.5,1.4);out.behindHub=see(6.2,W/2);out.pastHub=see(7.4,W/2);
  // moving between them, the camera offset never changes (no easing in or out)
  const offs=[];for(const x of [2.5,4.0,5.5,6.2,6.8,7.4,8.0,6.2,2.5]){P.x=x;P.y=W/2;updateCamera(1/60);const c=cam();offs.push(+(P.x-c.x).toFixed(3),+c.z.toFixed(3));}
  out.offsets=[...new Set(offs)];
  /* a hidden structure goes down to the floor (its flanges lie on it: until 2026-12-23 white scraps and pale wedges stayed on the carpet), and no floor goes with it (the hall's showed black) */
  const floors=[],bx=new THREE.Box3();scene.updateMatrixWorld(true);scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh)return;for(let q=m;q;q=q.parent)if(q===playerMesh||q===defenderMesh||q===drillGroup||q===gateGroup||q===ghost)return;bx.setFromObject(m);if(bx.max.y<.005&&bx.max.x-bx.min.x>1)floors.push([].concat(m.material).every(x=>x.userData.onFloor));});
  out.floors={all:floors.length,kept:floors.filter(Boolean).length,down:cutBoxes().filter(b=>b[4]<1).every(b=>b[4]<0)};return out;});
await page.waitForTimeout(1500);await page.evaluate(()=>{player.x=6.2;player.y=W/2;});await page.waitForTimeout(1000);await page.screenshot({path:new URL('../dist/ux/1366x768_chase_hub.png',import.meta.url).pathname});
console.log(JSON.stringify(R));
const fixed=['open','behindHub','pastHub'].every(k=>R[k].back===3&&R[k].z===2.7)&&R.offsets.join()==='3,2.7';
const wall=R.atWall.camX>=-0.61&&R.atWall.z>2.7&&R.atWall.back>0.5;
const ok=fixed&&wall&&R.behindHub.blocked&&!R.open.blocked&&R.behindHub.cutVsBare<0.6*R.behindHub.solidVsBare&&R.pastHub.cutVsBare<0.6*R.pastHub.solidVsBare&&R.open.cutVsBare===R.open.solidVsBare&&R.floors.all>=6&&R.floors.kept===R.floors.all&&R.floors.down&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
