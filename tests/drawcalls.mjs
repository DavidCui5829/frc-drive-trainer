// Static driver-station props are merged into a few draw calls (mergeStatic). Guards the saving and what must survive it:
// the same triangles, the live laptop dashboards as their own textured meshes, the see-through cut on every merged material.
import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||'dist');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1000,height:640}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
const R=await page.evaluate(()=>{startFromMenu('match');closeMenu();CDOWN.t=0;let calls=0,tris=0;
  scene.traverse(o=>{if(!o.isMesh||!o.visible||!(o.layers.mask&1))return;   /* the picture's meshes: not the shadow-only copies (layer 5, drawn into the shadow map only) */for(let p=o;p;p=p.parent)if(!p.visible)return;const g=o.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3;calls+=Array.isArray(o.material)?o.material.length:1;tris+=n*(o.isInstancedMesh?o.count:1);});
  const merged=[],screens=new Set(Object.values(DSP.dash));let screensSeen=0;dsGroups.props.traverse(o=>{if(o.name==='merged')merged.push(o);if(o.isMesh&&screens.has(o.material.map))screensSeen++;});
  let fieldTris=0;FIELD3D.traverse(o=>{if(o.isMesh)fieldTris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  const hubLightTris=HUBLIGHTS.flatMap(h=>h.panels).reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0);
  return {calls,tris:Math.round(tris),fieldTris,hubLightTris,merged:merged.length,mergedCut:merged.every(o=>CUT_DONE.has(o.material)),screens:screens.size,screensSeen,dsCalls:(()=>{let n=0;dsGroups.props.traverse(o=>{if(o.isMesh)n++;});return n;})()};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
// The field CAD and the light overlay derived from it have their own geometry budget.
const sceneTris=R.tris-R.fieldTris-R.hubLightTris;
const ok=R.calls<=300&&Math.abs(sceneTris-299869)<=36&&   // 2026-12-23: 6912 fewer (the driver stations' made-up cables), 128 fewer (the hidden sides of the AprilTags), 1272 more (signs and lamps as on the real field)
  
  R.merged>0&&R.mergedCut&&R.screens===6&&R.screensSeen===6&&R.dsCalls<=60&&!errs.length;
console.log(ok?`PASS merged driver-station props: ${R.calls} draw calls (was 418), ${sceneTris} triangles outside field CAD and hub lights, 6 live dashboards kept, see-through cut on every merged mesh`:'FAIL');
await browser.close();process.exit(ok?0:1);
