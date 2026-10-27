// PathPlanner autos end to end: import .auto/.path files through the Autos screen, run each in a practice-match AUTO and
// check what the robot code would do. 9995: a drive-only auto tracks its path and finishes on plan; event markers start
// and cancel their commands where the robot code does (a marker at the very end of a path is cut off when the path
// ends); a never-ending command in a sequence stops the rest of the auto; a missing path file runs nothing.
// 5829: a path then "shoot" (AimAtTarget + shooting, withTimeout 5) aims and scores.   node tests/ppauto.mjs <dist>
import { chromium } from 'playwright';
import fs from 'node:fs';import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname,FIX=new URL('./pplib', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const files=[...fs.readdirSync(FIX+'/autos').map(f=>FIX+'/autos/'+f),...fs.readdirSync(FIX+'/paths').map(f=>FIX+'/paths/'+f)];
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });const errs=[],R={};
async function open(robot){const page=await browser.newPage({ viewport:{ width:1000, height:700 } });page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',quality:'low',askedName:true,autoMode:'shoot',_am:1}));localStorage.removeItem('drivetrainer5829pp');},robot);
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:200000});
  // the files go through the same importer the Autos screen's file pickers call
  await page.evaluate(async D=>{nav('autos');await ppaImport(D.map(([n,t])=>new File([t],n)),false);},files.map(f=>[path.basename(f),fs.readFileSync(f,'utf8')]));
  return page;}
// run one auto through the Autos screen's Run button and step 21 s of match time
const runAuto=(page,name)=>page.evaluate(n=>{PPA.sel=n;ppaUi();const check=PPA.check.problems.map(p=>(p.fatal?'FATAL ':p.info?'info ':'')+p.msg);
  piecesOn=false;$('ppRun').click();window.__noDraw=1;paused=true;for(let i=0;i<4000*21;i++)__sim.step();const L=PPA.last;
  return {check,fatal:L.fatal,finished:L.finished,tEnd:L.tEnd,hits:L.hits,fuel:L.fuel,paths:L.paths.map(p=>({name:p.name,planned:+p.planned.toFixed(3),actual:p.actual==null?null:+p.actual.toFixed(3),avgCm:+(p.err/Math.max(1,p.n)*100).toFixed(1),maxCm:+(p.errMax*100).toFixed(1),endCm:p.endErr==null?null:+(p.endErr*100).toFixed(1),rotDeg:+(p.rotMax*180/Math.PI).toFixed(1),hits:p.hits.length})),
    log:L.log.map(e=>[e.t,e.what,e.name]),repShown:!$('ppRep').hidden,repText:$('ppRepBody').textContent.slice(0,120)};},name);
{const page=await open('9995');
  for(const a of ['Fixture Drive','Fixture 9995 Markers','Fixture Never Ends'])R[a]=await runAuto(page,a);
  // an auto the robot code cannot build: Run is disabled; started anyway from a match (Settings > AUTO), it runs nothing and says why
  R['Fixture Missing']=await page.evaluate(()=>{PPA.sel='Fixture Missing';ppaUi();const disabled=$('ppRun').disabled,check=PPA.check.problems.map(p=>(p.fatal?'FATAL ':'')+p.msg);
    S.autoMode='pp';S.ppAuto=PPA.sel;startFromMenu('match');paused=true;for(let i=0;i<4000*21;i++)__sim.step();return {disabled,check,fatal:PPA.last.fatal,name:PPA.last.name,paths:PPA.last.paths.length};});
  await page.close();}
{const page=await open('5829');R['Fixture 5829 Shoot']=await runAuto(page,'Fixture 5829 Shoot');await page.close();}
for(const [k,v] of Object.entries(R))console.log(k,JSON.stringify(v));console.log('ERRORS',JSON.stringify(errs));
const ev=(r,what,name)=>r.log.filter(e=>e[1]===what&&e[2]===name).map(e=>e[0]);
const D=R['Fixture Drive'],M=R['Fixture 9995 Markers'],N=R['Fixture Never Ends'],X=R['Fixture Missing'],F=R['Fixture 5829 Shoot'];
const checks={
  // follows the trajectory: finishes when its planned time is up, within 10 cm all the way, 5 cm at the end, no field hits
  drive:D.paths.length===1&&Math.abs(D.paths[0].actual-D.paths[0].planned)<0.05&&D.paths[0].maxCm<10&&D.paths[0].endCm<5&&D.hits===0&&D.finished!=null&&D.repShown,
  // extend at 0, intake from its marker to its zone end (cancelled), the end-of-path shot cut off by the path ending, then 4 s of shooting
  markers:ev(M,'start','extend intake').length===1&&ev(M,'start','intake').length===1&&ev(M,'interrupted','intake').length===1&&ev(M,'interrupted','intake')[0]>ev(M,'start','intake')[0]&&
    ev(M,'start','Control All Shooting').length===1&&ev(M,'interrupted','Control All Shooting').length===1&&ev(M,'interrupted','Control All Shooting')[0]-ev(M,'start','Control All Shooting')[0]<0.05&&
    ev(M,'finished','Shoot With Timeout').length===1&&Math.abs(ev(M,'finished','Shoot With Timeout')[0]-ev(M,'start','Shoot With Timeout')[0]-4)<0.05&&M.fuel.shot>0&&M.finished!=null&&
    M.check.some(c=>c.includes('very end of Markers Run')),
  // intake never ends, so the path never runs and AUTO ends with it still running
  never:N.paths.length===0&&N.finished==null&&ev(N,'interrupted','intake').length===1&&N.check.some(c=>c.includes('"intake" never finishes')),
  missing:X.disabled&&X.name==='Fixture Missing'&&!!X.fatal&&X.paths===0&&X.check.some(c=>c.startsWith('FATAL Missing path')),
  shoot5829:F.paths.length===1&&ev(F,'start','shoot').length===1&&ev(F,'finished','shoot').length===1&&F.fuel.shot>0&&F.fuel.scoredAuto>0};
console.log(JSON.stringify(checks));const ok=Object.values(checks).every(Boolean)&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
