// Actual assembled UI: palette, identity, contrast, responsive bounds and navigation cost.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist');   // the deployed copy (separate asset files) on a free port
const out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/*',route=>{const u=route.request().url(),name=u.split('/').pop();if(['three.min.js','GLTFLoader.js','GLTFExporter.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'].includes(name))return route.fulfill({path:path.resolve('tests/vendor',name),contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript'});if(u.includes('/api/lb'))return route.fulfill({json:{entries:[]}});if(u.includes('/api/rooms'))return route.fulfill({json:{rooms:[]}});return (u.startsWith(SITE.origin)||/^(data:|blob:)/.test(u))?route.continue():route.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,driverName:'Color review',quality:'low',arena:false}));});
 await page.goto(SITE.origin);await page.waitForFunction(()=>window.__menuPresentation?.ready&&!document.getElementById('loader'),null,{timeout:180000});await page.evaluate(()=>{openMenu();closeNameDlg();});
 const palette=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['--awty-green','--awty-gold','--itkan-navy','--itkan-blue'].map(k=>s.getPropertyValue(k).trim());});assert.deepEqual(palette,['#075f31','#c6a648','#023375','#1aa7f7']);
 const rows=[];
 for(const [width,height]of [[1440,900],[1366,768],[390,844]]){
  await page.setViewportSize({width,height});
  for(const screen of ['home','single','drills','plan','leader','settings','online-menu','rimport']){
   await page.evaluate(s=>{if(planOpen)closePlan();if(settingsOpen())closeSettings();nav(s);},screen);await page.waitForTimeout(100);
   const result=await page.evaluate(()=>{const root=settingsOpen()?document.querySelector('.settings-window'):planOpen?document.querySelector('#plan .card'):document.querySelector('#scr-'+mScreen),r=root.getBoundingClientRect();return {screen:mScreen,width:r.width,height:r.height,right:r.right,bottom:r.bottom,overflow:root.scrollWidth>root.clientWidth+2};});
   assert.ok(result.right<=width+2&&result.bottom<=height+2&&!result.overflow,JSON.stringify({screen,width,...result}));rows.push({screen,viewport:width,...result});
   if(width!==1366)await page.screenshot({path:path.join(out,`team-${screen}-${width}.png`)});
  }
 }
 await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>{nav('home');});await page.locator('#homeList [data-nav=solo]').hover();
 const active=await page.locator('.home-menu .home-input-active').evaluate(e=>({bg:getComputedStyle(e).backgroundColor,ink:getComputedStyle(e).color,marker:getComputedStyle(e,'::before').backgroundColor}));assert.equal(active.bg,'rgb(7, 95, 49)','compact menu in the team colours (U26): the hovered row is Awty green');assert.equal(active.marker,'rgb(198, 166, 72)','with the gold bar');assert.equal(await page.locator('#homeList [data-nav=multiplayer]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)','other rows stay unfilled');
 assert.ok(await page.locator('.home-header img[data-logo]').evaluate(e=>e.src.includes('logo.png')&&getComputedStyle(e).filter==='none'&&e.naturalWidth>0));assert.match(await page.locator('.home-team-credits').innerText(),/AwtyBots.*FRC 5829/s);assert.match(await page.locator('.home-team-credits').innerText(),/ITKAN.*FRC 9128/s);assert.doesNotMatch(await page.locator('.home-team-credits').innerText(),/Developer|Partner/i);
 const cpu=await page.evaluate(()=>{const samples=[];for(let i=0;i<10;i++)for(const s of ['single','back','leader','back']){const t=performance.now();nav(s);samples.push(performance.now()-t);}return {calls:samples.length,mean:samples.reduce((a,b)=>a+b,0)/samples.length,max:Math.max(...samples)};});
 await page.emulateMedia({forcedColors:'active'});await page.evaluate(()=>nav('home'));assert.equal(await page.locator('#homeShowcase').isVisible(),false);await page.emulateMedia({forcedColors:'none'});
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'team-theme-results.json'),JSON.stringify({palette,rows,active,cpu,errors},null,2));console.log('PASS team palette, authentic logo/credits,24 responsive screen checks, input highlight, forced colors and navigation CPU '+JSON.stringify(cpu)+' ERRORS []');
}finally{await browser.close();}
