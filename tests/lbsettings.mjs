// Leaderboard fairness: a ranked run uses the real robot. Every setting that changes how the robot or the field plays
// (mass and inertia = the chosen robot's own values, bumpers, grip either way, battery, speed, turn rate, current limits,
// steer tuning, Pro steering, speed limit, fuel count, game pieces, hopper net, drill tolerance) must be at
// its default, and it must stay there for the whole match: a setting changed mid-match and put back still keeps the run
// off the board. Preferences (view, graphics, controls, field-centric, auto-align, aim aids, defender) stay free.
// "Leaderboard settings" puts every one back. Each score and replay carries the settings it used (AUTO mode included).
// AUTO defaults to "I drive" (an old saved robot-AUTO default is switched once); the 9995 CAD-height option is gone.
//   node tests/lbsettings.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;
const browser=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const ctx=await browser.newContext({ viewport:{width:900,height:560} });const errs=[];let posts=0,lastBody=null;
await ctx.route('**/*',async r=>{const q=r.request(),u=q.url();
  if(/\/api\/lb/.test(u)){const h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'};if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
    if(q.method()==='POST'){posts++;lastBody=JSON.parse(q.postData()||'{}');return r.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({ok:true,best:5,improved:true,rank:20,ts:1})});}
    return r.fulfill({status:200,headers:h,contentType:'application/json',body:'{"board":"match","entries":[]}'});}
  for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
  if(u.startsWith('file://')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();return r.abort();});
await ctx.addInitScript(()=>{window.__lbTest=true;localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,_mv:2,mass:58.97,moi:6.905,field:'rebuilt',alliance:'blue',station:2,askedName:true,driverName:'Fair',quality:'low',arena:false,autoMode:'shoot',tallCAD:true}));});
const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
await page.goto('file://'+path.resolve(arg)+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});await page.evaluate(()=>{window.__noDraw=true;});
const R=await page.evaluate(()=>{const out={stock:lbWhyNot(),locked:{},free:{},auto:S.autoMode,am:S._am,tallGone:!('tallCAD' in S)&&!SCHEMA.some(f=>f.k==='tallCAD'),autoDefault:DEFAULTS.autoMode};
  const tryK=(k,v)=>{const was=S[k];S[k]=v;const w=lbWhyNot();S[k]=was;return w;};
  // each locked setting, changed either way where it has a direction (lighter, smaller, less grip, more grip, ...)
  const P=ROBOTS[S.robot];
  for(const [k,v] of [['mass',P.mass-10],['mass',P.mass+5],['moi',P.moi-2],['bumperIn',30],['mu',0.9],['mu',1.4],['battR',12],['speedAt12',6.0],['rotCap','custom'],['rotCap','code'],
    ['supplyLimit',60],['supplyLimit',30],['slipCurrent',150],['steerKP',140],['steerKD',0.8],['pro',true],['speedLimit',60],['fuelCount',48],['net',false],['tol','easy'],['tol','hard']])
    out.locked[k+'='+v]=tryK(k,v);
  {const was=piecesOn;piecesOn=false;out.locked['pieces=off']=lbWhyNot();piecesOn=was;}
  for(const [k,v] of [['fov',50],['eye',1.9],['fieldCentric',false],['autoAlign',false],['aimAssist',false],['deadband',0],['defLevel','hard'],['defSpeed',5],['sound',true],['quality','high'],['rumbleStr',0],['padFlip',true],['headTrack',false],['autoMode','drive']])
    out.free[k+'='+v]=tryK(k,v);
  // mass and inertia follow the chosen robot: 9995's own values are stock for 9995, 5829's are not
  const r0=S.robot;S.robot='9995';const Q=ROBOTS['9995'];const m0=S.mass,i0=S.moi;S.mass=Q.mass;S.moi=Q.moi;out.r9995own=lbWhyNot();S.mass=m0;S.moi=i0;out.r9995with5829=lbWhyNot();S.robot=r0;
  // the button puts every locked setting back (and the robot's own mass / inertia)
  S.mass=40;S.moi=3;S.battR=12;S.tol='easy';S.fuelCount=96;S.pro=true;S.net=false;out.beforeFix=lbWhyNot();lbWatch();out.fixEnabled=!document.getElementById('lbFix').disabled;document.getElementById('lbFix').click();
  out.afterFix={why:lbWhyNot(),mass:S.mass,moi:S.moi,battR:S.battR,tol:S.tol,fuel:S.fuelCount,net:S.net,pro:S.pro};return out;});
// a match where the mass was lowered for a moment in the middle and put back: not counted, and nothing is posted
await page.evaluate(()=>startFromMenu('match'));await page.waitForTimeout(1500);
await page.evaluate(()=>{S.mass=35;});await page.waitForTimeout(700);await page.evaluate(()=>{S.mass=ROBOTS[S.robot].mass;});await page.waitForTimeout(700);
R.midNow=await page.evaluate(()=>lbWhyNot());
await page.evaluate(()=>{match.phase='post';match.post=0.05;});await page.waitForFunction(()=>match.over,null,{timeout:20000});await page.waitForTimeout(1500);
R.midMsg=await page.evaluate(()=>document.getElementById('rsLb').textContent);R.midPosts=posts;
// the next match, stock all the way: it is posted
await page.evaluate(()=>{document.getElementById('results').classList.remove('on');startFromMenu('match');});await page.waitForTimeout(2500);
await page.evaluate(()=>{match.phase='post';match.post=0.05;});await page.waitForFunction(()=>match.over,null,{timeout:20000});await page.waitForTimeout(2000);
R.cleanMsg=await page.evaluate(()=>document.getElementById('rsLb').textContent);R.cleanPosts=posts;R.sentCfg=lastBody&&lastBody.cfg;
R.repCfg=await page.evaluate(()=>REC.lastRep&&REC.lastRep.cfg);
console.log(JSON.stringify(R,null,1));await browser.close();
const lockedOk=Object.values(R.locked).every(w=>/Settings changed/.test(w)),freeOk=Object.values(R.free).every(w=>w==='');
const ok=R.stock===''&&R.auto==='drive'&&R.am===1&&R.tallGone&&R.autoDefault==='drive'&&R.sentCfg&&R.sentCfg.auto==='drive'&&R.sentCfg.stock===true&&R.sentCfg.mass===58.97&&R.repCfg&&R.repCfg.stock===true&&R.repCfg.auto==='drive'&&lockedOk&&freeOk&&R.r9995own===''&&/mass/.test(R.r9995with5829)&&/mass/.test(R.beforeFix)&&R.fixEnabled&&R.afterFix.why===''&&R.afterFix.mass===ROBOT_MASS_5829()&&
  R.midNow===''&&/during the match/.test(R.midMsg)&&/mass/.test(R.midMsg)&&R.midPosts===0&&R.cleanPosts===1&&!/not counted/.test(R.cleanMsg)&&!errs.length;
function ROBOT_MASS_5829(){return 58.97;}
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
