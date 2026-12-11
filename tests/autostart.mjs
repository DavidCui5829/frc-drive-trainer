// Manual AUTO from every starting spot, both alliances: no uncommanded drive, firing or structure impact.
// Legacy back-up-and-shoot AUTO was removed in 02a3aaa. Imported PathPlanner motion is tested in ppauto.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);const rob=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[],R={};
for(const al of ['blue','red']){
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });page.on('pageerror',e=>errs.push('PAGE: '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(([r,a])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,askedName:true,quality:'low',alliance:a,autoMode:'drive',_am:1,matchAudio:false,net:false}));},[rob,al]);
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
  R[al]=await page.evaluate(()=>{window.__noDraw=1;closeMenu();const out={};
    for(const [id] of RB_START_PRESETS){if(typeof startPreset==='function'?!startPreset(id):true)continue;
      startFromMenu('match');const P=player,s0=GAME.shotsFired;const initial=[P.x,P.y];let hits=0,maxTravel=0,lastC=P.contact;
      // Simulate through AUTO into teleop; count uncommanded movement and structure impacts.
      for(let i=0;i<4000*25;i++){__sim.step();maxTravel=Math.max(maxTravel,Math.hypot(P.x-initial[0],P.y-initial[1]));if(P.contact!==lastC){lastC=P.contact;hits++;}}
      out[id]={hits,maxTravel,mode:autoModeNow(),phase:match.phase,shots:GAME.shotsFired-s0,end:[+P.x.toFixed(2),+P.y.toFixed(2)]};if(match.on)$('b-match').click();}
    return out;});
  await page.close();}
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const all=Object.values(R).flatMap(o=>Object.entries(o));const ok=all.length>=10&&all.every(([k,v])=>v.hits===0&&v.shots===0&&v.maxTravel<.1&&v.mode==='drive'&&v.phase==='teleop')&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
