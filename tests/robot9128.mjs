// Real 2910 CAD: unchanged editable hopper bounds, collision metadata and continuous shared intake.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=6144']});
const page=await browser.newPage({viewport:{width:900,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    return /^(file|blob|data):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  // the two CAD exports go in through the editor's file picker (a page opened from file:// cannot fetch() them)
  await page.evaluate(()=>{nav('robots');$('rImport').click();});
  await page.setInputFiles('#riFileIn',[['rest','FRC V6.2 Worlds Retracted (1).glb'],['moved','FRC V6.2 Worlds Extended (1).glb']].map(([n,f])=>({name:n+'.glb',mimeType:'model/gltf-binary',buffer:fs.readFileSync(path.resolve('assets',f))})));
  await page.waitForFunction(()=>RI_EDITOR.pose&&!RI_EDITOR.busy&&RI_EDITOR.mechs.some(m=>m.pose),null,{timeout:900000});await page.waitForTimeout(2000);await page.waitForFunction(()=>!RI_EDITOR.busy,null,{timeout:600000});
  const result=await page.evaluate(async()=>{
 __ri.go(2);document.querySelector('[data-kind="dumper"]').click();__ri.go(3);
 Object.assign(RI_EDITOR.vals,{team:'9128',name:'9128 containment regression',closed:false,top:'flopper',flopNet:true,cap:49,hubMin:1.6,hubMax:5});if(!await __ri.saveDraft())throw Error($('riStatus').textContent);await __ri.startTest();paused=true;closeMenu();
 const P=player;Object.assign(P,{x:8,y:4,th:0,vx:0,vy:0,w:0,tz:0,pitch:0,roll:0});resetMech();hopClear();balls=[];RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;RS.rollersOn=true;updateApp();cadFuelPose();
 window.__exportProfile=JSON.parse(JSON.stringify(RP,(k,v)=>k.startsWith('_')?undefined:v));
 const profile={hop:RP.hop,frameHX:P.frameHX,frameHY:P.frameHY,hx:P.hx,hy:P.hy,height:RP.height,flopper:RP.flopper},trials=[];
 for(const spin of [0,2,4]){P.w=0;resetMech();RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;updateApp();cadFuelPose();hopClear();balls=[];preloadFuel(49);const initial=RS.held;let lowSpill=0;const orig=hopSpill;window.hopSpill=o=>{if(o.hz<RP.hop.top-BALL_R)lowSpill++;return orig(o);};
  for(let i=0;i<750;i++){simTime+=.004;P.w=spin*Math.min(1,i/125);stepHopper(.004);}window.hopSpill=orig;trials.push({spin,initial,held:RS.held,spilled:RS.spilled||0,lowSpill});}
 return {profile,trials,fields:RP._interior.map(f=>({name:f.name,size:f.size})),bounds:RI_EDITOR.hopperRegion};
 });console.log(JSON.stringify(result));
 const target=path.resolve('work/fuel-surfaces-2026-11-05');fs.mkdirSync(target,{recursive:true});const exported=await page.evaluate(async()=>{const d=RI_EDITOR.draft,b=new Uint8Array(await riGet('glb','draft:'+d.key));let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {profile:__exportProfile,model:btoa(s)};});fs.writeFileSync(path.join(target,'9128-profile.json'),JSON.stringify(exported.profile));fs.writeFileSync(path.join(target,'9128-model.glb'),Buffer.from(exported.model,'base64'));fs.writeFileSync(path.join(target,'9128-import-result.json'),JSON.stringify(result,null,2));assert.deepEqual(errors,[]);console.log('ERRORS []');
}finally{await browser.close();}
