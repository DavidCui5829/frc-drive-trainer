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
    return {changed:before!==after,sticky:getComputedStyle($('riStatus').parentElement).position};
  });
  assert.ok(preview.changed, 'transparency edits must render live even after the first model was built');
  assert.equal(preview.sticky,'sticky');
  // Save the material change before checking that value-only edits reuse the completed geometry build.
  await page.evaluate(async () => { if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);window.savedBuild=RI_EDITOR.built; });
  const retest = await page.evaluate(async () => {
    Object.assign(RI_EDITOR.vals,{cap:55,fireRate:21,shotZ:0.62,agitDelay:0.35,agitSpeed:1.5,agitStroke:60,agitPause:0.12,agitate:true});
    __ri.go(4);await __ri.startTest();return {cached:RI_EDITOR.built.out===window.savedBuild.out};
  });
  await page.waitForFunction(() => RI_EDITOR.testing && RP.key===RI_EDITOR.draft.key, null, {timeout:60000});
  const live = await page.evaluate(() => { paused=true;return {cap:RP._base.cap,fire:RP.shot.rate,z:RP.shot.z,agitation:RP.agitation,current:ROBOT3D===PV.models[RP.model]}; });
  assert.ok(retest.cached && live.current);assert.equal(live.cap,55);assert.equal(live.fire,21);assert.equal(live.z,0.62);
  assert.deepEqual(live.agitation,{enabled:true,delay:0.35,speed:1.5,stroke:0.6,pause:0.12,repeat:false});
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
    layouts.push(await page.evaluate(()=>{const left=$('riStatus').parentElement;let scroll=left.parentElement;
      while(scroll&&!(scroll.scrollHeight>scroll.clientHeight&&/auto|scroll/.test(getComputedStyle(scroll).overflowY)))scroll=scroll.parentElement;
      if(!scroll)throw new Error('No import scroll container');scroll.scrollTop=500;
      const a=$('riStatus').getBoundingClientRect(),b=scroll.getBoundingClientRect();return {width:innerWidth,position:getComputedStyle(left).position,visible:a.top>=b.top&&a.bottom<=b.bottom,scrolled:scroll.scrollTop};
    }));
  }
  assert.ok(layouts.every(x=>x.position==='sticky'&&x.visible&&x.scrolled>0),JSON.stringify(layouts));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({built,preview,retest,live,changed,maxDriftDeg:drift,layouts}));
  console.log('PASS CAD optimization, live preview, cached values, rebuilt models and reopened drafts ERRORS []');
} finally { await browser.close(); }
