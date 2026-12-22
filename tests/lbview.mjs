// Actual client rules with a mocked leaderboard: only uninterrupted DS attempts can post.
import {chromium} from 'playwright';import path from 'node:path';import fs from 'node:fs';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';
const VENDOR=fileURLToPath(new URL('./vendor',import.meta.url)),dir=path.resolve(process.argv[2]||fileURLToPath(new URL('../dist',import.meta.url)));
const built=fs.readFileSync(path.join(dir,'index.html'),'utf8'),setupHint=built.match(/<div class="mhint">Leaderboard runs count in ([\s\S]*?)<\/div>/)?.[1].replace(/<[^>]+>/g,'');
assert.match(setupHint||'',/^Driver station view only\.$/);assert.doesNotMatch(built,/Driver station or Chase view/);
if(process.argv.includes('--copy-only')){console.log('LEADERBOARD DS-ONLY SETUP COPY VERIFIED');process.exit(0);}
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1280,height:760}}),errs=[],posts=[];page.on('pageerror',e=>errs.push(e.message));
try{
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
  if(u.includes('/api/lb')){if(r.request().method()==='POST'){const b=JSON.parse(r.request().postData()||'{}');posts.push(b);return r.fulfill({json:{ok:true,best:b.value,improved:true}});}return r.fulfill({json:{board:'match',entries:[{name:'A',robot:'5829',value:500,ts:1},{name:'B',robot:'5829',value:400,ts:2},{name:'T',robot:'5829',value:300,ts:3},{name:'D',robot:'5829',value:200,ts:4}]}});}
  return /^(file:|data:|blob:)/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',driverName:'T'}));localStorage.setItem('drivetrainer5829lbest',JSON.stringify({'gates|5829':.5}));});
 await page.goto(pathToFileURL(path.join(dir,'index.html')).href);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:240000});
 const R={legacyCache:await page.evaluate(()=>({ranked:Object.keys(LBEST),old:JSON.parse(localStorage.getItem('drivetrainer5829lbest'))}))};assert.deepEqual(R.legacyCache.ranked,[],'Old cached attempts have no DS-only provenance');assert.equal(R.legacyCache.old['gates|5829'],.5,'Do not delete old personal data');
 await page.evaluate(()=>{window.__lbTest=1;closeMenu();startFromMenu('free');setCam('ds');match.t0=simTime;for(let i=0;i<4000;i++)__sim.step();lbMatch(321);});await page.waitForTimeout(400);
 assert.equal(posts.length,1);assert.equal(posts[0].view,'ds');assert.equal(posts[0].robot,'5829');assert.equal(posts[0].value,321);R.dsText=await page.evaluate(()=>$('rsLb').textContent);assert.match(R.dsText,/new best/);
 await page.evaluate(()=>{match.t0=simTime;setCam('chase');for(let i=0;i<2000;i++)__sim.step();setCam('ds');for(let i=0;i<2000;i++)__sim.step();lbMatch(400);});await page.waitForTimeout(200);
 R.mixedText=await page.evaluate(()=>$('rsLb').textContent);assert.match(R.mixedText,/Chase view/);assert.equal(posts.length,1,'Returning from Chase cannot restore the match');
 await page.evaluate(()=>{setCam('chase');match.t0=simTime;for(let i=0;i<2000;i++)__sim.step();lbMatch(401);});await page.waitForTimeout(200);assert.equal(posts.length,1,'A full Chase match cannot post');
 await page.evaluate(()=>{match.t0=simTime;setCam('top');for(let i=0;i<1000;i++)__sim.step();setCam('ds');for(let i=0;i<1000;i++)__sim.step();lbMatch(402);});await page.waitForTimeout(200);
 R.topText=await page.evaluate(()=>$('rsLb').textContent);assert.match(R.topText,/Overhead view/);assert.equal(posts.length,1);
 R.direct=await page.evaluate(async()=>{setCam('chase');LBEST['snaps|5829']=2;const a=await lbSubmit('match',999),b=await lbSubmit('gates',.2);lbSyncBest();delete LBEST['snaps|5829'];return {a,b};});await page.waitForTimeout(200);assert.deepEqual(R.direct,{a:null,b:null});assert.equal(posts.length,1,'Direct and cached submissions are blocked outside DS');
 R.badDrill=await page.evaluate(()=>{setCam('ds');const n=Object.keys(LBEST).length;lbDrill('gates',5,1);return Object.keys(LBEST).length-n;});assert.equal(R.badDrill,0,'Drill overlapping Chase cannot become a cached ranked best');
 await page.evaluate(()=>{for(let i=0;i<8000;i++)__sim.step();lbDrill('gates',12.3,1.5);});await page.waitForTimeout(400);
 const drill=posts.find(p=>p.board==='gates');assert.ok(drill);assert.equal(drill.view,'ds');assert.equal(drill.value,12.3);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(LBEST_KEY))['gates|5829']),12.3);
 
 // a setting changed early in an attempt and put back still keeps it off the board: snaps and cycles gave the check their average, so only
 // the last second or two of the attempt counted
 R.early=await page.evaluate(()=>{paused=true;const out={},hold=s=>{const {x,y,th}=player;for(let i=0;i<s*4000;i++){Object.assign(player,{x,y,th,vx:0,vy:0,w:0});__sim.step();}},at=(p,th)=>Object.assign(player,{x:p.x,y:p.y,th,vx:0,vy:0,w:0}),limit=v=>{S.speedLimit=v;lbWatch();};
  const run=(m,early)=>{setMode(m);codes.add('KeyW');for(let k=0;k<40&&!(m==='snaps'?snapState:cycleState).done;k++){if(k<2)limit(early?50:100);else limit(100);
    if(m==='snaps'){at(snapZone(),snapState.seq[snapState.i].th);hold(0.4);}else{const C=cycleState;if(C.phase==='toPick'){at(C.pick,C.pick.th||0);hold(0.6);}else{at(C.score,C.score.th);hold(0.5);}}}
    codes.delete('KeyW');const done=(m==='snaps'?snapState:cycleState).done,got=LBEST[m+'|5829'];delete LBEST[m+'|5829'];return [done,got!==undefined];};
  for(const m of ['snaps','cycles'])out[m]={changed:run(m,true),stock:run(m,false)};setMode('free');return out;});
 for(const m of ['snaps','cycles']){assert.deepEqual(R.early[m].changed,[true,false],m+': an attempt that began at half speed is ranked');assert.deepEqual(R.early[m].stock,[true,true],m+': a stock attempt is not ranked');}
 await page.evaluate(()=>{match.t0=simTime;for(let i=0;i<4000;i++)__sim.step();lbMatch(403);});await page.waitForTimeout(400);assert.ok(posts.some(p=>p.board==='match'&&p.value===403),'A new uninterrupted DS match remains eligible');assert.ok(posts.every(p=>p.view==='ds'));
 await page.evaluate(()=>{openMenu();nav('leader');});await page.waitForTimeout(600);R.board=await page.evaluate(()=>({all:!!document.querySelector('#lbRobots [data-r="all"]'),robot:LB.robot,rows:[...document.querySelectorAll('#lbTab tr')].slice(1).map(t=>t.className)}));assert.equal(R.board.all,false);assert.equal(R.board.robot,'5829');for(let i=0;i<3;i++)assert.match(R.board.rows[i],new RegExp('p'+(i+1)));assert.doesNotMatch(R.board.rows[3],/p\d/);
 R.policyCpuMs=await page.evaluate(()=>{const t=performance.now();for(let i=0;i<100000;i++)rankedViewSince(simTime-2);return performance.now()-t;});assert.deepEqual(errs,[]);console.log(JSON.stringify({R,posts,errors:errs}));console.log('PASS DS matches/drills, sticky non-DS rejection, submission guards, cache provenance, robot tabs and podium ERRORS []');
}finally{await browser.close();}
