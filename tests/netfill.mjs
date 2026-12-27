// hopper net: fill the hopper (intake fully out) until it refuses fuel; report capacity, bulge, trench height rule; render it. A net held at its rim can bow up to a half circle over the shorter side of
// its opening and no further: 9995's rose 26 cm over a gap of 30 (owner, 2026-12-23: "stretches too far"), and it stays under a third of its gap now.   node tests/netfill.mjs <dist> [robot] [off]
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';const net=process.argv[4]!=='off';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,n])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,uiOff:true,net:n}));},[robot,net]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.keyboard.press('Enter');await page.waitForTimeout(300);
const r=await page.evaluate(()=>{const P=player;P.x=8.27;P.y=4.035;P.th=0;P.vx=P.vy=P.w=0;piecesOn=false;spawnBalls();
  RS.deploy=1;RS.slide=1;RS.want=true;RS.push=RP.push?RP.push.ext:0;let added=0,bulge=0;const up=()=>{const z=netZone();if(z)for(const q of netField(z))bulge=Math.max(bulge,q[2]-z.rim);};
  for(let k=0;k<200;k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};if(!hopAdd(o,(Math.random()-0.5)*0.4))break;balls.push(o);added++;for(let i=0;i<40;i++){stepHopper(0.004);if(i%5===0)up();}}
  for(let i=0;i<600;i++){stepHopper(0.004);if(i%5===0)up();}rebuildBallMesh();
  const z=netZone();return {card:+(((rspec(S.robot).find(q=>q[0]==='Capacity')||[])[1]||'').match(/\d+/)||[0])[0],gap:z&&+Math.min(z.x1-z.x0,z.y1-z.y0).toFixed(3),bulge:+bulge.toFixed(3),cap:RP.cap,base:RP._base&&RP._base.cap,added,held:RS.held,zone:z&&{x0:+z.x0.toFixed(3),x1:+z.x1.toFixed(3),rim:z.rim},fuelTop:+(RS.fuelTop||0).toFixed(3),netUp:!!RS.netUp,body:bodyHeight(),h:robotHeight(),trench:RB_TRENCH_CLEAR};});
/* the net never lies over the hood, at any angle (a turret: at any heading too): 5829's began behind its hood and ran over the front bar and the clear plates (2026-12-24) */
const over=await page.evaluate(()=>{const tur=RP.kind==='turret',C=playerMesh.userData.comps,node=tur?C.comp_0.node:hoodNode(playerMesh),keep=[RS.hood,RS.turret,RS.hoodDeg,RS.slide],v=new THREE.Vector3(),inv=new THREE.Matrix4(),sh=RP.shot;let n=0,front=-9;
  for(const sl of [0,1])for(const h of [0,.5,1])for(const t of tur?[0,1,2,3,4,5,6,7]:[0]){RS.slide=sl;RS.hood=h;RS.hoodDeg=sh.hoodMin+h*(sh.hoodMax-sh.hoodMin);if(tur)RS.turret=t*Math.PI/4;syncBotMesh(player,playerMesh);playerMesh.updateMatrixWorld(true);inv.copy(playerMesh.matrixWorld).invert();const z=netZone();if(!z)continue;
    node.traverse(m=>{if(!m.isMesh||m.userData.shadowProxy)return;const P=m.geometry.attributes.position,q=deqOf(P);for(let i=0;i<P.count;i+=2){v.set(P.getX(i)/q,P.getY(i)/q,P.getZ(i)/q).applyMatrix4(m.matrixWorld).applyMatrix4(inv);front=Math.max(front,v.x);if(v.x>z.x0&&v.x<z.x1&&-v.z>z.y0&&-v.z<z.y1)n++;}});}
  [RS.hood,RS.turret,RS.hoodDeg,RS.slide]=keep;syncBotMesh(player,playerMesh);return {points:n,hoodFront:+front.toFixed(3)};});
console.log(robot,'net',net,JSON.stringify(r),'hood under the net',JSON.stringify(over));
await page.keyboard.press('p');await page.addStyleTag({content:'#pausedTag,#toast,#bcast,.hud{display:none!important}'});
for(const [nm,d] of [['iso',[1.0,0.9,-1.1]],['side',[0,0.12,-1]]]){
  await page.evaluate(([d])=>{window.__camHold=true;const cam=__sim.camera;const t=fp(player.x+0.15,player.y,0.45);const L=Math.hypot(...d),D=4.2;cam.position.set(t.x+d[0]/L*D,t.y+d[1]/L*D,t.z+d[2]/L*D);cam.up.set(0,1,0);cam.lookAt(t);cam.fov=22;cam.updateProjectionMatrix();},[d]);
  await page.waitForTimeout(900);await page.screenshot({path:dir+`/net_${robot}_${nm}.png`});}
const ok=Math.abs(r.held-r.card)<=6&&!over.points&&(!net||over.hoodFront>-9&&r.gap&&r.bulge<=r.gap*(robot==='9995'?0.36:0.5));console.log(ok?'PASS':'FAIL',robot+': the card says '+r.card+', '+r.held+' go in'+(net?'; the net rises '+Math.round(r.bulge*100)+' cm over a gap of '+Math.round(r.gap*100)+' cm'+(over.points?'':' and lies clear of the hood'):', without the net')+(over.points?'; THE NET LIES OVER THE HOOD ('+over.points+' points)':''));
console.log('ERRORS',JSON.stringify(errs));await browser.close();if(!ok||errs.length)process.exitCode=1;
