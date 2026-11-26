// Current AUTO choices: manual driving in shared matches; imported PathPlanner in single player.
// No native signaling dependency here. Online transport is tested by online/netstable/serverroom.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const vendor=new URL('./vendor/',import.meta.url),fixtures=new URL('./pplib/',import.meta.url);
const dir=path.resolve(process.argv[2]||'dist'),errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:700}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:new URL(f,vendor).pathname,contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_am:1,robot:'9995',field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive',alliance:'blue',station:2}));localStorage.removeItem('drivetrainer5829pp');window.__noDraw=true;});
 await page.goto('file://'+dir+'/index.html',{waitUntil:'commit'});
 await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:200000});
 const single=await page.evaluate(()=>{nav('single');return {pressed:document.querySelector('#spAuto [aria-pressed="true"]').dataset.a,disabled:$('spAuto').querySelector('[data-a="pp"]').disabled,options:[...$('spAuto').querySelectorAll('[data-a]')].map(b=>b.dataset.a)};});
 assert.deepEqual(single,{pressed:'drive',disabled:true,options:['drive','pp']});
 const files=[];for(const [sub,names]of [['autos',['Fixture Drive.auto']],['paths',['Neutral Loop.path']]])for(const n of names)files.push([n,await fs.readFile(new URL(sub+'/'+n,fixtures),'utf8')]);
 await page.evaluate(async files=>{nav('autos');await ppaImport(files.map(([n,t])=>new File([t],n)),false);PPA.sel='Fixture Drive';S.ppAuto=PPA.sel;saveS();nav('single');},files);
 assert.equal(await page.locator('#spAuto [data-a="pp"]').isEnabled(),true);
 {const tab=page.locator('#scr-single .fit-tabs button[data-fit="1"]');if(await tab.isVisible())await tab.click();}   // a tabbed setup screen's second page holds the start and auto picks (from 1000x700 up both pages show side by side)
 await page.click('#spAuto [data-a="pp"]');
 assert.deepEqual(await page.evaluate(()=>[S.autoMode,autoModeNow(),JSON.parse(localStorage.getItem('drivetrainer5829')).autoMode]),['pp','pp','pp']);
 // The imported plan really starts from the single-player picker, not only the Autos screen's Run button.
 const planned=await page.evaluate(()=>{startFromMenu('match');paused=true;for(let i=0;i<4000;i++)__sim.step();return {mode:autoModeNow(),name:PPA.run?.name||PPA.last?.name,paths:(PPA.run?.paths||PPA.last?.paths||[]).length};});
 assert.equal(planned.mode,'pp');assert.equal(planned.name,'Fixture Drive');assert.ok(planned.paths>0);
 // Shared contexts must sanitize a single-player plan; it cannot silently drive either player in AUTO.
 const split=await page.evaluate(async()=>{if(match.on)$('b-match').click();S.autoMode='pp';S.p2={robot:'5829',alliance:'blue',station:3,auto:'pp'};await startSplit('match');paused=true;
  const before=SPLIT.c.map(c=>[c.player.x,c.player.y]);for(let i=0;i<4000;i++)__sim.step();return {modes:SPLIT.c.map(c=>{let m;netInCtx(c,()=>m=autoModeNow());return m;}),phase:match.phase,moved:SPLIT.c.map((c,i)=>Math.hypot(c.player.x-before[i][0],c.player.y-before[i][1])),options:['p1Auto','p2Auto'].map(id=>[...($(id)?.querySelectorAll('[data-a]')||[])].map(b=>b.dataset.a))};});
 assert.deepEqual(split.modes,['drive','drive']);assert.equal(split.phase,'auto');assert.ok(split.moved.every(d=>d<.1));assert.deepEqual(split.options,[[],[]]);
 const shared=await page.evaluate(()=>{if(match.on)$('b-match').click();endSplit();S.autoMode='pp';netBegin('host');ONL.code='TEST';nav('online');const out={info:netInfo().auto,roster:netRosterNow().map(r=>r.auto),options:[...($('lbyAuto')?.querySelectorAll('[data-a]')||[])].map(b=>b.dataset.a)};netLeave(true);return out;});
 assert.equal(shared.info,'drive');assert.ok(shared.roster.every(m=>m==='drive'));assert.deepEqual(shared.options,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({single,planned,split,shared}));
 console.log('PASS current AUTO picker, imported single-player plan and manual shared-match fallback ERRORS []');
}finally{await browser.close();}
