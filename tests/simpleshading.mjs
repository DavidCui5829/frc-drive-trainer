// Simple shading (performance) for the robots and fuel: PBR materials draw with the Lambert shader, no scene environment map,
// every mesh outside the field has normals (or it draws black); the field the owner gave keeps its own flat-shaded PBR look
// (fieldPBR: sharp CAD edges, its own reflections), plain fuel balls without a texture, the arena crowd off by default, and no shader errors.
//   node tests/simpleshading.mjs [dist]
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,dir=path.resolve(process.argv[2]||new URL('../dist',import.meta.url).pathname);
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];
page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(/shader error|program not valid/i.test(m.text()))errs.push(m.text().slice(0,200));});
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
// an existing player whose saved settings still have the arena on: turned off once
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,arena:true}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.evaluate(()=>startFromMenu('free'));await page.waitForTimeout(3000);
const R=await page.evaluate(()=>{let noNormal=0,std=0,fieldN=0,fieldPbr=0;scene.traverse(o=>{if(o.isMesh&&!o.userData.fieldPBR&&o.geometry&&o.geometry.attributes.position&&!o.geometry.attributes.normal)noNormal++;if(o.isMesh&&o.userData.fieldPBR){fieldN++;const m=o.material;if(m&&m.isMeshStandardMaterial&&m.userData.pbr&&m.envMap)fieldPbr++;}const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms)if(m&&m.isMeshStandardMaterial)std++;});
  return {lambert:THREE.ShaderLib.physical.fragmentShader===THREE.ShaderChunk.meshlambert_frag&&THREE.ShaderLib.physical.vertexShader===THREE.ShaderChunk.meshlambert_vert,
    env:scene.environment,noNormal,std,ballMap:ballMesh.material.map,ballTris:(ballMesh.geometry.index?ballMesh.geometry.index.count:ballMesh.geometry.attributes.position.count)/3,arena:S.arena,arenaVisible:arena.visible,
    frames:frameN,fieldN,fieldPbr,carpet:!!(CARPET.material.userData.pbr)};});
await page.waitForTimeout(1500);const f2=await page.evaluate(()=>frameN);
console.log(JSON.stringify(R),'framesAdvanced',f2-R.frames);
const ok=R.lambert&&R.env==null&&R.noNormal===0&&R.std>0&&R.ballMap==null&&R.ballTris<=200&&R.arena===false&&R.arenaVisible===false&&f2>R.frames&&R.fieldN>=10&&R.fieldPbr>=R.fieldN-2&&R.carpet;
console.log('ERRORS',JSON.stringify(errs));console.log(ok&&!errs.length?'PASS':'FAIL');await browser.close();process.exit(ok&&!errs.length?0:1);
