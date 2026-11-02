// Leaderboard recordings: a practice match that lands in its robot's top 10 posts its recording (with the upload key the
// leaderboard gave the run; if the server cannot take it, it is kept and retried later),
// leaderboard gave the run), keeps it in this browser for good, and the leaderboard shows a Replay link next to the driver's
// name that plays the run (back to the leaderboard after) and works as a shared ?replay= link.   node tests/lbreplay.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const browser=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const ctx=await browser.newContext({ viewport:{width:900,height:560} });const errs=[],R={};
// the leaderboard API stand-in: one board, the posted run is #1 and may attach its recording
let uploaded=null,putQ=null,putFail=0,putTries=0,postBody=null,postRefuse=false;const ID='5829_4c6561_123';
await ctx.route('**/*',async r=>{const q=r.request(),u=q.url();
  if(/\/api\/lb/.test(u)){const h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS','Access-Control-Allow-Headers':'Content-Type'},m=q.method(),U=new URL(u);
    if(m==='OPTIONS')return r.fulfill({status:204,headers:h});
    if(m==='POST'){postBody=JSON.parse(q.postData()||'{}');}
    if(m==='POST'&&postRefuse)return r.fulfill({status:409,headers:h,contentType:'application/json',body:'{"error":"reload the page to post scores"}'});
    if(m==='POST')return r.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({ok:true,best:40,improved:true,rank:1,ts:123,repKey:'k'.repeat(32)})});
    if(m==='PUT'){putTries++;if(putFail>0){putFail--;return r.fulfill({status:500,headers:h,body:'{}'});}putQ=Object.fromEntries(U.searchParams);uploaded=q.postDataBuffer();return r.fulfill({status:200,headers:h,contentType:'application/json',body:'{"ok":true}'});}
    if(U.searchParams.get('rep'))return uploaded?r.fulfill({status:200,headers:h,contentType:'application/octet-stream',body:uploaded}):r.fulfill({status:404,headers:h,body:'{}'});
    return r.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({board:'match',entries:[{name:'Lea',robot:'5829',value:40,ts:123,...(uploaded?{rep:ID}:{})},{name:'Other',robot:'5829',value:20,ts:99}]})});}
  for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
  if(u.startsWith('file://')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();return r.abort();});
await ctx.addInitScript(()=>{window.__lbTest=true;if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',station:2,askedName:true,driverName:'Lea',quality:'low',arena:false,autoMode:'shoot',_am:1}));});
const open=async url=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|status of 500|status of 409/.test(m.text()))errs.push('console: '+m.text());});   // 500: the server-down case this test sets up
  await p.goto(url,{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;};
const page=await open(URL0);await page.evaluate(()=>{window.__noDraw=true;});
const step=async(name,fn)=>{try{R[name]=await fn();}catch(e){R[name]='ERROR '+e.message.split('\n')[0];}console.log(name,JSON.stringify(R[name]).slice(0,300));};
await step('match',async()=>{putFail=3;await page.evaluate(()=>startFromMenu('match'));await page.waitForTimeout(6000);
  await page.evaluate(()=>{match.phase='post';match.post=0.05;});await page.waitForFunction(()=>match.over,null,{timeout:20000});
  // the server is down for all three tries: the upload is kept and retried later
  for(let i=0;i<80&&putTries<3;i++)await page.waitForTimeout(250);await page.waitForTimeout(500);
  const failed={tries:putTries,uploaded:!!uploaded,pending:await page.evaluate(()=>lbPend().length),msg:await page.evaluate(()=>document.getElementById('rsLb').textContent),rv:postBody&&postBody.rv};
  await page.evaluate(()=>lbPendRetry());for(let i=0;i<60&&!uploaded;i++)await page.waitForTimeout(250);
  return {failed,uploaded:uploaded?uploaded.length:0,q:putQ,pendingAfter:await page.evaluate(()=>lbPend().length)};});
await step('file',async()=>page.evaluate(async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const rep=await repUnpack(b.buffer);const L=await repList();
  return {frames:rep.frames.length,robots:rep.robots.map(r=>r.robot),keep:L.find(m=>m.id===rep.id).keep===true};},uploaded?uploaded.toString('base64'):''));
await step('board',async()=>{await page.evaluate(()=>{document.getElementById('results').classList.remove('on');openMenu();nav('leader');});
  await page.waitForFunction(()=>document.querySelector('#lbTab a.lbrep'),null,{timeout:15000});
  return await page.evaluate(()=>{const a=document.querySelector('#lbTab a.lbrep');return {row:a.closest('tr').textContent.replace(/\s+/g,' '),href:a.getAttribute('href'),links:document.querySelectorAll('#lbTab a.lbrep').length};});});
await step('play',async()=>{await page.evaluate(()=>document.querySelector('#lbTab a.lbrep').click());await page.waitForFunction(()=>REP.on&&SPLIT&&SPLIT.c.length>1,null,{timeout:20000});
  const on=await page.evaluate(()=>({robots:SPLIT.c.length-1,menu:menuOpen}));await page.keyboard.press('Escape');await page.waitForTimeout(500);
  return {...on,back:await page.evaluate(()=>menuOpen&&mScreen==='leader'&&!REP.on)};});
await step('link',async()=>{const p2=await open(URL0+'?replay=match/'+ID);await p2.evaluate(()=>{window.__noDraw=true;});await p2.waitForFunction(()=>REP.on&&SPLIT&&SPLIT.c.length>1,null,{timeout:30000});
  return await p2.evaluate(()=>({on:REP.on,robots:SPLIT.c.length-1,url:location.search}));});
// a score the server refuses (an outdated page) says so, not "offline"
await step('refused',async()=>{postRefuse=true;await page.evaluate(()=>{document.getElementById('results').classList.remove('on');startFromMenu('match');});await page.waitForTimeout(4000);
  await page.evaluate(()=>{match.phase='post';match.post=0.05;});await page.waitForFunction(()=>match.over,null,{timeout:20000});await page.waitForTimeout(1500);
  return await page.evaluate(()=>document.getElementById('rsLb').textContent);});
await browser.close();
const ok=/newer version/.test(R.refused)&&!/offline/.test(R.refused)&&R.match.failed.tries===3&&!R.match.failed.uploaded&&R.match.failed.pending===1&&/retries automatically/.test(R.match.failed.msg)&&R.match.failed.rv===3&&R.match.pendingAfter===0&&
  R.match.uploaded>1000&&R.match.q&&R.match.q.name==='Lea'&&R.match.q.robot==='5829'&&R.match.q.ts==='123'&&
  R.file.frames>50&&R.file.robots.join()==='5829'&&R.file.keep&&R.board.links===1&&/Lea/.test(R.board.row)&&/\?replay=match\/5829_4c6561_123$/.test(R.board.href)&&
  R.play.robots===1&&!R.play.menu&&R.play.back&&R.link.on&&R.link.robots===1&&R.link.url===''&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
