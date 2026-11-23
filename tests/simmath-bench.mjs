// Simulation cost of the page's deterministic Math functions (src/sim_math.js: sin, cos, exp, log, atan, atan2, tanh, hypot)
// against the browser's own, in one page: a six-driver room on the full field (all fuel), scripted driving with intakes, the
// same start state for every run, alternating A/B rounds. Reports milliseconds of physics per 20 ms frame and the calls per
// frame; timing only, never a pass threshold.
//   node tests/simmath-bench.mjs [dist] [rounds]
import path from 'node:path';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';
const site=await serveSite(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),rounds=+(process.argv[3]||6),errors=[];
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
    if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith(site.origin)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',arena:false,alliance:'blue',station:2}));});
  await page.goto(site.origin);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const r=await page.evaluate(async rounds=>{
    netBegin('host');ONL.peer={destroy(){}};ONL.code='BENCH';paused=true;closeMenu();
    const spots=[[5.2,3,0],[5.2,5,0],[11.3,3,Math.PI],[11.3,5,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
    for(let id=1;id<6;id++){let c=null;const end=performance.now()+30000;while(!c&&performance.now()<end){c=netAddCtx({name:'D'+id,robot:id%2?'9995':'5829',alliance:id%2?'red':'blue',station:id%3+1,auto:'off'},id);if(!c)await new Promise(r=>setTimeout(r,50));}if(!c)throw Error('Missing driver '+id);c.remote=false;}
    for(const c of SPLIT.c)netInCtx(c,()=>{const [x,y,th]=spots[c.netId]||spots[0];Object.assign(player,{x,y,th,vx:0,vy:0,w:0});resetMech();hopClear();});
    CDOWN.t=0;simSeed=4242;spawnBalls();rebuildBallMesh();
    const moves=[{ly:-.9,rx:.5},{lx:.8,rx:-.7},{ly:.7},{rx:.9},{lx:-.6,ly:-.6},{},{ly:-.8,rx:-.3},{lx:.5,ly:.5,rx:.6}],origin=simTime;
    pollInput=()=>{const m=moves[(Math.floor((simTime-origin)/.35)+(CUR.netId||0))%moves.length];Object.assign(stick,{lx:m.lx||0,ly:m.ly||0,rx:m.rx||0,a:false,b:false});RS.want=true;RS.shoot=false;RS.eject=false;RS.retract=false;};
    const names=['sin','cos','exp','log','atan','atan2','tanh','hypot'],own=Object.fromEntries(names.map(k=>[k,SimMath[k]])),browserTrig=SimMath.native,
      use=v=>{for(const k of names)Math[k]=v[k];},run=frames=>{simLoad(start);const t0=performance.now();for(let f=0;f<frames;f++)for(let i=0;i<80;i++)step();return (performance.now()-t0)/frames;};
    const start=simSave(),calls={};use(Object.fromEntries(names.map(k=>[k,function(){calls[k]=(calls[k]||0)+1;return own[k].apply(null,arguments);}])));run(25);
    const perFrame=Object.fromEntries(names.map(k=>[k,Math.round((calls[k]||0)/25)]));
    use(own);run(40);use(browserTrig);run(40);   // warm both
    const rows={own:[],browser:[]};for(let k=0;k<rounds;k++)for(const [name,v] of k%2?[['browser',browserTrig],['own',own]]:[['own',own],['browser',browserTrig]]){use(v);rows[name].push(run(100));}
    use(own);simLoad(start);return {rows,perFrame,drivers:SPLIT.c.filter(c=>!c.ghost).length,fuel:balls.length};},rounds);
  const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
  console.log(JSON.stringify({drivers:r.drivers,fuel:r.fuel,callsPerFrame:r.perFrame,msPerFrameOwn:r.rows.own.map(x=>+x.toFixed(2)),msPerFrameBrowser:r.rows.browser.map(x=>+x.toFixed(2))}));
  console.log('median ms per 20 ms frame: page functions '+med(r.rows.own).toFixed(2)+', browser functions '+med(r.rows.browser).toFixed(2)+' ('+((med(r.rows.own)/med(r.rows.browser)-1)*100).toFixed(1)+' %)');
}finally{await browser.close();await site.close();}
console.log('ERRORS',JSON.stringify(errors));
