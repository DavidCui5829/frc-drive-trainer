// Full built app: presentation changes do not alter the simulator-owned data.
import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist'),ORIGIN=SITE.origin;   // the build given (dist), on a free local port
const vendor=fileURLToPath(new URL('./vendor/',import.meta.url)),out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'}),errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/*',route=>{const url=route.request().url(),name=url.split('/').pop();if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});if(url.startsWith(ORIGIN)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();return route.abort();});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
try{
 await page.goto(ORIGIN,{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done&&window.SingleplayerLabels,null,{timeout:200000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;});await page.evaluate(()=>document.fonts.ready);
 for(const screen of ['single','leader','replays']){
  await page.evaluate(screen=>{openMenu();nav(screen,false);},screen);await page.waitForTimeout(100);
  const labels=await page.locator('#scr-'+screen).innerText();assert.doesNotMatch(labels,/practice[\s-]+match/i,screen+' terminology');
  if(screen==='leader'){assert.equal(await page.locator('#lbBoards [data-b=match]').textContent(),'Singleplayer');assert.equal(await page.locator('#lbBoards [data-b=match]').getAttribute('data-b'),'match','Leaderboard identity preserved');await page.screenshot({path:path.join(out,'singleplayer-leaderboard.png')});}
 }
 await page.evaluate(()=>{openSettings();});await page.waitForTimeout(50);assert.doesNotMatch(await page.locator('#drawer').innerText(),/practice[\s-]+match/i,'Settings terminology');await page.evaluate(()=>closeSettings());
 await page.evaluate(()=>{closeMenu();mode='free';match.on=true;match.over=false;GAME.score.blue=154;GAME.score.red=111;GAME.fuel.blue=154;GAME.fuel.red=111;});
 const apply=async(phase,time)=>page.evaluate(({phase,time})=>{match.phase=phase;match.t=time;updateBcast();return {time:match.t,phase:match.phase,score:{...GAME.score},fuel:{...GAME.fuel},phaseIndex:rbHubPhase().idx};},{phase,time});
 const cases=[['auto',7,''],['teleop',137,'Transition'],['teleop',124,'Shift 2'],['teleop',85,'Shift 3'],['teleop',60,'Shift 4'],['teleop',35,'Shift 5'],['teleop',25,'Endgame']];
 for(const [width,height,label] of [[1920,1080,'desktop'],[1366,768,'laptop'],[390,844,'mobile']]){
  await page.setViewportSize({width,height});
  for(const [phase,time,caption] of cases){
   const before=await apply(phase,time);assert.equal(before.time,time);assert.equal(before.phase,phase);assert.deepEqual(before.score,{blue:154,red:111});assert.deepEqual(before.fuel,{blue:154,red:111});
   assert.equal(await page.locator('#bcTitle').textContent(),'Singleplayer');assert.equal(await page.locator('#bcClock').textContent(),Math.floor(time/60)+':'+String(time%60).padStart(2,'0'));
   assert.equal(await page.locator('#bcScB').textContent(),'154');assert.equal(await page.locator('#bcScR').textContent(),'111');assert.equal(await page.locator('#bcHubB').textContent(),'154');assert.equal(await page.locator('#bcHubR').textContent(),'111');
   if(phase==='auto')assert.ok(await page.locator('#bcPhase').isHidden(),'Auto has no teleop shift strip');else assert.match(await page.locator('#bcPhase').textContent(),new RegExp('^'+caption+' ·'));
   for(const id of ['bcast','bcTitle','bcClock','bcScB','bcScR','bcHubB','bcHubR','bcTeamsB','bcTeamsR']){
    const bounds=await page.locator('#'+id).boundingBox();assert.ok(bounds&&bounds.x>=-1&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1,id+' fits '+label);
   }
   assert.ok(await page.locator('#bcScB').evaluate(el=>getComputedStyle(el).fontFamily.includes('Inter')),'Broadcast font loaded');
   if(phase==='auto'||caption==='Transition'||caption==='Endgame')await page.screenshot({path:path.join(out,'broadcast-'+(phase==='auto'?'auto':caption.toLowerCase())+'-'+label+'.png')});
  }
 }
 // the pause menu names the time on the scoreboard (it read a hidden panel's clock: "0:00 left" all match)
 assert.equal(await page.evaluate(()=>{match.phase='teleop';match.t=122.6;updateBcast();openPause();const t=$('pmNote').textContent;closePause();return t+' '+$('bcClock').textContent;}),'Teleop · 2:03 left 2:03');
 await page.evaluate(()=>{match.over=true;updateBcast();});assert.equal(await page.locator('#bcTitle').textContent(),'Singleplayer · Final');
 await page.evaluate(()=>{openPause();});await page.waitForTimeout(0);assert.doesNotMatch(await page.locator('#pauseMenu').innerText(),/practice[\s-]+match/i,'Pause terminology');
 const stats=await page.evaluate(()=>{const start=performance.now();for(let i=0;i<1000;i++)updateBcast();return {hudCallsMs:performance.now()-start,labelStats:SingleplayerLabels.stats};});
 assert.deepEqual(errors,[]);console.log('BROADCAST + SINGLEPLAYER UI VERIFIED '+JSON.stringify({viewports:3,phaseCases:21,...stats,errors}));
}finally{await browser.close();}
