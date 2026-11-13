import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist');   // the deployed copy (separate asset files) on a free port
const out='dist/ui-review';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(120000);await page.addInitScript(()=>{window.__noDraw=true;});   // a UI review: the 3D field is not drawn (software rendering made screenshots time out)
await page.route('**/*',route=>{const name=route.request().url().split('/').pop();if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:'tests/vendor/'+name,contentType:'application/javascript'});{const u=route.request().url();return (u.startsWith(SITE.origin)||/^(data:|blob:)/.test(u))?route.continue():route.abort();}});   // outside requests (fonts, CDNs) never reach the network: a blocked one would stall the page's load event
await page.goto(SITE.origin,{waitUntil:'domcontentloaded',timeout:180000});   // the page's own readiness checks follow; software rendering can hold the load event past 30 s
await page.waitForFunction(()=>typeof window.nav==='function');
await page.waitForFunction(()=>!document.getElementById('loader')||document.getElementById('loader').hidden,{},{timeout:120000});
await page.evaluate(()=>{S.askedName=true;closeNameDlg();openMenu();});
const results=[];
for(const size of [{width:1440,height:900},{width:390,height:844},{width:1366,height:768}]){
 await page.setViewportSize(size);
 for(const screen of ['single','drills','plan','multi','online']){
  const elapsed=await page.evaluate(s=>{const t=performance.now();nav(s);return performance.now()-t;},screen);await page.waitForTimeout(100);
  const result=await page.evaluate(()=>{const root=planOpen?document.querySelector('#plan .card'):document.querySelector('#scr-'+mScreen);const r=root.getBoundingClientRect();return {width:r.width,height:r.height,overflow:root.scrollWidth>innerWidth+1};});assert.equal(result.overflow,false,screen);
  if(screen==='multi')assert.equal(await page.locator('#scr-multi .mpctl').isVisible(),false);
  if(size.width===1440)await page.screenshot({path:`${out}/clean-${screen}.png`});
  results.push({screen,size,elapsed,...result});
  await page.evaluate(()=>nav('back'));assert.equal(await page.evaluate(()=>mScreen),'home');
 }
 for(const screen of ['single','multi','online']){
  await page.evaluate(s=>nav(s),screen);
  const section=page.locator(`#scr-${screen} .fit-tabs button`).nth(1);if(await section.isVisible())await section.click();
  assert.equal(await page.locator('#startMap').isVisible(),true);
  assert.equal(await page.locator('#spPlace').count(),0);
  const map=await page.locator('#startMap').boundingBox();assert.ok(map&&map.width>100&&map.height>50);
  const before=await page.evaluate(()=>startCfg().th);await page.keyboard.down('j');await page.waitForFunction(old=>startCfg().th!==old,before,{timeout:10000}).catch(async e=>{console.log('TURN FAILURE',await page.evaluate(()=>({screen:mScreen,menuOpen,rotHold,th:startCfg().th,update:!document.getElementById('updDlg').hidden,active:document.activeElement.outerHTML})));throw e;});await page.keyboard.up('j');
  await page.locator('#startMap').focus();const y=await page.evaluate(()=>startCfg().y);await page.keyboard.press('ArrowUp');assert.notEqual(await page.evaluate(()=>startCfg().y),y);await page.keyboard.press('Enter');
  const p=await page.locator('#startMap').boundingBox();await page.mouse.move(p.x+p.width*.2,p.y+p.height*.5);await page.mouse.down();await page.mouse.move(p.x+p.width*.22,p.y+p.height*.65);await page.mouse.up();
  if(size.width===390)await page.screenshot({path:`${out}/clean-${screen}-compact.png`});
 }
}
await page.evaluate(()=>{nav('single');nav('drills');nav('single');nav('plan');nav('drills');nav('back');});assert.equal(await page.evaluate(()=>mScreen),'home');
await page.evaluate(()=>{nav('plan');document.querySelector('.plan-guide-toggle').click();});await page.screenshot({path:`out/guide.png`.replace('out',out)});
assert.deepEqual(errors,[]);fs.writeFileSync(`${out}/clean-results.json`,JSON.stringify({results,errors},null,2));console.log('PASS: 15 layout checks; 9 field keyboard/drag checks; sibling Back; no page errors.');await browser.close();
