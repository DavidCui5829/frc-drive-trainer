// Render actual field geometry in the dedicated authoring build, never edit pixels.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL||'http://127.0.0.1:5829';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{
  const url=route.request().url(),name=url.split('/').pop();
  if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:'tests/vendor/'+name,contentType:'application/javascript'});
  if(url.startsWith(new URL(base).origin)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
  return route.abort();
 });
 await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__menuPresentation?.ready&&LD.done,null,{timeout:200000});
 await page.evaluate(()=>{openMenu();closeNameDlg();});
 const evidence=await page.evaluate(async()=>{
  async function sourceGeometry(){
   const geometries=[];FIELD3D.traverse(mesh=>{if(mesh.isMesh)geometries.push(mesh.geometry);});
   const hashes=[];
   for(const geometry of geometries)for(const attribute of [geometry.index,geometry.attributes.position]){
    if(!attribute)continue;
    const data=new Uint8Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);
    hashes.push([...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(value=>value.toString(16).padStart(2,'0')).join(''));
   }
   return hashes.join('|');
  }
  const before=await sourceGeometry(),png=window.__exportMenuField(1920,1080),after=await sourceGeometry();
  return {png,sourceUnchanged:before===after,stats:window.__menuPresentation.stats};
 });
 assert.equal(evidence.sourceUnchanged,true,'Capture preserves source FIELD3D geometry');
 assert.equal(evidence.stats.venueObjects,0,'No surrounding venue cloned');
 assert.equal(evidence.stats.robotRenders,0,'No robots rendered');
 assert.ok(evidence.stats.hubLightPanels>0,'Actual hub diffusers are lit');
 assert.ok(evidence.stats.netHolderUpperByAlliance.blue>600&&evidence.stats.netHolderUpperByAlliance.red>600,'Both hubs retain actual structural support frames');
 assert.equal(evidence.stats.netHolderTrianglesRemoved,0,'No structural mounting brackets removed');
 assert.deepEqual(errors,[],'No capture page errors');
 fs.writeFileSync('assets/menu-field.png',Buffer.from(evidence.png.split(',')[1],'base64'));
 fs.mkdirSync('dist/ui-review',{recursive:true});
 fs.writeFileSync('dist/ui-review/field-only-capture.json',JSON.stringify({sourceUnchanged:evidence.sourceUnchanged,stats:evidence.stats},null,2));
 console.log('FIELD-ONLY CAPTURE VERIFIED',JSON.stringify({sourceUnchanged:evidence.sourceUnchanged,stats:evidence.stats}));
}finally{await browser.close();}
