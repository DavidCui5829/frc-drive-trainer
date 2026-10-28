// Leaderboard rules on the page (server faked, nothing is posted for real): a match or drill attempt counts only in
// driver-station view the whole way; the score posts when the match ends and the results footer says what happened;
// the board has one tab per robot (no "All") and the top three rows are gold / silver / bronze.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
const posts=[];
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' });
  if(u.includes('/api/lb')){if(r.request().method()==='POST'){const b=JSON.parse(r.request().postData()||'{}');posts.push(b);return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,best:b.value,improved:true})});}
    return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({board:'match',entries:[{name:'A',robot:'5829',value:500,ts:1},{name:'B',robot:'5829',value:400,ts:2},{name:'T',robot:'5829',value:300,ts:3},{name:'D',robot:'5829',value:200,ts:4}]})});}
  if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',driverName:'T'}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const wait=ms=>page.waitForTimeout(ms);const R={};
await page.evaluate(()=>{window.__lbTest=1;closeMenu();startFromMenu('free');window.__noDraw=1;});
// 1) whole match in DS view -> posted with view ds and the robot being driven
R.ds=await page.evaluate(()=>{setCam('ds');match.t0=simTime;for(let i=0;i<4000;i++)__sim.step();lbMatch(321);return 1;});await wait(600);
R.dsText=await page.evaluate(()=>$('rsLb').textContent);R.post1=posts[0]||null;
// 2) chase for part of the match -> not posted, footer names the view
await page.evaluate(()=>{match.t0=simTime;setCam('chase');for(let i=0;i<2000;i++)__sim.step();setCam('ds');for(let i=0;i<2000;i++)__sim.step();lbMatch(400);});await wait(400);
R.chaseText=await page.evaluate(()=>$('rsLb').textContent);R.postsAfterChase=posts.length;
// 3) a drill attempt that began before the camera came back to DS -> not ranked; a later full-DS attempt -> ranked
R.drillBad=await page.evaluate(()=>{const n=Object.keys(LBEST).length;lbDrill('gates',5,1.0);return Object.keys(LBEST).length-n;});
await page.evaluate(()=>{for(let i=0;i<4000*2;i++)__sim.step();lbDrill('gates',12.3,1.5);});await wait(600);
R.drillPost=posts.find(p=>p.board==='gates')||null;
// 4) board: per-robot tabs only, opens on the driven robot, podium classes
await page.evaluate(()=>{openMenu();nav('leader');});await wait(800);
await page.screenshot({path:dir+'/lb_podium.png'});R.board=await page.evaluate(()=>({all:!!document.querySelector('#lbRobots [data-r="all"]'),robot:LB.robot,rows:[...document.querySelectorAll('#lbTab tr')].slice(1).map(t=>t.className)}));
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=R.post1&&R.post1.view==='ds'&&R.post1.robot==='5829'&&R.post1.value===321&&/new best/.test(R.dsText)&&/Chase view/.test(R.chaseText)&&R.postsAfterChase===1&&R.drillBad===0&&R.drillPost&&R.drillPost.value===12.3&&
  !R.board.all&&R.board.robot==='5829'&&/p1/.test(R.board.rows[0])&&/p2/.test(R.board.rows[1])&&/p3/.test(R.board.rows[2])&&!/p\d/.test(R.board.rows[3]||'')&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
