// Owner page in a browser: it draws the activity log, replay views and the boards from the API, and a driver name is
// only ever text (a name like <img onerror> does not run).   node tests/admin.mjs
import { chromium } from 'playwright';import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);process.env.VERCEL_URL='drive-trainer-5829-abc123def-team.vercel.app';
const fn=require('../deploy/api/admin.js');const html=await new Promise(ok=>fn({method:'GET',headers:{host:process.env.VERCEL_URL}},{setHeader(){},status(){return this;},send:ok}));
const bad='<img src=x onerror="window.__pwned=1">';const now=Date.now(),iso=t=>new Date(t).toISOString();
const API={'/api/lb?logs=1&ap=2':{logs:[{at:iso(now-6e4),k:'new best',board:'match',robot:'5829',name:'ishaan',value:887,rank:1,was:875,page:1},{at:iso(now-12e4),k:'score refused',board:'match',robot:'9995',name:bad,value:300,why:'reload the page to post scores',page:0},{at:iso(now-18e4),k:'replay posted',board:'match',robot:'5829',name:'David',ts:now-2e5,kb:820}],total:3},
  '/api/lb?views=1&ap=2':{views:[{at:iso(now-3e4),board:'match',run:{robot:'5829',name:'David',ts:now-2e5},viewer:'Koal'},{at:iso(now-4e4),board:'match',run:{robot:'5829',name:'David',ts:now-2e5},viewer:bad}],total:2},
  '/api/lb?board=match&ap=2':{board:'match',entries:[{value:887,robot:'5829',name:'ishaan',ts:now-6e4},{value:885,robot:'5829',name:'David',ts:now-2e5,rep:'5829_4461766964_'+(now-2e5)}]}};
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:800}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/admin')return r.fulfill({body:html,contentType:'text/html'});const d=API[u.pathname+u.search];return d?r.fulfill({body:JSON.stringify(d),contentType:'application/json'}):r.abort();});
await page.goto('https://owner.test/admin');await page.waitForFunction(()=>/updated/.test(document.getElementById('st').textContent),null,{timeout:10000});
const R=await page.evaluate(()=>({logRows:document.querySelectorAll('#logRows tr').length,refusedText:document.getElementById('logRows').textContent.includes('reload the page'),
  viewRows:document.querySelectorAll('#viewRows tr').length,topRun:document.querySelector('#byRun tr td').textContent,topRunViews:document.querySelector('#byRun tr td.num').textContent,
  watch:(document.querySelector('#boards a')||{}).href||null,noRep:document.getElementById('boards').textContent.includes('none'),imgs:document.querySelectorAll('img').length,pwned:!!window.__pwned,
  scrollX:document.documentElement.scrollWidth>document.documentElement.clientWidth}));
await page.click('nav button[data-t="views"]');R.viewsShown=await page.evaluate(()=>!document.getElementById('t-views').hidden&&document.getElementById('t-log').hidden);
await page.click('nav button[data-t="log"]');await page.fill('#q','ishaan');R.filtered=await page.evaluate(()=>document.querySelectorAll('#logRows tr').length);
console.log(JSON.stringify(R));await browser.close();
const ok=R.logRows===3&&R.refusedText&&R.viewRows===2&&R.topRun==='David'&&R.topRunViews==='2'&&/\?replay=match\/5829_4461766964_/.test(R.watch)&&R.noRep&&R.imgs===0&&!R.pwned&&!R.scrollX&&R.viewsShown&&R.filtered===1&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
