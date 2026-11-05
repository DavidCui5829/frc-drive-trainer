import {chromium} from 'playwright';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});page.on('pageerror',e=>console.log('ERROR',e.message));page.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('Menu field'))console.log(m.text());});
await page.route('**/*',route=>{const name=route.request().url().split('/').pop();if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:'tests/vendor/'+name,contentType:'application/javascript'});return route.continue();});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
await page.goto('http://127.0.0.1:8000');await page.waitForFunction(()=>window.__menuPresentation?.ready,null,{timeout:120000});await page.evaluate(()=>{openMenu();closeNameDlg();});const snapshot=await page.evaluate(()=>window.__exportMenuField(1920,1080));fs.writeFileSync('assets/menu-field.png',Buffer.from(snapshot.split(',')[1],'base64'));await page.screenshot({path:'dist/ui-review/whole-field-home.png'});console.log('HOME',await page.evaluate(()=>window.__menuPresentation.stats));await page.evaluate(()=>nav('news'));await page.screenshot({path:'dist/ui-review/news-clean.png'});await browser.close();

