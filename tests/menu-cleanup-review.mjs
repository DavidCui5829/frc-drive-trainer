import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist');   // the deployed copy (separate asset files) on a free port
const out='dist/ui-review';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
const libs=['three.min.js','GLTFLoader.js','GLTFExporter.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'];
await page.route('**/*',route=>{const name=route.request().url().split('/').pop();if(libs.includes(name))return route.fulfill({path:'tests/vendor/'+name,contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript'});{const u=route.request().url();return (u.startsWith(SITE.origin)||/^(data:|blob:)/.test(u))?route.continue():route.abort();}});   // outside requests (fonts, CDNs) never reach the network: a blocked one would stall the page's load event
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
await page.goto(SITE.origin,{waitUntil:'domcontentloaded',timeout:180000});   // the page's own readiness checks follow; software rendering can hold the load event past 30 s
await page.waitForFunction(()=>window.__menuPresentation?.ready,null,{timeout:120000});
await page.waitForFunction(()=>!document.getElementById('loader'),null,{timeout:120000});await page.evaluate(()=>{openMenu();closeNameDlg();});
assert.equal(await page.evaluate(()=>window.__menuPresentation.mode),'image');assert.deepEqual(await page.evaluate(()=>window.__menuPresentation.imageDimensions),{width:1920,height:1080});assert.equal(await page.locator('canvas#homeShowcase').count(),0);assert.equal(await page.locator('.showcase-info').count(),0);
await page.mouse.move(1300,30);assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),0);
await page.locator('#homeList [data-nav=solo]').hover();assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),1);
await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),1);
await page.locator('#homeList [data-nav=robot]').hover();assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),1);
await page.mouse.move(1300,30);assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),0);
await page.evaluate(()=>menuPad(i=>i===13));assert.equal(await page.locator('.home-menu .home-input-active:visible').count(),1);
await page.screenshot({path:`${out}/static-home.png`});
await page.evaluate(()=>nav('news'));await page.locator('#newsList').focus();const exact=await page.evaluate(()=>document.querySelector('#newsList li').textContent===window.CHANGELOG[0].items[0]);assert.ok(exact);
await page.keyboard.press('PageDown');await page.waitForTimeout(200);assert.ok(await page.locator('#newsList').evaluate(e=>e.scrollTop>0));await page.locator('#newsList').evaluate(e=>e.scrollTop=0);await page.screenshot({path:`${out}/news-final.png`});
await page.evaluate(()=>nav('rimport'));await page.waitForSelector('#builderIntake');
const fits=[];
for(const size of [{width:1440,height:900},{width:1366,height:768},{width:390,height:844}]){
 await page.setViewportSize(size);await page.waitForTimeout(100);
 const fit=await page.evaluate(()=>{const p=document.getElementById('riPanel'),root=document.getElementById('scr-rimport');return {panelScroll:p.scrollHeight,panelClient:p.clientHeight,rootScroll:root.scrollHeight,rootClient:root.clientHeight};});fits.push({size,...fit});console.log('BUILDER FIT',size,fit);assert.ok(fit.panelScroll<=fit.panelClient+2,'Initial CAD intake needs scrolling '+JSON.stringify({size,fit}));assert.ok(fit.rootScroll<=fit.rootClient+2);
 await page.screenshot({path:`${out}/builder-${size.width}.png`});
}
assert.ok(await page.locator('#riNext').isDisabled());assert.ok(await page.locator('#builderExtendedUpload').isDisabled());
await page.locator('#builderTeamNumber').fill('0');await page.locator('#builderRobotName').fill('Test robot');assert.equal(await page.locator('#builderTeamNumber').getAttribute('aria-invalid'),'true');
await page.locator('#builderTeamNumber').fill('9128');assert.ok(await page.locator('#riNext').isDisabled());
await page.locator('#builderStowedFile').setInputFiles({name:'broken.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid glb')});await page.waitForFunction(()=>document.getElementById('builderStowedStatus').textContent.includes('Stowed CAD:'));assert.ok(await page.locator('#riNext').isDisabled());
await page.addScriptTag({url:SITE.origin+'/GLTFExporter.js'});
const files=await page.evaluate(async()=>{const root=new THREE.Group();root.name='Robot';const material=new THREE.MeshStandardMaterial({color:0x4488aa});const base=new THREE.Mesh(new THREE.BoxGeometry(.7,.2,.6,3,3,3),material);base.name='chassis';base.position.y=.1;root.add(base);const arm=new THREE.Mesh(new THREE.BoxGeometry(.4,.08,.2,3,3,3),material);arm.name='intake';arm.position.set(.1,.3,0);root.add(arm);const write=()=>new Promise(resolve=>new THREE.GLTFExporter().parse(root,b=>resolve(Array.from(new Uint8Array(b))),{binary:true}));const stowed=await write();arm.position.x+=.3;arm.position.y+=.15;const extended=await write();return {stowed,extended};});
const payload=(name,key)=>({name,mimeType:'model/gltf-binary',buffer:Buffer.from(files[key])});
await page.locator('#builderStowedFile').setInputFiles(payload('stowed.glb','stowed'));await page.waitForFunction(()=>!window.__ri.E.busy&&!!window.__ri.E.src&&!document.getElementById('builderExtendedUpload').disabled,null,{timeout:120000});assert.equal(await page.evaluate(()=>window.__ri.E.step),0);assert.ok(await page.locator('#riNext').isDisabled());
await page.locator('#builderExtendedFile').setInputFiles({name:'broken-extended.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid glb')});await page.waitForFunction(()=>!document.getElementById('builderExtendedUpload').disabled);assert.ok(await page.locator('#riNext').isDisabled());
await page.locator('#builderExtendedFile').setInputFiles(payload('extended.glb','extended'));await page.waitForFunction(()=>document.getElementById('scr-rimport').dataset.builderIntakeReady==='true',null,{timeout:120000});assert.equal(await page.locator('#riNext').isDisabled(),false);
await page.locator('#builderRobotName').fill('');assert.ok(await page.locator('#riNext').isDisabled());await page.locator('#builderRobotName').fill('Test robot');await page.locator('#riNext').click();assert.equal(await page.evaluate(()=>window.__ri.E.step),1);
await page.evaluate(()=>window.__ri.go(3));assert.deepEqual(await page.evaluate(()=>({team:window.__ri.E.vals.team,name:window.__ri.E.vals.name})),{team:'9128',name:'Test robot'});
await page.evaluate(()=>window.__ri.go(0));await page.locator('#builderStowedFile').setInputFiles(payload('replacement.glb','stowed'));await page.waitForFunction(()=>!window.__ri.E.busy&&!document.getElementById('builderExtendedUpload').disabled);assert.ok(await page.locator('#riNext').isDisabled(),'Replacing stowed source requires a new extended comparison');
assert.deepEqual(errors,[]);fs.writeFileSync(`${out}/integration-results.json`,JSON.stringify({fits,errors,checks:['static image','single highlight pointer/keyboard/controller','news reading','builder no-scroll','invalid GLBs','valid matched poses','identity required','metadata retained','source invalidation']},null,2));console.log('INTEGRATION PASS');}finally{await browser.close();}
