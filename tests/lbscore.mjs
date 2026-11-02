// Exercise match completion through the page and HTTP boundary; future solo scores are own-alliance totals.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),posts=[],errors=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:600,height:400}});
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
    if(u.includes('/api/lb')){if(r.request().method()==='POST'){posts.push(JSON.parse(r.request().postData()));return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,improved:false,best:999})});}return r.fulfill({contentType:'application/json',body:'{"entries":[]}'});}
    return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',driverName:'Score regression'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.evaluate(()=>{window.__lbTest=1;closeMenu();startFromMenu('free');paused=true;setCam('ds');});
  for(const [alliance,blue,red] of [['blue',231,87],['red',231,87],['red',300,0]]){
    await page.evaluate(({alliance,blue,red})=>{S.alliance=alliance;GAME.score.blue=blue;GAME.score.red=red;Object.assign(match,{on:true,over:false,phase:'post',post:0,t0:simTime,t:0});matchTick(.01);clearTimeout(resultsTimer);},{alliance,blue,red});
    await page.waitForFunction(()=>!UPD.saving);
  }
  assert.deepEqual(posts.map(p=>p.value),[231,87,0]);assert.ok(posts.every(p=>p.rv===3&&p.board==='match'&&p.view==='ds'));
  const before=posts.length;await page.evaluate(()=>startSplit('free'));await page.waitForFunction(()=>!!SPLIT);await page.evaluate(()=>lbMatch(999));await page.waitForTimeout(100);assert.equal(posts.length,before,'splitscreen remains unranked');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({scores:posts.map(p=>p.value),revision:posts[0].rv}));console.log('PASS blue/red/zero own-alliance totals, revision and unranked splitscreen ERRORS []');
}finally{await browser.close();}
