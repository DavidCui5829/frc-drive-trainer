// Robot drafts move between browsers as one file: export in one (model + settings, never the submission's upload key), import
// in another, and the robot drives there.   node tests/draftio.mjs [dist]
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
const open=async()=>{const ctx=await browser.newContext({viewport:{width:900,height:600}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','GLTFExporter.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});return page;};
try{
  const A=await open(),fixture=(await fs.readFile('tests/fixtures/optimizeglb/twin.glb')).toString('base64');
  const file=await A.evaluate(async b=>{nav('robots');$('rImport').click();await __ri.readFiles([new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'twin.glb')]);__ri.go(3);Object.assign(RI_EDITOR.vals,{team:'6995',name:'Exported draft'});
    if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);const d=RI_EDITOR.draft;d.sub={id:'cfeedbeef0',upKey:'SECRET_UPLOAD_KEY',status:'pending'};await riPut('drafts',d.key,d);
    return {key:d.key,tris:d.tris,json:JSON.stringify(await __riDraftIO.draftFile(d.key))};},fixture);
  assert.ok(!file.json.includes('SECRET_UPLOAD_KEY'),'the upload key never leaves the browser');
  const B=await open();
  const got=await B.evaluate(async json=>{nav('robots');const key=await __riDraftIO.importDraft(new File([json],'x.draft.json',{type:'application/json'}));if(!key)throw new Error($('riStatus').textContent);
    await new Promise(ok=>swapRobot(key,ok));return {key,robot:S.robot,name:RINFO[key]&&RINFO[key].name,tris:(await riGet('drafts',key)).tris,model:!!(PV.models['draft:'+key]||ROBOT3D)};},file.json);
  assert.equal(got.robot,got.key);assert.equal(got.name,'Exported draft');assert.equal(got.tris,file.tris);assert.ok(got.model);
  const bad=await B.evaluate(async()=>{const k=await __riDraftIO.importDraft(new File(['{"format":"nope"}'],'x.json'));return [k===undefined,$('riStatus').textContent];});assert.ok(bad[0]&&/not a robot draft/.test(bad[1]));
  // picked with the Import draft file button: imported and opened in the editor right away
  const tmp=path.resolve('tests/.draftio-pick.draft.json');await fs.writeFile(tmp,file.json);
  try{await B.evaluate(()=>{nav('robots');$('rImport').click();});await B.waitForSelector('#riImpFile',{state:'attached',timeout:30000});
    await B.setInputFiles('#riImpFile',tmp);await B.waitForFunction(()=>RI_EDITOR.draft&&RI_EDITOR.step===3&&/Exported draft/.test(RINFO[RI_EDITOR.key]?.name||RI_EDITOR.vals?.name||''),null,{timeout:60000});
    const opened=await B.evaluate(()=>({step:RI_EDITOR.step,key:RI_EDITOR.key,name:RI_EDITOR.vals&&RI_EDITOR.vals.name}));assert.equal(opened.step,3);assert.ok(opened.key&&opened.key!==got.key,'a new draft, opened');}
  finally{await fs.rm(tmp,{force:true});}
  assert.deepEqual(errors,[]);console.log(JSON.stringify({bytes:file.json.length,got}));console.log('PASS draft export/import between browsers ERRORS []');
}finally{await browser.close();}
