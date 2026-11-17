// A/B the actual shadow passes, with identical visible CAD, camera, fuel and map resolution. This is a software-GPU
// measurement in CI, not a promise about laptop FPS or network RTT. Run with CHROME_PATH when using system Chromium.
import assert from 'node:assert/strict';import path from 'node:path';import fs from 'node:fs/promises';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';
const site=await serveSite(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];await fs.mkdir('work',{recursive:true});
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const p=await browser.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
  if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith(site.origin)||/^(blob|data):/.test(u)?r.continue():r.abort();});
 await p.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,gfx:'medium',quality:'low',shadows:true,arena:false,autoMode:'drive'}));});
 await p.goto(site.origin);await p.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 await p.evaluate(()=>{startFromMenu('free');closeMenu();paused=true;CDOWN.t=0;Object.assign(player,{x:6.5,y:2.4,th:0});RS.deploy=RS.slide=RS.slapT=1;syncBotMesh(player,playerMesh);renderer.setSize(960,540);renderer.setPixelRatio(1);camera.aspect=960/540;camera.updateProjectionMatrix();});
 const results=[];
 for(const style of ['block','detailed','block','detailed','block','detailed']){
  results.push(await p.evaluate(style=>{S.robotShadow=style;refreshRobotShadows();camera.position.copy(fp(player.x-2.5,player.y-2.8,2.6));camera.lookAt(fp(player.x,player.y,.18));camera.updateMatrixWorld();fuelView(camera);
   const gl=renderer.getContext(),sample=[];renderer.info.autoReset=false;let info;
   for(let i=0;i<12;i++){renderer.info.reset();renderer.shadowMap.needsUpdate=true;gl.finish();const start=performance.now();renderer.render(scene,camera);gl.finish();const elapsed=performance.now()-start;if(i>=4)sample.push(elapsed);info={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
   let block=0,detail=0,badLayer=0,visibleTriangles=0;function walk(n,on=true){on=on&&n.visible;if(on&&n.isMesh){const g=n.geometry,nt=(g.index?g.index.count:g.attributes.position.count)/3*(n.isInstancedMesh?n.count:1);if(n.layers.mask&1)visibleTriangles+=nt;if(n.userData.shadowProxy){if(n.userData.shadowKind==='block')block++;else detail++;if(n.layers.mask!==(1<<FUEL_SHADOW_LAYER))badLayer++;}}for(const c of n.children)walk(c,on);}walk(scene);
   renderer.info.autoReset=true;const capture=renderer.domElement.toDataURL('image/png');return {style,ms:sample,info,block,detail,badLayer,visibleTriangles,capture};},style));
  const capture=results.at(-1).capture;delete results.at(-1).capture;if(results.length<=2)await fs.writeFile('work/robot-shadows-'+style+'.png',Buffer.from(capture.split(',')[1],'base64'));
 }
 const group=style=>{const rows=results.filter(r=>r.style===style),values=rows.flatMap(r=>r.ms).sort((a,b)=>a-b);return {medianMs:values[Math.floor(values.length/2)],p95Ms:values[Math.floor(values.length*.95)],...rows[0].info,blocks:rows[0].block,details:rows[0].detail,visibleTriangles:rows[0].visibleTriangles};};
 const report={browser:browser.version(),device:'Chromium SwiftShader, synchronous GPU completion, 960×540',block:group('block'),detailed:group('detailed'),runs:results};
 await fs.writeFile('work/robot-shadow-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({block:report.block,detailed:report.detailed}));
 assert.ok(results.every(r=>r.badLayer===0));assert.equal(report.block.visibleTriangles,report.detailed.visibleTriangles,'visible robot/fuel detail is unchanged');assert.ok(report.block.blocks>0&&report.block.details===0);assert.ok(report.detailed.details>0&&report.detailed.blocks===0);
 assert.ok(report.block.triangles<report.detailed.triangles,'solid blocks reduce real shadow-pass geometry');assert.ok(report.block.calls<report.detailed.calls,'solid blocks reduce shadow draw submissions');assert.deepEqual(errors,[]);
 console.log('PASS solid block robot shadows, hidden shadow-only layer, preserved visible detail, fewer triangles and draw calls ERRORS []');
}finally{await browser.close();await site.close();}
