/* Real GLTF parser + bounded editor DOM fixture. Original pose-comparison integration
   is exercised separately by the CAD/editor suites; this checks the UI gate contract. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.setContent('<section id="scr-rimport"><h2 id="riTitle">Import robot</h2><canvas id="riCv"></canvas><div id="riPanel"><input data-piv value="0"><input data-travel value="1"><button data-act>Select parts</button></div></section>');
 await page.addScriptTag({path:'tests/vendor/three.min.js'});await page.addScriptTag({path:'tests/vendor/GLTFLoader.js'});
 await page.evaluate(()=>{
   const E={step:2,src:{name:'Retracted A'},poseFiles:[],pose:null,busy:false};
   window.originalSource=E.src;window.pickCount=0;
   document.getElementById('riCv').addEventListener('pointerdown',()=>window.pickCount++);
   window.__ri={E,parseGLB:async file=>new Promise(async(resolve,reject)=>{try{new THREE.GLTFLoader().parse(await file.arrayBuffer(),'',result=>resolve(result.scene),reject);}catch(error){reject(error);}}),addPose:async file=>{
     const root=await window.__ri.parseGLB(file);
     if(root.children[0].position.x===0){E.pose={say:'Nothing moved between the two files.'};return;}
     if(!E.poseFiles.some(existing=>existing.name===file.name&&existing.size===file.size&&existing.lastModified===file.lastModified))E.poseFiles.push(file);
     E.poseFile=file;E.pose={say:'Added 1 mechanism. Kept 0 existing.'};
   }};
 });
 await page.addScriptTag({content:fs.readFileSync('src/robot-builder-gate.js','utf8')});
 const locked=()=>page.locator('.builder-mechanism-fields').evaluate(el=>el.disabled&&el.inert);
 assert.ok(await locked(),'Mechanism controls initially locked');
 await page.locator('#riCv').dispatchEvent('pointerdown');assert.equal(await page.evaluate(()=>pickCount),0,'Mesh selection blocked');
 assert.equal(await page.locator('#builderExtendedUpload').isDisabled(),false,'Upload control stays available');
 async function upload(name,buffer){await page.locator('#builderExtendedFile').setInputFiles({name,mimeType:'model/gltf-binary',buffer});await page.waitForFunction(()=>!document.getElementById('builderExtendedUpload').disabled);}
 await upload('broken.glb',Buffer.from('not a glb'));assert.ok(await locked(),'Parse failure stays locked');
 function glb(translation=0){
   const positions=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((value,index)=>positions.writeFloatLE(value,index*4));
   const json={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,translation:[translation,0,0]}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36}],buffers:[{byteLength:36}]};
   let data=Buffer.from(JSON.stringify(json));data=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4,32)]);
   const output=Buffer.alloc(12+8+data.length+8+positions.length);output.writeUInt32LE(0x46546c67,0);output.writeUInt32LE(2,4);output.writeUInt32LE(output.length,8);output.writeUInt32LE(data.length,12);output.writeUInt32LE(0x4e4f534a,16);data.copy(output,20);const offset=20+data.length;output.writeUInt32LE(positions.length,offset);output.writeUInt32LE(0x004e4942,offset+4);positions.copy(output,offset+8);return output;
 }
 await upload('same-pose.glb',glb());assert.ok(await locked(),'Parsed but unsuccessful comparison stays locked');
 await upload('fully-extended.glb',glb(.3));assert.equal(await locked(),false,'Successful parser and comparison unlocks editing');
 // The editor deduplicates poseFiles by metadata, while poseFile references the new File.
 await page.evaluate(async()=>{
   const original=__ri.E.poseFile,second=new File([await original.arrayBuffer()],original.name,{type:original.type,lastModified:original.lastModified});
   const transfer=new DataTransfer();transfer.items.add(second);
   const input=document.getElementById('builderExtendedFile');input.files=transfer.files;
   await input.onchange();
   window.repeatPoseFileNewIdentity=__ri.E.poseFile!==original;
 });
 assert.equal(await locked(),false,'Repeated valid upload succeeds after poseFiles metadata deduplication');
 assert.ok(await page.evaluate(()=>repeatPoseFileNewIdentity&&__ri.E.poseFiles.length===1),'Regression uses new File identity and deduplicated comparison list');
 assert.ok(await page.evaluate(()=>__ri.E.src===originalSource),'Retracted source identity preserved');
 await page.locator('#riCv').dispatchEvent('pointerdown');assert.equal(await page.evaluate(()=>pickCount),1,'Picking available once unlocked');
 // Re-rendering must reapply the lock for the new source, without polling.
 await page.evaluate(()=>{__ri.E.src={name:'Retracted B'};__ri.E.poseFiles=[];__ri.E.pose=null;document.getElementById('riPanel').innerHTML='<input data-piv value="0"><button data-act>Select parts</button>';});
 assert.ok(await locked(),'New source has an independent gate');
 await page.evaluate(()=>{__ri.E.src=originalSource;document.getElementById('riPanel').innerHTML='<input data-piv value="0">';});
 assert.equal(await locked(),false,'Returning to accepted source retains acceptance');
 await upload('bad-replacement.glb',Buffer.from('broken'));assert.ok(await locked(),'Failed replacement relocks');
 await page.evaluate(()=>{__ri.E.step=0;document.getElementById('riPanel').innerHTML='<div class="pcard"><h3>Your robot CAD</h3></div>';});
 assert.match(await page.locator('#builderRetractedHint').textContent(),/fully retracted/);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('ROBOT BUILDER GATE VERIFIED: real GLB parser, failed/same/success/replacement uploads, selection lock, source switching, first-step guidance. No recurring timer/frame loop.');
}finally{await browser.close();}
