// Exercise the UI gate with the actual built editor, GLTF loader and pose-comparison worker.
// The synthetic moved export is an explicit test fixture, not a claim about full mechanism extension.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist'),ORIGIN=SITE.origin;   // the build given (dist), on a free local port
const here=path.dirname(fileURLToPath(import.meta.url));
const vendor=path.join(here,'vendor');
const source=path.resolve(here,'../cad/drivebase/mk5n_drivebase.glb');
const out=path.resolve(here,'../dist/ui-review');fs.mkdirSync(out,{recursive:true});
const libs=['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','GLTFExporter.js','meshopt_simplifier.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
page.setDefaultTimeout(240000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/*',route=>{
 const url=route.request().url(),name=url.split('/').pop();
 if(libs.includes(name))return route.fulfill({path:path.join(vendor,name),contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript'});
 if(url.startsWith(ORIGIN)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
 return route.abort();
});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false,askedName:true,driverName:'Driver'})));
const gated=()=>page.locator('.builder-mechanism-fields').evaluate(element=>element.disabled&&element.inert);
try{
 await page.goto(ORIGIN,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:200000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;nav('rimport',false);});
 assert.equal(await page.locator('#riTitle').textContent(),'Robot Builder');
 assert.match(await page.locator('#builderIntake').textContent(),/Stowed GLB[\s\S]*Fully extended GLB/);
 await page.locator('#builderTeamNumber').fill('5829');
 await page.locator('#builderRobotName').fill('Integration fixture');
 await page.setInputFiles('#builderStowedFile',source);
 await page.waitForFunction(()=>RI_EDITOR.step===0&&RI_EDITOR.src&&!RI_EDITOR.busy&&document.getElementById('builderStowedStatus').textContent.startsWith('Loaded:'),null,{timeout:240000});
 await page.evaluate(()=>{window.__gateRestSource=RI_EDITOR.src;window.__gateRestUUID=RI_EDITOR.src.base.uuid;});
 assert.ok(await page.locator('#riNext').isDisabled(),'Actual intake keeps Next locked until both poses compare');
 await page.locator('#riSteps [data-i="2"]').evaluate(button=>button.click());
 assert.equal(await page.evaluate(()=>RI_EDITOR.step),0,'Premature mechanism navigation stays at intake');
 assert.ok(await page.locator('#builderExtendedUpload').isEnabled(),'Extended upload remains available');
 const sourceState=()=>page.evaluate(()=>({identity:RI_EDITOR.src===__gateRestSource,uuid:RI_EDITOR.src.base.uuid===__gateRestUUID}));
 await page.setInputFiles('#builderExtendedFile',{name:'invalid.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid binary glb')});
 await page.waitForFunction(()=>!document.getElementById('builderExtendedUpload').disabled);
 assert.ok(await page.locator('#riNext').isDisabled(),'Actual parser failure keeps Next locked');
 assert.match(await page.locator('#builderExtendedStatus').textContent(),/JSON|glTF|GLB|Unexpected|unsupported|token|character/i);
 await page.screenshot({path:path.join(out,'builder-locked-desktop.png')});
 await page.addScriptTag({path:path.join(vendor,'GLTFExporter.js')});
 const exported=await page.evaluate(async b64=>{
   const bytes=Uint8Array.from(atob(b64),character=>character.charCodeAt(0));
   const root=await __ri.parseGLB(new File([bytes],'mk5n_drivebase.glb'));root.updateMatrixWorld(true);
   const node=name=>{let found=null;root.traverse(item=>{if(!found&&item.name.replace(/_/g,' ')===name)found=item;});return found;};
   const turn=node('SDS MK5n <2>'),slide=node('SDS MK5n <3>');
   if(!turn||!slide)throw Error('Expected MK5n test modules not found');
   const center=new THREE.Box3().setFromObject(turn).getCenter(new THREE.Vector3());
   const moveWorld=(item,world)=>{
     const parent=item.parent.matrixWorld;
     const local=new THREE.Matrix4().copy(parent).invert().multiply(world).multiply(parent).multiply(item.matrix);
     local.decompose(item.position,item.quaternion,item.scale);item.updateMatrixWorld(true);
   };
   moveWorld(turn,new THREE.Matrix4().makeTranslation(center.x,center.y,center.z).multiply(new THREE.Matrix4().makeRotationZ(40*Math.PI/180)).multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z)));
   moveWorld(slide,new THREE.Matrix4().makeTranslation(.12,0,0));
   const buffer=await new Promise(resolve=>new THREE.GLTFExporter().parse(root,resolve,{binary:true}));
   window.__gateExtendedFile=new File([buffer],'mk5n_fully_extended_test.glb',{type:'model/gltf-binary',lastModified:123456});
   const input=document.getElementById('builderExtendedFile'),transfer=new DataTransfer();transfer.items.add(__gateExtendedFile);input.files=transfer.files;
   const start=performance.now();await input.onchange();
   return {bytes:buffer.byteLength,comparisonMs:performance.now()-start};
 },fs.readFileSync(source).toString('base64'));
 assert.ok(await page.locator('#riNext').isEnabled(),'Actual successful comparison unlocks Next');
 await page.locator('#riNext').click();
 assert.equal(await page.evaluate(()=>RI_EDITOR.step),1,'Native Next opens orientation after valid intake');
 await page.evaluate(()=>__ri.go(2));
 assert.equal(await gated(),false,'Actual pose worker successful comparison unlocks settings');
 assert.deepEqual(await sourceState(),{identity:true,uuid:true},'Retracted source and base geometry retained');
 const mechanisms=await page.evaluate(()=>RI_EDITOR.mechs.filter(mechanism=>mechanism.pose).map(mechanism=>({type:mechanism.type,travel:mechanism.travel,triangles:mechanism.sel.reduce((sum,selection)=>sum+selection.tris.length,0)})));
 assert.equal(mechanisms.length,2,'Real comparison finds both moved module mechanisms');
 assert.ok(mechanisms.some(mechanism=>mechanism.type==='turret'),'Turned module recognized');
 assert.ok(mechanisms.some(mechanism=>Math.abs(mechanism.travel-.12)<.002),'Linear travel recognized');
 assert.ok(mechanisms.every(mechanism=>mechanism.triangles>1000),'Actual robot triangles selected');
 assert.ok(await page.locator('#riPanel [data-piv]').first().isEnabled(),'Actual origin field unlocked');
 assert.ok(await page.locator('#riPanel [data-travel]').first().isEnabled(),'Actual travel field unlocked');
 assert.ok(await page.locator('#riPanel [data-act]').first().isEnabled(),'Actual part selector unlocked');
 await page.evaluate(()=>__ri.go(0));
 assert.match(await page.locator('#builderExtendedStatus').textContent(),/Compared:/);
 // Re-upload the exact CAD with a new File identity: original addPose deduplicates poseFiles metadata.
 await page.evaluate(async()=>{
   const previous=__gateExtendedFile,newFile=new File([await previous.arrayBuffer()],previous.name,{type:previous.type,lastModified:previous.lastModified});
   const transfer=new DataTransfer();transfer.items.add(newFile);const input=document.getElementById('builderExtendedFile');input.files=transfer.files;await input.onchange();
 });
 assert.ok(await page.locator('#riNext').isEnabled(),'Actual deduplicated repeat upload remains ready');
 await page.evaluate(()=>__ri.go(2));
 assert.equal(await gated(),false,'Actual deduplicated repeat upload remains unlocked');
 assert.equal(await page.evaluate(()=>RI_EDITOR.poseFiles.length),1,'Original metadata deduplication preserved');
 await page.evaluate(()=>__ri.go(0));
 for(const [width,height,label] of [[1440,960,'desktop'],[390,844,'mobile']]){
   await page.setViewportSize({width,height});
   await page.screenshot({path:path.join(out,`builder-extended-${label}.png`)});
   assert.ok(await page.locator('#builderExtendedUpload').isVisible(),label+' extended upload visible');
   const fit=await page.locator('#scr-rimport').evaluate(element=>({width:element.scrollWidth,client:element.clientWidth,rect:element.getBoundingClientRect().toJSON(),vw:innerWidth,vh:innerHeight}));
   assert.ok(fit.width<=fit.client+2&&fit.rect.right<=fit.vw+2&&fit.rect.bottom<=fit.vh+2,label+' builder shell fits viewport');
 }
 assert.deepEqual(errors,[],'No browser exceptions');
 console.log('BUILDER INTEGRATED VERIFIED '+JSON.stringify({exported,mechanisms,viewports:2,originalRetractedModel:true,fullyExtended:'uploader-declared; test fixture moves two known modules'}));
}finally{await browser.close();}
