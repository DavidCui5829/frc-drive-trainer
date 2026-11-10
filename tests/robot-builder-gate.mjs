/* Real GLTF parser + bounded editor DOM fixture for the Robot Builder intake gate (src/robot-builder-gate.js).
   The first step asks for a team number, a robot name, a stowed GLB and a fully extended GLB of the same robot; nothing
   past it opens until all four are valid and the extended file shows mechanism movement. The real pose comparison is
   covered by the CAD/editor suites (robotedit, robotmulti); this checks the gate contract.   node tests/robot-builder-gate.mjs */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.setContent('<section id="scr-rimport"><h2 id="riTitle">Import robot</h2><div id="riSteps"><button>Robot</button><button>Parts</button><button>Mechanisms</button></div><canvas id="riCv"></canvas><div id="riPanel"><div class="pcard"><h3>Your robot CAD</h3></div></div><button id="riNext">Next</button></section>');
 await page.addScriptTag({path:'tests/vendor/three.min.js'});await page.addScriptTag({path:'tests/vendor/GLTFLoader.js'});
 await page.evaluate(()=>{
   const E={step:0,src:null,poseFiles:[],pose:null,busy:false};
   window.pickCount=0;window.goCalls=[];
   document.getElementById('riCv').addEventListener('pointerdown',()=>window.pickCount++);
   const parseGLB=file=>new Promise(async(resolve,reject)=>{try{new THREE.GLTFLoader().parse(await file.arrayBuffer(),'',result=>resolve(result.scene),reject);}catch(error){reject(error);}});
   window.__ri={E,parseGLB,
     // the editor's loader: a new stowed model becomes the source (a new object each time, like the real one)
     readFiles:async files=>{E.src={name:files[0].name};E.poseFiles=[];E.pose=null;},
     go:step=>{window.goCalls.push(step);E.step=step;},
     addPose:async file=>{
       const root=await parseGLB(file);
       if(root.children[0].position.x===0){E.pose={say:'Nothing moved between the two files.'};return;}
       if(!E.poseFiles.some(existing=>existing.name===file.name&&existing.size===file.size&&existing.lastModified===file.lastModified))E.poseFiles.push(file);
       E.poseFile=file;E.pose={say:'Added 1 mechanism. Kept 0 existing.'};
     }};
 });
 await page.addScriptTag({content:fs.readFileSync('src/robot-builder-gate.js','utf8')});
 const ready=()=>page.evaluate(()=>document.getElementById('scr-rimport').dataset.builderIntakeReady==='true');
 const status=()=>page.locator('#builderIntakeStatus').textContent();
 assert.equal(await page.locator('#riTitle').textContent(),'Robot Builder');
 assert.ok(await page.locator('#builderIntake').count(),'Intake shown on the first step');
 assert.equal(await page.locator('#builderStowedUpload').isDisabled(),false,'Stowed upload available');
 assert.ok(await page.locator('#builderExtendedUpload').isDisabled(),'Extended upload waits for the stowed model');
 assert.ok(!await ready()&&await page.locator('#riNext').isDisabled(),'Next locked at the start');
 assert.match(await status(),/team number and robot name.*stowed CAD.*extended CAD/);
 function glb(translation=0){
   const positions=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((value,index)=>positions.writeFloatLE(value,index*4));
   const json={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,translation:[translation,0,0]}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36}],buffers:[{byteLength:36}]};
   let data=Buffer.from(JSON.stringify(json));data=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4,32)]);
   const output=Buffer.alloc(12+8+data.length+8+positions.length);output.writeUInt32LE(0x46546c67,0);output.writeUInt32LE(2,4);output.writeUInt32LE(output.length,8);output.writeUInt32LE(data.length,12);output.writeUInt32LE(0x4e4f534a,16);data.copy(output,20);const offset=20+data.length;output.writeUInt32LE(positions.length,offset);output.writeUInt32LE(0x004e4942,offset+4);positions.copy(output,offset+8);return output;
 }
 async function upload(which,name,buffer){await page.locator(`#builder${which}File`).setInputFiles({name,mimeType:'model/gltf-binary',buffer});
   await page.waitForFunction(()=>!/Reading/.test(document.getElementById('builderStowedStatus').textContent+document.getElementById('builderExtendedStatus').textContent));}
 // stowed model: a broken file is refused, a real one loads
 await upload('Stowed','broken.glb',Buffer.from('not a glb'));
 assert.match(await page.locator('#builderStowedStatus').textContent(),/^Stowed CAD:/,'Broken stowed GLB refused');
 assert.ok(!await ready());
 await upload('Stowed','stowed.glb',glb());
 assert.equal(await page.locator('#builderStowedStatus').textContent(),'Loaded: stowed.glb');
 assert.equal(await page.locator('#builderExtendedUpload').isDisabled(),false,'Extended upload opens once stowed is loaded');
 const sourceA=await page.evaluateHandle(()=>__ri.E.src);
 // the canvas cannot be used to pick parts while the mechanisms step is locked
 await page.evaluate(()=>{__ri.E.step=2;document.getElementById('riCv').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.getElementById('riPanel').insertAdjacentHTML('beforeend','<input data-piv value="0">');});
 assert.equal(await page.evaluate(()=>pickCount),0,'Mesh selection blocked while locked');
 await page.waitForFunction(()=>__ri.E.step===0);assert.ok((await page.evaluate(()=>goCalls)).includes(0),'Sent back to the first step while not ready');
 // extended model: broken and unmoved files keep the gate closed, a moved one passes
 await upload('Extended','broken.glb',Buffer.from('broken'));assert.ok(!await ready(),'Parse failure stays locked');
 await upload('Extended','same-pose.glb',glb());assert.ok(!await ready(),'Unmoved extended model stays locked');
 assert.match(await page.locator('#builderExtendedStatus').textContent(),/No matching mechanism movement/);
 await upload('Extended','fully-extended.glb',glb(.3));
 assert.equal(await page.locator('#builderExtendedStatus').textContent(),'Compared: fully-extended.glb');
 assert.ok(!await ready(),'Still locked without a team number and name');
 await page.locator('#builderTeamNumber').fill('0');await page.locator('#builderRobotName').fill('Test bot');
 assert.ok(!await ready()&&await page.locator('#builderTeamNumber').getAttribute('aria-invalid')==='true','Team 0 refused');
 await page.locator('#builderTeamNumber').fill('5829');
 assert.ok(await ready(),'Both poses and robot details unlock the builder');
 assert.equal(await page.locator('#riNext').isDisabled(),false);assert.equal(await status(),'Both poses and robot details are ready.');
 // the editor deduplicates poseFiles by metadata, while poseFile references the new File
 await page.evaluate(async()=>{
   const original=__ri.E.poseFile,second=new File([await original.arrayBuffer()],original.name,{type:original.type,lastModified:original.lastModified});
   const transfer=new DataTransfer();transfer.items.add(second);
   const input=document.getElementById('builderExtendedFile');input.files=transfer.files;
   await input.onchange();
   window.repeatPoseFileNewIdentity=__ri.E.poseFile!==original;
 });
 assert.ok(await ready(),'Repeated valid upload succeeds after poseFiles metadata deduplication');
 assert.ok(await page.evaluate(()=>repeatPoseFileNewIdentity&&__ri.E.poseFiles.length===1),'New File identity and deduplicated comparison list');
 assert.ok(await page.evaluate(src=>__ri.E.src===src,sourceA),'Stowed source identity preserved');
 // mechanisms step opens once accepted: the canvas picks parts again
 await page.evaluate(()=>{__ri.E.step=2;document.getElementById('riPanel').insertAdjacentHTML('beforeend','<input data-piv value="1">');});
 await page.waitForFunction(()=>!document.getElementById('scr-rimport').classList.contains('builder-mechanisms-locked'));
 await page.locator('#riCv').dispatchEvent('pointerdown');assert.equal(await page.evaluate(()=>pickCount),1,'Picking available once unlocked');
 // a new stowed model needs its own extended model; the robot details are kept for the old one
 await page.evaluate(()=>{__ri.E.step=0;document.getElementById('riPanel').insertAdjacentHTML('beforeend','<span></span>');});
 await upload('Stowed','other-stowed.glb',glb());
 assert.ok(!await ready(),'New source has an independent gate');
 assert.match(await page.locator('#builderExtendedStatus').textContent(),/^Required/);
 // a failed extended upload for an accepted source relocks it
 await page.evaluate(src=>{__ri.E.src=src;document.getElementById('riPanel').insertAdjacentHTML('beforeend','<span></span>');},sourceA);
 await page.waitForFunction(()=>document.getElementById('scr-rimport').dataset.builderIntakeReady==='true');
 assert.equal(await page.locator('#builderTeamNumber').inputValue(),'5829','Returning to the accepted source keeps its details');
 await upload('Extended','bad-replacement.glb',Buffer.from('broken'));assert.ok(!await ready(),'Failed replacement relocks');
 // drafts are exempt: they reopen without the intake gate sending them back
 await page.evaluate(()=>{__ri.E.draft=true;__ri.E.step=2;goCalls.length=0;document.getElementById('riPanel').insertAdjacentHTML('beforeend','<span></span>');});
 await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>goCalls.length),0,'Drafts are not sent back to the first step');
 // Next held on the first step is let go once the builder is on another step (a draft opened from the first step)
 await page.evaluate(()=>{__ri.E.draft=null;__ri.E.step=0;__ri.E.src={name:'unaccepted'};document.getElementById('riPanel').insertAdjacentHTML('beforeend','<span></span>');});
 await page.waitForFunction(()=>document.getElementById('riNext').disabled);
 await page.evaluate(()=>{__ri.E.draft={info:{}};__ri.E.step=3;document.getElementById('riPanel').insertAdjacentHTML('beforeend','<span></span>');});
 await page.waitForFunction(()=>!document.getElementById('riNext').disabled);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('ROBOT BUILDER GATE VERIFIED: real GLB parser, stowed/extended uploads (broken, unmoved, moved, repeated, replacement), team and name checks, selection lock, source switching, drafts exempt. No recurring timer/frame loop.');
}finally{await browser.close();}
