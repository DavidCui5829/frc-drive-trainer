// Robot Builder drivetrain: pick a tank (AM14U6 kit chassis, NEOs) and a swerve module (MAXSwerve) for an imported robot,
// save, and drive it: the tank drives straight on the left stick, turns on the right, cannot strafe; the swerve strafes.
// node tests/drivetrainbuilder.mjs [dist]
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];
try{
  const ctx=await browser.newContext({viewport:{width:1280,height:800}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','GLTFExporter.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f)});return r.continue();});
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const fixture=(await fs.readFile('tests/fixtures/optimizeglb/twin.glb')).toString('base64');
  // a draft (made from the CAD fixture), opened in the editor the way a user reopens one: Import draft file
  const json=await page.evaluate(async b=>{nav('robots');$('rImport').click();await __ri.readFiles([new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'twin.glb')]);__ri.go(3);
    Object.assign(RI_EDITOR.vals,{team:'1',name:'Kitbot test'});if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);return JSON.stringify(await __riDraftIO.draftFile(RI_EDITOR.draft.key));},fixture);
  const tmp=path.resolve('tests/.dtb.draft.json');await fs.writeFile(tmp,json);
  await page.evaluate(()=>{nav('robots');$('rImport').click();});await page.waitForSelector('#riImpFile',{state:'attached',timeout:30000});
  await page.setInputFiles('#riImpFile',tmp);await fs.rm(tmp,{force:true});
  await page.waitForFunction(()=>RI_EDITOR.draft&&RI_EDITOR.step===3&&document.querySelector('[data-dt-type="tank"]'),null,{timeout:60000});
  await page.waitForTimeout(300);await page.screenshot({path:'tests/.dt-builder.png'});
  // the Drivetrain section: defaults to 5829's MK5n
  const ui0=await page.evaluate(()=>({type:RI_EDITOR.vals.drive.type,mod:RI_EDITOR.vals.drive.mod,has:!!document.querySelector('[data-dt-type="tank"]'),hint:[...document.querySelectorAll('.mhint')].map(e=>e.textContent).find(t=>/Free speed/.test(t))}));
  assert.equal(ui0.type,'swerve');assert.equal(ui0.mod,'mk5n');assert.ok(ui0.has);assert.match(ui0.hint,/17\.4 ft\/s/);
  // tank: click Tank, pick NEOs through the select (as a user would)
  await page.click('[data-dt-type="tank"]');
  await page.selectOption('select[data-dt="dm"]','neo');
  await page.screenshot({path:'tests/.dt-builder-tank.png'});
  const ui1=await page.evaluate(()=>({d:RI_EDITOR.vals.drive,hint:[...document.querySelectorAll('.mhint')].map(e=>e.textContent).find(t=>/Free speed/.test(t))}));
  assert.equal(ui1.d.type,'tank');assert.equal(ui1.d.mod,'kitbot');assert.equal(ui1.d.dm,'neo');assert.equal(ui1.d.ratio,'8.45 (included)');assert.match(ui1.hint,/2 NEO a side/);
  const key=await page.evaluate(async()=>{if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);return RI_EDITOR.draft.key;});
  const drive=async(k,st,th=Math.PI/2)=>page.evaluate(async([k,st,th])=>{await new Promise(ok=>swapRobot(k,ok));startFromMenu('free');
    window.pollInput=()=>{Object.assign(stick,{lx:0,ly:0,rx:0,a:false,b:false},st);};
    // open carpet along the blue side wall (free drive starts against the hub)
    player.x=2.5;player.y=0.8;player.th=th;player.offset=0;player.vx=player.vy=player.w=0;for(const m of player.mods){m.wr=0;m.az=m.pp=m.tgt=m.meas=0;}
    const p0={x:player.x,y:player.y,th:player.th};for(let i=0;i<4000*1.2;i++)step();
    const c=Math.cos(p0.th),s=Math.sin(p0.th),dx=player.x-p0.x,dy=player.y-p0.y,D=dtOf(player);
    return {tank:D.tank,motor:D.motor,along:dx*c+dy*s,side:-dx*s+dy*c,turn:player.th-p0.th,v:Math.hypot(player.vx,player.vy),note:dtNote(RP.drive)};},[k,st,th]);
  const fwd=await drive(key,{ly:-1}),strafe=await drive(key,{lx:1}),spin=await drive(key,{rx:-1});
  assert.ok(fwd.tank&&fwd.motor==='NEO');assert.ok(fwd.along>2.5,`tank drives forward ${fwd.along}`);assert.ok(Math.abs(fwd.side)<0.05,`no sideways drift ${fwd.side}`);
  assert.ok(Math.abs(strafe.side)<0.02&&Math.abs(strafe.along)<0.02,`a tank cannot strafe ${strafe.side} ${strafe.along}`);
  assert.ok(spin.turn>4,`right stick turns it ${spin.turn}`);assert.match(fwd.note,/Tank drive: AndyMark AM14U6/);
  // swerve: MAXSwerve, Vortex: strafes
  const key2=await page.evaluate(async b=>{nav('robots');$('rImport').click();await __ri.readFiles([new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'twin.glb')]);__ri.go(3);
    RI_EDITOR.vals.drive=Object.assign({},RI_EDITOR.vals.drive,{mod:'maxswerve',ratio:'Mid (13T)',dm:'vortex',sm:'neo550'});Object.assign(RI_EDITOR.vals,{team:'2',name:'MAXSwerve test'});
    if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);return RI_EDITOR.draft.key;},fixture);
  const sw=await drive(key2,{lx:-1},0);   // field-oriented left: +y, the robot's leftassert.ok(!sw.tank&&sw.motor==='NEO Vortex');assert.ok(sw.side>2.5&&Math.abs(sw.along)<0.1,`swerve strafes ${sw.side} ${sw.along}`);
  // the drivetrain survives export/import of the draft
  const back=await page.evaluate(async k=>{const j=JSON.stringify(await __riDraftIO.draftFile(k));const k2=await __riDraftIO.importDraft(new File([j],'x.draft.json',{type:'application/json'}));return ROBOTS[k2]&&ROBOTS[k2].drive;},key);
  assert.equal(back.type,'tank');assert.equal(back.dm,'neo');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({fwd,strafe,spin,sw}));console.log('PASS Robot Builder drivetrain: tank and swerve picked, saved, driven, exported ERRORS []');
}finally{await browser.close();}
