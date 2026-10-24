import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot='5829';s._v=3;s.field='rebuilt';s.uiOff=true;localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
const cam=async(tag)=>{await page.evaluate(()=>{window.__camHold=true;const P=__sim.player,cam=__sim.camera;const t=new THREE.Vector3(P.x-8.27,0.35,-(P.y-4.035));cam.position.set(t.x+0.3,t.y+0.5,t.z+2.4);cam.up.set(0,1,0);cam.lookAt(t);cam.fov=35;cam.updateProjectionMatrix();});await page.waitForTimeout(600);await page.screenshot({path:dir+'/hv_'+tag+'.png'});};
const info=()=>page.evaluate(()=>{const C=window.__comps||null;return {held:RS.held,slide:+RS.slide.toFixed(2),deploy:+RS.deploy.toFixed(2)};});
await page.evaluate(()=>{const P=player;let st={want:true,shoot:false};window.__st=st;window.__ap=()=>{RS.want=st.want;RS.shoot=st.shoot;RS.retract=false;return {lx:0,ly:0,rx:0};};
  P.x=2.6;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();for(let i=0;i<4000;i++)__sim.step();st.want=false;preloadFuel(24);for(let i=0;i<2000;i++)__sim.step();});
console.log('out',JSON.stringify(await info()));await cam('out');
await page.evaluate(()=>{__st.shoot=true;for(let i=0;i<4000*6;i++)__sim.step();});
console.log('after shoot 6s',JSON.stringify(await info()));await cam('shot');
// list the moving nodes and where they are
console.log(await page.evaluate(()=>{const out=[];__sim.playerMesh.traverse(o=>{if(/comp/.test(o.name||''))out.push(o.name+' x='+o.position.x.toFixed(3)+' rz='+o.rotation.z.toFixed(2));});return out.join(' | ');}));
console.log('ERRORS',JSON.stringify(errs));await browser.close();
