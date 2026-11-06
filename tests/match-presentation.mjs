// Built-app match presentation and original lifecycle integration, with real WebGL geometry.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const vendor=fileURLToPath(new URL('./vendor/',import.meta.url)),out=path.resolve('dist/ui-review');
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1536,height:864},reducedMotion:'reduce'}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/*',route=>{const url=route.request().url(),name=url.split('/').pop();if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});if(url.startsWith('file:')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();return route.abort();});
await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'}));});
const state=()=>page.evaluate(()=>{const crowd=arena.children.filter(o=>o.isInstancedMesh&&o.material?.isMeshLambertMaterial);return {crowd:crowd.map(o=>o.visible),staff:staffGroup.visible,hint:$('hint').hidden,arena:arena.visible,people:crowd.length+1,structures:arena.children.filter(o=>!crowd.includes(o)&&o!==staffGroup).length,phase:match.phase,over:match.over,on:match.on};});
const check=async hidden=>{const s=await state();assert.equal(s.crowd.length,2);assert.equal(s.people,3);assert.deepEqual(s.crowd,[!hidden,!hidden]);assert.equal(s.staff,!hidden);assert.equal(s.hint,hidden);assert.equal(s.arena,true);assert.ok(s.structures>10);return s;};
const draw=()=>page.evaluate(()=>{updateHud(performance.now());updateCamera(0);renderMain();});
try{
 await page.goto(pathToFileURL(path.resolve('dist/index.html')).href,{waitUntil:'domcontentloaded'});
 console.log('MATCH PAGE LOADED');
 for(let attempt=0;attempt<8;attempt++){
  try{await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:30000});break;}
  catch(error){console.log('LOAD STATE '+JSON.stringify(await page.evaluate(()=>({robot:window.__robotLoaded,map:typeof FMAP!=='undefined'&&FMAP.ready,loader:typeof LD!=='undefined'&&LD.done,text:document.body.innerText.slice(-700)}))));if(attempt===7)throw error;}
 }
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;window.__cdownTest=1;S.arena=true;arena.visible=true;startFromMenu('match');updateHud(performance.now());updateCamera(0);renderMain();});
 await check(true);assert.ok(await page.locator('#cdown').isVisible());assert.ok(await page.locator('#bcast').isVisible());
 await page.screenshot({path:path.join(out,'match-no-crowd-countdown.png')});
 await page.evaluate(()=>{CDOWN.t=0;CDOWN.goAt=0;cdownDraw();match.phase='teleop';match.t=120;updateHud(performance.now());renderMain();});await check(true);
 await page.screenshot({path:path.join(out,'match-no-crowd-teleop.png')});
 await page.evaluate(()=>{openPause();pmDo('controls');});assert.ok(await page.locator('#help').isVisible());await check(true);
 await page.evaluate(()=>{closeHelp();closePause();fullReset();});await draw();await check(true);
 await page.evaluate(()=>{match.over=true;});await draw();await check(false);
 await page.evaluate(()=>fullReset());await draw();await check(true);
 await page.evaluate(()=>startFromMenu('free'));await draw();await check(false);
 // Real split-screen launch uses the already loaded first-player model for both seats.
 await page.evaluate(()=>{S.p2={robot:'5829'};startSplit('match');});
 await page.waitForFunction(()=>!!SPLIT,null,{timeout:90000});
 await page.evaluate(()=>{updateHud(performance.now());renderSplit(0);});
 assert.equal(await page.evaluate(()=>!!SPLIT),true);await check(true);
 await page.evaluate(()=>{endSplit();startFromMenu('free');});await draw();await check(false);
 const stats=await page.evaluate(()=>{const before={t:match.t,score:{...GAME.score}},start=performance.now();for(let i=0;i<100000;i++)scene.onBeforeRender();return {calls:100000,callbacksMs:performance.now()-start,unchanged:match.t===before.t&&JSON.stringify(GAME.score)===JSON.stringify(before.score)};});
 assert.ok(stats.unchanged);assert.deepEqual(errors,[]);
 console.log('MATCH PRESENTATION VERIFIED '+JSON.stringify({singleplayer:true,splitscreen:true,help:true,countdown:true,restart:true,restore:true,...stats,errors}));
}finally{await browser.close();}
