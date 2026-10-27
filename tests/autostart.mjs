// Practice-match AUTO ("backs up and shoots its preload") from every starting spot on the line, both alliances: the
// robot must not run into the trench, bumps or anything else on the way, and must fire its preload.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);const rob=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[],R={};
for(const al of ['blue','red']){
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });page.on('pageerror',e=>errs.push('PAGE: '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(([r,a])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3,askedName:true,quality:'low',alliance:a,autoMode:'shoot',_am:1,matchAudio:false,net:false}));},[rob,al]);
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
  R[al]=await page.evaluate(()=>{window.__noDraw=1;closeMenu();const out={};
    for(const [id] of START_PRESETS){if(typeof startPreset==='function'?!startPreset(id):true)continue;
      startFromMenu('match');const P=player,s0=GAME.shotsFired;let hits=0,hardest=0,lastC=P.contact;
      // the 20 s auto: count wall / structure impacts (robot-robot contact is not possible here, no defender)
      for(let i=0;i<4000*17;i++){__sim.step();if(P.contact!==lastC){lastC=P.contact;hits++;}}
      out[id]={hits,shots:GAME.shotsFired-s0,end:[+P.x.toFixed(2),+P.y.toFixed(2)]};if(match.on)$('b-match').click();}
    return out;});
  await page.close();}
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const all=Object.values(R).flatMap(o=>Object.entries(o));const ok=all.length>=10&&all.every(([k,v])=>v.hits===0&&v.shots>=1)&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
