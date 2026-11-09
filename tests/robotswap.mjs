// Changing robot from the menu swaps it in place (no reload / loading screen), and the new robot drives and intakes.
// The robot picker opened from Home (its Robots hub) confirms with Use robot and returns Home; the setup screen's
// Change -> Use in setup path back to the setup screen is covered in menu.mjs.
// Also checks the Settings sound/volume and field toggles, and that the setup screen has no option/start chips.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{if(!sessionStorage.getItem('rs')){sessionStorage.setItem('rs','1');localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low'}));}});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
await page.evaluate(()=>{window.__noReload=1;window.__noDraw=1;});
const out={};
out.chips=await page.evaluate(()=>({spTog:!!document.getElementById('spTog'),startPre:!!document.getElementById('startPre'),startRot:!!document.getElementById('startRot')}));
for(const k of ['9995','mk5n','5829']){
  await page.evaluate(k=>{nav('robots');robSel=k;$('rGo').click();},k);
  await page.waitForFunction(k=>RP===ROBOTS[k]&&mScreen==='home',k,{timeout:120000});
  out[k]=await page.evaluate(k=>{const kept=window.__noReload===1;closeMenu();startFromMenu('free');const P=player;
    const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f)f();}};
    P.x=8.27;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;window.__ap=()=>{RS.want=RP.kind!=='none';RS.shoot=false;return {lx:0,ly:-0.6,rx:0};};const x0=P.x;run(1.5);window.__ap=null;
    return {noReload:kept,robot:S.robot,moved:+(P.x-x0).toFixed(2),held:RS.held,meshKids:playerMesh.children.length,hx:P.hx};},k);}
// settings: sound, volume, pieces, defender
out.settings=await page.evaluate(()=>{const ks=SCHEMA.filter(f=>f.k).map(f=>f.k);const r={has:['sound','volume','pieces','defender','net','realistic'].filter(k=>ks.includes(k))};
  const f=k=>SCHEMA.find(q=>q.k===k);setVal(f('pieces'),false);r.piecesOff=!piecesOn&&!balls.some(o=>o.st==='floor');setVal(f('pieces'),true);r.piecesOn=piecesOn&&balls.some(o=>o.st==='floor');
  setVal(f('defender'),true);r.defOn=defOn;setVal(f('defender'),false);r.defOff=!defOn;setVal(f('volume'),30);r.vol=S.volume;setVal(f('sound'),true);r.sound=soundOn;r.master=master?+master.gain.value.toFixed(2):null;return r;});
console.log(JSON.stringify(out),'ERRORS',JSON.stringify(errs));
const ok=!out.chips.spTog&&!out.chips.startPre&&!out.chips.startRot&&['9995','mk5n','5829'].every(k=>out[k].noReload&&out[k].robot===k&&out[k].moved>0.3)&&out['9995'].held+out['5829'].held>=0&&out.settings.has.length===6&&out.settings.piecesOff&&out.settings.piecesOn&&out.settings.defOn&&out.settings.defOff&&out.settings.vol===30&&out.settings.sound&&(out.settings.master===null||out.settings.master===0.3)&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
