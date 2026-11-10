// Replays: a practice match is recorded while it runs and listed on the Replays screen (FRS layout: mode, time, teams,
// score, Watch replay / Video / File); watching it puts every robot where the recording has it (no robot of your own),
// seeking works, FILE saves a .dtreplay that OPEN REPLAY FILE loads back identically, VIDEO saves a .webm, and leaving
// returns to the list with the field back to normal. (Scores can only go up between the live check and the saved
// recording: the outpost human players keep throwing until the match is stopped.)   node tests/replay.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const browser=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const ctx=await browser.newContext({ viewport:{width:900,height:560}, acceptDownloads:true });const page=await ctx.newPage();const errs=[],R={};
page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push('console: '+m.text());});   // ERR_FAILED: requests this test blocks
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',station:2,askedName:true,driverName:'Rec',quality:'low',arena:false,autoMode:'drive',_am:1,p2:{robot:'9995',alliance:'red',station:1}}));});
await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.evaluate(()=>{window.__noDraw=true;});
const step=async(name,fn)=>{try{R[name]=await fn();}catch(e){R[name]='ERROR '+e.message.split('\n')[0];}console.log(name,JSON.stringify(R[name]).slice(0,400));};
// record: a match from the start (the driver backs up and shoots; there is no robot auto any more), ended after 14 s
await step('record',async()=>{await page.evaluate(()=>{startFromMenu('match');const t0=simTime;window.__ap=()=>{const t=simTime-t0;if(t<2.5)return {lx:-0.6,ly:0,rx:0};RS.shoot=true;return {lx:0,ly:0,rx:0};};});await page.waitForTimeout(14000);await page.evaluate(()=>{window.__ap=null;RS.shoot=false;});
  const live=await page.evaluate(()=>({rec:REC.on,frames:REC.frames.length,x:player.x,shots:GAME.shotsFired,score:[GAME.score.blue,GAME.score.red]}));
  await page.evaluate(()=>document.getElementById('b-match').click());await page.waitForTimeout(800);return live;});
await step('saved',async()=>{for(let i=0;i<20;i++){const n=await page.evaluate(async()=>(await repList()).length);if(n)break;await page.waitForTimeout(250);}
  return await page.evaluate(async()=>{const L=await repList(),m=L[0];return {n:L.length,mode:m.mode,robots:m.robots.map(r=>[r.robot,r.alliance,r.name]),score:m.score,dur:m.dur};});});
await step('list',async()=>{await page.evaluate(()=>{openMenu();nav('replays');});await page.waitForFunction(()=>document.querySelectorAll('#rpList .rp-row').length>0,null,{timeout:10000});
  return await page.evaluate(()=>{const r=document.querySelector('#rpList .rp-row');return {text:r.textContent.replace(/\s+/g,' ').trim(),buttons:[...r.querySelectorAll('button')].map(b=>b.textContent)};});});
// watch: the robot follows the recording
await step('watch',async()=>{await page.evaluate(()=>document.querySelector('#rpList .rp-row [data-a=watch]').click());
  await page.waitForFunction(()=>REP.on&&SPLIT&&SPLIT.c.length>1,null,{timeout:20000});await page.waitForTimeout(3000);
  return await page.evaluate(()=>{const c=SPLIT.c[1],F=REP.F,i=REP.i,a=F[i],b=F[Math.min(i+1,F.length-1)],u=b===a?1:(REP.t-a.st)/(b.st-a.st),ra=a.s.rb[0],rr=b.s.rb[0];
    const ex=ra[4]+(rr[4]-ra[4])*u,ey=ra[5]+(rr[5]-ra[5])*u;
    return {menu:menuOpen,robots:SPLIT.c.length-1,robot:c.S.robot,ownHidden:!playerMesh.visible,t:+(REP.t-REP.t0).toFixed(2),err:+Math.hypot(c.player.x-ex,c.player.y-ey).toFixed(4),
      moved:+Math.hypot(F[F.length-1].s.rb[0][4]-F[0].s.rb[0][4],F[F.length-1].s.rb[0][5]-F[0].s.rb[0][5]).toFixed(2),balls:balls.length===F[i].s.n,match:match.on,bar:!document.getElementById('repBar').hidden,teams:allianceTeams('blue')};});});
await step('seek',async()=>{await page.evaluate(()=>{REP.paused=true;repSeek(REP.t0+5);});await page.waitForTimeout(400);
  return await page.evaluate(()=>{const F=REP.F,c=SPLIT.c[1];const near=F.reduce((b,f)=>Math.abs(f.st-REP.t)<Math.abs(b.st-REP.t)?f:b);return {t:+(REP.t-REP.t0).toFixed(2),err:+Math.hypot(c.player.x-near.s.rb[0][4],c.player.y-near.s.rb[0][5]).toFixed(3),clock:document.getElementById('rbClock').textContent};});});
// the bar's buttons with the real mouse (the HUD layer under them ignores clicks)
await step('mouse',async()=>{await page.evaluate(()=>{REP.paused=true;REP.speed=1;REP.cam='ds';repUi();});
  await page.click('#rbSpeed');await page.click('#rbCam [data-cam=top]');await page.click('#rbPlay');const a=await page.evaluate(()=>({speed:REP.speed,cam:REP.cam,playing:!REP.paused}));
  const box=await page.locator('#rbSeek').boundingBox();await page.mouse.click(box.x+box.width*0.5,box.y+box.height/2);const frac=await page.evaluate(()=>(REP.t-REP.t0)/(REP.t1-REP.t0));
  await page.click('#rbPlay');return {...a,frac:+frac.toFixed(2),paused:await page.evaluate(()=>REP.paused)};});
