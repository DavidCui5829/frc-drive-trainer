// post-match results screen: blue win, red win, tie from the match state; Start/Next clears it and the score
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[];
for(const [w,h] of [[1280,760],[820,620]]){
const page = await browser.newPage({ viewport: { width: w, height: h } });page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,uiOff:true,p2:{robot:'9995',alliance:'red',station:2}}));});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.keyboard.press('Enter');
for(const [nm,ab,tb,ar,tr] of [['blue',6,40,3,22],['red',2,10,8,31],['tie',4,20,4,20]]){
  const st=await page.evaluate(([ab,tb,ar,tr])=>{if(!match.on)$('b-match').click();match.over=true;match.phase='over';GAME.autoFuel={blue:ab,red:ar};GAME.score={blue:ab+tb,red:ar+tr};GAME.fuel={blue:ab+tb+3,red:ar+tr};showResults();
    const r=$('results');return {on:r.classList.contains('on'),banB:$('rsBanB').textContent,banR:$('rsBanR').textContent,scB:$('rsScB').textContent,scR:$('rsScR').textContent,teamsB:$('rsTeamsB').textContent,teamsR:$('rsTeamsR').textContent,tab:$('rsTab').textContent,
      overflow:[...r.querySelectorAll('.rs-n,.rs-ban,.rs-prog,.rs-card,.rs-tab')].some(e=>e.scrollWidth>e.clientWidth+2)};},[ab,tb,ar,tr]);
  console.log(w,nm,JSON.stringify(st));if(!st.on)errs.push('CHECK: results not shown');if(st.overflow)errs.push('CHECK: text clipped at '+w+'x'+h);
  if(nm==='blue'&&!(st.banB.includes('Winner')&&!st.banR))errs.push('CHECK: blue winner banner');if(nm==='red'&&!(st.banR.includes('Winner')&&!st.banB))errs.push('CHECK: red winner banner');if(nm==='tie'&&!(st.banB==='Tie'&&st.banR==='Tie'))errs.push('CHECK: tie banners');
  await page.waitForTimeout(400);await page.screenshot({path:dir+`/results_${nm}_${w}.png`});}
const after=await page.evaluate(()=>{fullReset();return {on:$('results').classList.contains('on'),score:GAME.score,phase:match.phase};});
console.log('after reset',JSON.stringify(after));if(after.on||after.score.blue||after.score.red)errs.push('CHECK: reset leaves results or score');
await page.close();}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
