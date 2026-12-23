// The local optimizer, repeat test drives, CAD transparency, measured interiors and adjustable agitation work together.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const dir = path.resolve(process.argv[2] || 'dist'), vendor = path.resolve('tests/vendor');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
try {
  await page.route('**/*', r => {
    const u = r.request().url();
    for (const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','GLTFExporter.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])
      if (u.endsWith('/' + f)) return r.fulfill({ path: path.join(vendor,f), contentType: f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript' });
    return /^(file|data|blob):/.test(u) ? r.continue() : r.abort();
  });
  await page.addInitScript(() => { window.__noDraw = true; localStorage.setItem('drivetrainer5829', JSON.stringify({ robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',autoMode:'off' })); });
  await page.goto('file://' + dir + '/index.html');
  await page.waitForFunction(() => window.__robotLoaded && FMAP.ready && LD.done, null, { timeout:180000 });
  const bytes = (await fs.readFile('tests/fixtures/optimizeglb/twin.glb')).toString('base64');
  await page.evaluate(async bytes => { window.__noReload = true; nav('robots'); $('rImport').click(); await __ri.readFiles([new File([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], 'twin.glb')]); __ri.go(3); Object.assign(RI_EDITOR.vals,{team:'7777',name:'Import regression'}); }, bytes);
  assert.ok(await page.evaluate(async()=>{const before=ONL.lastRaf;await new Promise(ok=>setTimeout(ok,150));return ONL.lastRaf>before;}),'the import screen must keep scheduling animation and input frames');
  const recovery=await page.evaluate(async()=>{
    const before=RI_EDITOR.meshes.map(e=>e.mesh.geometry.attributes.position.array.byteLength),saving=UPD.saving||0;
    const pending=__ri.saveDraft();while(!RI_EDITOR.processorCancel&&RI_EDITOR.busy)await new Promise(ok=>setTimeout(ok,0));$('riCancel')?.click();const cancelled=!(await pending)&&/cancelled/.test($('riStatus').textContent);
    const restored=!RI_EDITOR.busy&&!RI_EDITOR.processorCancel&&!$('riPanel').inert&&(UPD.saving||0)===saving;
    const leaving=__ri.saveDraft();while(!RI_EDITOR.processorCancel&&RI_EDITOR.busy)await new Promise(ok=>setTimeout(ok,0));nav('robots');const navigated=!(await leaving)&&!RI_EDITOR.busy&&!RI_EDITOR.processorCancel;nav('rimport');__ri.go(3);
    const original=Worker;window.Worker=class{constructor(){throw new Error('Regression: worker unavailable');}};
    let failed;try{failed=!(await __ri.saveDraft())&&/worker unavailable/.test($('riStatus').textContent);}finally{window.Worker=original;}
    const url=URL.createObjectURL(new Blob(['throw new Error("Regression: processor failed")'],{type:'application/javascript'}));window.Worker=class{constructor(){return new original(url);}};
    let crashed;try{crashed=!(await __ri.saveDraft())&&/processor failed/.test($('riStatus').textContent);}finally{window.Worker=original;URL.revokeObjectURL(url);}
    return {cancelled,restored,navigated,failed,crashed,sourcePreserved:before.every((n,i)=>n===RI_EDITOR.meshes[i].mesh.geometry.attributes.position.array.byteLength),saving:(UPD.saving||0)===saving};
  });assert.ok(Object.values(recovery).every(Boolean),JSON.stringify(recovery));
  const built = await page.evaluate(async () => {
    if (!await __ri.saveDraft()) throw new Error($('riStatus').textContent);
    window.savedBuild = RI_EDITOR.built;
    const out = savedBuild.out, g = await riParse(out.glb), j = g.parser.json;
    return { raw:out.rawSize, bytes:out.glb.byteLength, tris:out.tris, draco:j.extensionsRequired.includes('KHR_draco_mesh_compression'), interior:RI_EDITOR.draft.profile.hop };
  });
  assert.ok(built.draco && built.bytes < built.raw * 0.8, 'built model must use local Draco compression');
  const preview = await page.evaluate(() => {
    __ri.go(3); window.__noDraw = false; __ri.view3d();
    const cv = $('riCv'), hash = () => { const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let h=0;for(let i=0;i<d.length;i+=4)h=(Math.imul(h,31)+d[i]*3+d[i+1]*5+d[i+2]*7)|0;return h; };
    const before=hash(), swatch=document.querySelector('[data-clear]');swatch.click();const after=hash();window.__noDraw=true;
    // the Robot Builder keeps the preview column fixed and scrolls the settings panel on its own: the status line lives in
    // the preview column, so it stays in view while the settings scroll
    const left=document.querySelector('#scr-rimport .ri-left');
    return {changed:before!==after,statusInPreview:!!left&&left.contains($('riStatus'))&&!$('riPanel').contains($('riStatus'))};
  });
  assert.ok(preview.changed, 'transparency edits must render live even after the first model was built');
  assert.ok(preview.statusInPreview,'the status line must sit with the preview, outside the scrolling settings');
  // the picture has the shape of its box in any window: a click is measured over the whole box, so with bars beside the picture it picked the part next to the one clicked
  for(const [width,height] of [[1600,900],[1280,760],[1024,600],[844,390],[390,844]]){await page.setViewportSize({width,height});await page.waitForTimeout(150);
    const v=await page.evaluate(()=>{window.__noDraw=false;__ri.view3d();window.__noDraw=true;const c=$('riCv');return {picture:c.width/c.height,box:c.clientWidth/c.clientHeight,sharp:c.width/c.clientWidth,high:c.clientHeight};});
    assert.ok(Math.abs(v.picture/v.box-1)<.01&&v.sharp>.99&&v.high>=150,'the 3D view must fill its box at '+width+'x'+height+': '+JSON.stringify(v));}
  await page.setViewportSize({width:1280,height:760});
  const resources=await page.evaluate(()=>{window.__noDraw=false;__ri.view3d();const before=PV.r.info.memory.geometries;for(let i=0;i<20;i++){RI_EDITOR.view.yaw+=.01;__ri.view3d();}window.__noDraw=true;return {before,after:PV.r.info.memory.geometries};});assert.equal(resources.before,resources.after,'orbiting must reuse preview geometry and guides');
  // Save the material change before checking that value-only edits reuse the completed geometry build.
  await page.evaluate(async () => { if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);window.savedBuild=RI_EDITOR.built; });
  const retest = await page.evaluate(async () => {
    Object.assign(RI_EDITOR.vals,{cap:55,fireRate:21,shotZ:0.62,agitDelay:0.35,agitSpeed:1.5,agitStroke:60,agitPause:0.12,agitate:true,agitRepeat:true,agitHopper:false});
    __ri.go(4);await __ri.startTest();return {cached:RI_EDITOR.built.out===window.savedBuild.out};
  });
  await page.waitForFunction(() => RI_EDITOR.testing && RP.key===RI_EDITOR.draft.key, null, {timeout:60000});
  const startTime=await page.evaluate(()=>simTime);await page.waitForFunction(t=>simTime>t+.04,startTime,{timeout:5000});
  const live = await page.evaluate(() => { paused=true;return {cap:RP._base.cap,fire:RP.shot.rate,z:RP.shot.z,agitation:RP.agitation,current:ROBOT3D===PV.models[RP.model]}; });
  assert.ok(retest.cached && live.current);assert.equal(live.cap,55);assert.equal(live.fire,21);assert.equal(live.z,0.62);
  assert.deepEqual(live.agitation,{enabled:true,delay:0.35,speed:1.5,stroke:0.6,pause:0.12,repeat:true,once:false,hopper:false});
  const drift = await page.evaluate(() => { const out=[];
    for(const fuel of [0,55])for(const deg of [0,30,45,90,135])for(const th of [0,.7]){
      const b=makeBot(true);sizeBot(b);b.th=th;b.m=S.mass+fuel*BALL_M;b.I=S.moi+fuel*BALL_M*.07;b.req={type:'auto',fx:2*Math.cos(deg*Math.PI/180),fy:2*Math.sin(deg*Math.PI/180),w:0};
      for(let i=0;i<16000;i++){if(i%40===0){applyRequest(b);histRead(b,Math.round(K.steerDelay/PH));}if(i%4===0)for(const m of b.mods)steerControl(b,m,.001);physBot(b,PH,12.6,true);histPush(b);}
      out.push(Math.abs((b.th-th)*180/Math.PI));
    }return Math.max(...out);
  });assert.ok(drift<1.5,'a symmetric imported robot must translate with minimal drift, empty or loaded: '+drift);
  const changed = await page.evaluate(async () => {
    const old=ROBOT3D;__ri.endTest(true);__ri.go(2);RI_EDITOR.mechs[0].pivot[1]+=0.03;__ri.go(4);await __ri.startTest();
    return {rebuilt:window.savedBuild.out!==RI_EDITOR.built.out,changed:ROBOT3D!==old,current:ROBOT3D===PV.models[RP.model]};
  });
  assert.ok(changed.rebuilt && changed.changed && changed.current, 'the next test drive must use the changed model');
  await page.evaluate(() => { __ri.endTest(true);__ri.go(0);document.querySelector('[data-open]').click(); });
  await page.waitForFunction(() => !RI_EDITOR.src && RI_EDITOR.step===3);
  await page.evaluate(async () => { RI_EDITOR.vals.fireRate=27;__ri.go(4);await __ri.startTest(); });
  await page.waitForFunction(() => RI_EDITOR.testing && RP.shot.rate===27);
  await page.evaluate(() => { __ri.endTest(true);__ri.go(3); });
  const layouts=[];
  for(const width of [1280,430]){
    await page.setViewportSize({width,height:760});
    layouts.push(await page.evaluate(async()=>{const left=document.querySelector('#scr-rimport .ri-left'),panel=$('riPanel');
      // scroll the settings, then show a long error: it stays readable with the preview, below its camera instructions
      panel.scrollTop=500;
      $('riStatus').textContent='Could not build the robot: A long error must stay readable below the preview instead of overlapping its camera instructions. Please adjust the CAD and try again.';
      $('riStatus').scrollIntoView({block:'nearest'});await new Promise(ok=>requestAnimationFrame(()=>ok()));
      const a=$('riStatus').getBoundingClientRect(),b=left.getBoundingClientRect(),caption=document.querySelector('.ri-cap').getBoundingClientRect();
      return {width:innerWidth,visible:a.top>=Math.max(0,b.top)-1&&a.bottom<=Math.min(innerHeight,b.bottom)+1,separate:caption.bottom<=a.top,scrolled:panel.scrollTop};
    }));
  }
  assert.ok(layouts.every(x=>x.visible&&x.separate&&x.scrolled>0),JSON.stringify(layouts));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({recovery,built,preview,resources,retest,live,changed,maxDriftDeg:drift,layouts}));
  console.log('PASS CAD optimization, live preview, cached values, rebuilt models and reopened drafts ERRORS []');
} finally { await browser.close(); }