await step('keys',async()=>{const cam0=await page.evaluate(()=>REP.cam);await page.keyboard.press('c');const cam=await page.evaluate(()=>REP.cam);await page.keyboard.press(' ');const playing=await page.evaluate(()=>!REP.paused);await page.keyboard.press('r');
  return {cam0,cam,playing,stillReplay:await page.evaluate(()=>REP.on&&SPLIT&&SPLIT.replay)};});
// file round trip (FILE button download, then OPEN REPLAY FILE)
await step('file',async()=>{await page.click('#rbExit');await page.waitForFunction(()=>!REP.on&&menuOpen&&mScreen==='replays',null,{timeout:10000});await page.waitForFunction(()=>document.querySelectorAll('#rpList .rp-row').length>0);
  const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}),page.evaluate(()=>document.querySelector('#rpList .rp-row [data-a=file]').click())]);
  const p=await dl.path(),size=fs.statSync(p).size,name=dl.suggestedFilename();
  const same=await page.evaluate(async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const a=await repUnpack(bytes.buffer),L=await repList(),o=await repGet(L[0].id);
    const A=repDecode(a),O=repDecode(o);let diff=0;for(let i=0;i<O.length;i++){for(let j=0;j<O[i].B.length;j++)if(A[i].B[j]!==O[i].B[j])diff++;if(Math.abs(A[i].s.rb[0][4]-O[i].s.rb[0][4])>1e-6)diff++;}
    return {frames:[A.length,O.length],diff,id:a.id===o.id};},fs.readFileSync(p).toString('base64'));
  await page.setInputFiles('#rpFile',p);await page.waitForFunction(()=>REP.on,null,{timeout:20000});const opened=await page.evaluate(()=>({on:REP.on,robots:SPLIT.c.length}));
  await page.evaluate(()=>repStop(true));return {name,size,same,opened};});
// video: drawing on, a few seconds, then saved
await step('video',async()=>{await page.evaluate(()=>{window.__noDraw=false;});
  await page.evaluate(()=>document.querySelector('#rpList .rp-row [data-a=video]').click());await page.waitForFunction(()=>REP.on&&REP.video,null,{timeout:20000});await page.waitForTimeout(3500);
  const [dl]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.evaluate(()=>repVideoStop(true))]);const p=await dl.path();
  return {name:dl.suggestedFilename(),size:fs.statSync(p).size,back:await page.evaluate(()=>menuOpen&&mScreen==='replays'&&!REP.on)};});
// splitscreen: both players' robots are recorded and played back
await step('split',async()=>{await page.evaluate(()=>{window.__noDraw=true;closeMenu();startSplit('match');});await page.waitForFunction(()=>SPLIT&&SPLIT.c.length===2&&match.on,null,{timeout:60000});await page.waitForTimeout(5000);
  await page.evaluate(()=>document.getElementById('b-match').click());await page.waitForTimeout(800);await page.evaluate(()=>endSplit());
  const meta=await page.evaluate(async()=>{const m=(await repList())[0];return {mode:m.mode,robots:m.robots.map(r=>[r.id,r.robot,r.alliance])};});
  await page.evaluate(async()=>{const L=await repList();repWatch(await repGet(L[0].id),false);});await page.waitForFunction(()=>REP.on&&SPLIT.c.length===3,null,{timeout:30000});await page.waitForTimeout(1500);
  const w=await page.evaluate(()=>({robots:SPLIT.c.slice(1).map(c=>[c.S.robot,c.S.alliance]),blue:allianceTeams('blue').filter(Boolean),red:allianceTeams('red').filter(Boolean),bot:document.getElementById('rbBot').textContent}));
  await page.evaluate(()=>repStop(true));return {meta,w};});
await step('after',async()=>{await page.evaluate(()=>{window.__noDraw=true;});return await page.evaluate(()=>({split:!!SPLIT,own:playerMesh.visible,match:match.on,replayClass:document.body.classList.contains('replay'),rec:REC.on}));});
await browser.close();
const ok=R.record.rec&&R.record.frames>100&&R.saved.n===1&&R.saved.mode==='single'&&R.saved.robots[0][0]==='5829'&&R.saved.score.blue>=R.record.score[0]&&R.saved.score.red>=R.record.score[1]&&R.saved.dur>8&&
  /Single ?player/.test(R.list.text)&&/5829/.test(R.list.text)&&R.list.buttons.join()==='Watch replay,Video,File'&&
  !R.watch.menu&&R.watch.robots===1&&R.watch.robot==='5829'&&R.watch.ownHidden&&R.watch.err<0.01&&R.watch.moved>0.3&&R.watch.balls&&R.watch.bar&&R.watch.teams.filter(Boolean).length===1&&
  Math.abs(R.seek.t-5)<0.01&&R.mouse.speed===2&&R.mouse.cam==='top'&&R.mouse.playing&&Math.abs(R.mouse.frac-0.5)<0.08&&R.mouse.paused&&R.seek.err<0.05&&R.keys.cam!==R.keys.cam0&&R.keys.stillReplay&&
  /\.dtreplay$/.test(R.file.name)&&R.file.size>1000&&R.file.same.diff===0&&R.file.same.frames[0]===R.file.same.frames[1]&&R.file.opened.on&&
  /\.webm$/.test(R.video.name)&&R.video.size>1000&&R.video.back&&R.split.meta.mode==='split'&&R.split.meta.robots.length===2&&R.split.meta.robots.some(r=>r[1]==='9995'&&r[2]==='red')&&R.split.w.robots.length===2&&R.split.w.red.join()==='9995'&&R.split.w.blue.join()==='5829'&&/5829|9995/.test(R.split.w.bot)&&!R.after.split&&R.after.own&&!R.after.match&&!R.after.replayClass&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
