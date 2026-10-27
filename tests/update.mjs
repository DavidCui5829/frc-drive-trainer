// Updates: an open tab checks version.json and, when a newer build is deployed, must reload before playing on. In the
// menus the reload screen shows at once (and takes the keyboard); during a match only a banner shows, and the screen
// comes when the match ends. The same build shows nothing.   node tests/update.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',askedName:true,quality:'low',arena:false}));
  window.__updTest=true;window.__served='same';const f=window.fetch;window.fetch=(u,o)=>String(u).startsWith('version.json')?Promise.resolve(new Response(JSON.stringify({build:window.__served==='same'?window.BUILD:'newer-build'}))):f(u,o);});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});await page.evaluate(()=>{window.__noDraw=true;window.BUILD=window.BUILD||'this-build';});
const st=()=>page.evaluate(()=>({dlg:!document.getElementById('updDlg').hidden,ban:!document.getElementById('updBan').hidden}));
const R={};
await page.evaluate(()=>updCheck());await page.waitForTimeout(1500);R.same=await st();
// a newer build while a match runs: banner only; when the match is over: the reload screen
await page.evaluate(()=>{startFromMenu('match');window.__served='newer';updCheck();});await page.waitForTimeout(1500);R.inMatch=await st();
await page.evaluate(()=>{match.phase='post';match.post=0.05;});await page.waitForFunction(()=>match.over,null,{timeout:20000});await page.waitForTimeout(1500);R.afterMatch=await st();
// it takes the keyboard (Esc does not open the menu behind it) and the button reloads
const m0=await page.evaluate(()=>menuOpen);await page.keyboard.press('Escape');await page.waitForTimeout(300);R.escBlocked=await page.evaluate(m=>menuOpen===m&&!document.getElementById('updDlg').hidden,m0);
await Promise.all([page.waitForNavigation({timeout:20000}),page.click('#updGo')]);R.reloaded=true;
console.log(JSON.stringify(R));await browser.close();
const ok=!R.same.dlg&&!R.same.ban&&R.inMatch.ban&&!R.inMatch.dlg&&R.afterMatch.dlg&&!R.afterMatch.ban&&R.escBlocked&&R.reloaded&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
