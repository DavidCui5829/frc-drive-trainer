// Compact menu (U23, luq: "make the UI look more like the older MoSim-type UI"): on both games the main menu is one
// small dark rounded panel over the field with the six rows Singleplayer, Multiplayer, Robot, Leaderboard, Replays,
// Settings; each hub opens IN PLACE (same panel, same left edge) with a gold-light title first and Back last; the selection
// is the AwtyBots-green row with a thin gold bar (U26: the team colours of the live site, which replaced U23's neutral
// grey row + white bar); both games have a field picture behind the panel (U29); keyboard and D-pad walk the list; it fits
// at 375 and 1440 px.
// usage: node tests/compact-menu.mjs dist
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';
const SITE=await serveSite(process.argv[2]||'dist');
const out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),errors=[];
const MAIN=['Singleplayer','Multiplayer','Robot','Leaderboard','Replays','Settings'];
const SUBS={solo:['Singleplayer',['Practice','Drills','Training plan','Back']],multiplayer:['Multiplayer',['Splitscreen','Online','LAN','Back']],robot:['Robot',['Choose robot','Robot Builder','Autos','Back']]};
async function open(game,viewport){
  const p=await browser.newPage({viewport,reducedMotion:'reduce'});p.on('pageerror',e=>errors.push(game+': '+e.message));
  await p.route('**/*',r=>{const u=r.request().url(),f=u.split('/').pop();if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(f))return r.fulfill({path:path.resolve('tests/vendor',f),contentType:'application/javascript'});if(u.includes('/api/rooms'))return r.fulfill({json:{rooms:[]}});if(u.includes('/api/lb'))return r.fulfill({json:{entries:[]}});return (u.startsWith(SITE.origin)||/^(blob:|data:)/.test(u))?r.continue():r.abort();});
  await p.addInitScript(g=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',game:g,askedName:true,driverName:'Driver',quality:'low',arena:false}));},game);
  await p.goto(SITE.origin+(game==='reefscape'?'/?game=reefscape':'/'));
  await p.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&!document.getElementById('loader')&&typeof FM!=='undefined',null,{timeout:240000});
  await p.evaluate(()=>{menuStarted=false;if(!menuOpen)openMenu();nav('home',false);});await p.waitForTimeout(150);
  return p;
}
const firstLine=b=>b.innerText.split('\n')[0].trim();
const panel=p=>p.evaluate(()=>{const c=document.querySelector('#scr-home .home-menu'),r=c.getBoundingClientRect(),s=getComputedStyle(c);
  return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height,bg:s.backgroundColor,radius:parseFloat(s.borderTopLeftRadius)};});
const rows=p=>p.evaluate(()=>[...document.querySelectorAll('#homeList button.mitem')].filter(b=>!b.hidden&&b.offsetParent).map(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return {nav:b.dataset.nav,text:b.innerText.split('\n')[0].trim(),x:r.x,y:r.y,bottom:r.bottom,w:r.width,font:s.fontFamily,size:parseFloat(s.fontSize),weight:s.fontWeight,color:s.color};}));
const rgb=s=>s.match(/[\d.]+/g).map(Number);
const report={};
try{
 for(const game of ['rebuilt','reefscape'])for(const [w,h] of [[1440,900],[375,812]]){
  const page=await open(game,{width:w,height:h}),tag=game+'-'+w;
  assert.equal(await page.evaluate(()=>FM==='reefscape'?'reefscape':'rebuilt'),game,tag+': page game');
  assert.ok(await page.evaluate(()=>document.body.classList.contains('compact-ui')),tag+': compact skin on');
  // ---- the main menu: the six rows, one column, in a small dark rounded panel ----
  const R=await rows(page),P=await panel(page);report[tag]={panel:P,rows:R.map(r=>r.text)};
  assert.deepEqual(R.map(r=>r.text),MAIN,tag+': the six main rows in order');
  for(let i=1;i<R.length;i++){assert.ok(R[i].y>=R[i-1].bottom-0.5,tag+': rows stack top to bottom');assert.ok(Math.abs(R[i].x-R[0].x)<1,tag+': one column');}
  assert.ok(R.every(r=>/Poppins/.test(r.font)&&+r.weight>=600&&r.size>=20&&r.size<=26),tag+': bold Poppins rows 20-26 px '+JSON.stringify(R.map(r=>[r.size,r.weight])));
  const [br,bgc,bb,ba=1]=rgb(P.bg);assert.ok(br<=48&&bgc<=48&&bb<=48&&ba>=.85,tag+': near-black panel '+P.bg);
  assert.ok(P.radius>=10&&P.radius<=14,tag+': rounded 10-14 px corners ('+P.radius+')');
  if(w>700)assert.ok(P.w<=360&&P.x>=16&&P.bottom<=h-16,tag+': small panel, not a full page '+JSON.stringify(P));
  else assert.ok(P.x>=16-0.5&&P.right<=w-16+0.5&&P.bottom<=h,tag+': inside the 16 px phone gutters '+JSON.stringify(P));
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.home-robot-stage,.home-robot-mobile')].some(e=>e.offsetParent!==null)),false,tag+': no hero robot artwork');
  assert.equal(await page.evaluate(()=>{const t=document.querySelector('.broadcast-hero h1');return !!(t&&t.getBoundingClientRect().height>1);}),false,tag+': no big hero title (the heading is for screen readers only)');
  // the field shows around the panel: REBUILT's field image is visible; REEFSCAPE's live view is not covered by the menu
  const field=await page.evaluate(()=>({menuBg:getComputedStyle(document.getElementById('menu')).backgroundColor,homeBg:getComputedStyle(document.getElementById('scr-home')).backgroundColor,img:(()=>{const i=document.getElementById('homeShowcase');return i&&!i.hidden&&getComputedStyle(i).visibility==='visible'&&getComputedStyle(i).display!=='none';})()}));
  assert.ok(/rgba\(0, 0, 0, 0\)|transparent/.test(field.menuBg)&&/rgba\(0, 0, 0, 0\)|transparent/.test(field.homeBg),tag+': menu and home are see-through '+JSON.stringify(field));
  assert.ok(field.img,tag+': field backdrop picture visible (REEFSCAPE has its own since U29)');
  // the game switcher is a quiet row at the top of the same panel
  const sw=await page.evaluate(()=>{const b=document.getElementById('hGame');if(!b)return null;const r=b.getBoundingClientRect(),c=document.querySelector('#scr-home .home-menu');return {inPanel:c.contains(b),top:r.y,bottom:r.bottom,h:r.height,text:b.textContent.replace(/\s+/g,' ').trim()};});
  assert.ok(sw&&sw.inPanel&&sw.bottom<=R[0].y+0.5&&sw.h>=40,tag+': game switcher row inside the panel, above the list '+JSON.stringify(sw));
  assert.match(sw.text,game==='rebuilt'?/Switch to REEFSCAPE 2025/:/Switch to REBUILT 2026/);
  // ---- selection mark: lighter row + thin white bar, moved by keyboard and D-pad ----
  await page.locator('#homeList [data-nav=solo]').focus();await page.keyboard.press('ArrowDown');
  const sel=await page.evaluate(()=>{const a=document.activeElement,s=getComputedStyle(a),b=getComputedStyle(a,'::before');return {nav:a.dataset.nav,active:a.classList.contains('home-input-active'),bg:s.backgroundColor,bar:{w:b.width,bg:b.backgroundColor,display:b.display,left:b.left,content:b.content},others:[...document.querySelectorAll('#homeList button.mitem')].filter(x=>x!==a&&x.offsetParent).map(x=>getComputedStyle(x).backgroundColor)};});
  assert.equal(sel.nav,'multiplayer',tag+': ArrowDown moves to Multiplayer');
  assert.ok(sel.active&&sel.bg==='rgb(7, 95, 49)'&&sel.bar.display==='block'&&sel.bar.content!=='none'&&sel.bar.w==='3px'&&sel.bar.bg==='rgb(198, 166, 72)'&&sel.bar.left==='0px',tag+': selected row is Awty green with a 3 px gold bar at the left '+JSON.stringify(sel));
  assert.ok(sel.others.every(c=>/rgba\(0, 0, 0, 0\)|transparent/.test(c)),tag+': only the selected row is filled '+JSON.stringify(sel.others));
  for(const k of ['ArrowDown','ArrowDown','ArrowDown','ArrowDown'])await page.keyboard.press(k);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),'settings',tag+': down to Settings');
  await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.id),'hGame',tag+': down from Settings wraps to the switcher at the top');
  await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),'solo',tag+': then Singleplayer');
  await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),'solo',tag+': left / right do not leave the column');
  await page.evaluate(()=>menuPad(i=>i===13));assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),'multiplayer',tag+': D-pad down');
  await page.evaluate(()=>menuPad(i=>i===12));assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),'solo',tag+': D-pad up');
  if(w===1440)await page.screenshot({path:path.join(out,'compact-home-'+tag+'.png')});
  // ---- each hub opens in place: same panel, grey title first, its items, Back last ----
  for(const [hub,[title,items]] of Object.entries(SUBS)){
   await page.evaluate(()=>nav('home',false));await page.mouse.move(w-2,h/2);   // pointer off the panel: the keyboard owns Enter
   await page.locator('#homeList [data-nav='+hub+']').focus();await page.keyboard.press('Enter');
   const s=await page.evaluate(()=>{const sub=document.getElementById('homeSubmenu'),c=document.querySelector('#scr-home .home-menu'),r=c.getBoundingClientRect(),kids=[...sub.children].filter(e=>e.offsetParent);
     const t=kids[0],ts=getComputedStyle(t);return {screen:mScreen,listHidden:document.getElementById('homeList').hidden,subVisible:!sub.hidden&&!!sub.offsetParent,homeVisible:!document.getElementById('scr-home').hidden,
       panelX:r.x,inPanel:c.contains(sub),title:t.innerText.trim(),titleIsRow:t.tagName!=='BUTTON',titleColor:ts.color,titleWeight:ts.fontWeight,rowColor:getComputedStyle(kids[1]).color,items:kids.slice(1).map(e=>e.innerText.split('\n')[0].trim()),focus:document.activeElement.dataset.nav};});
   assert.equal(s.screen,hub,tag+' '+hub+': Enter opens the hub');
   assert.ok(s.listHidden&&s.subVisible&&s.homeVisible&&s.inPanel,tag+' '+hub+': the submenu replaces the list inside the same panel '+JSON.stringify(s));
   assert.ok(Math.abs(s.panelX-P.x)<1,tag+' '+hub+': in place (same left edge)');
   assert.equal(s.title,title,tag+' '+hub+': title');assert.ok(s.titleIsRow,tag+' '+hub+': the title is not a button');
   assert.equal(s.titleColor,'rgb(225, 198, 115)',tag+' '+hub+': title is the team gold-light, as on main');
   assert.notEqual(s.titleColor,s.rowColor,tag+' '+hub+': title colour differs from the items');
   assert.deepEqual(s.items,items,tag+' '+hub+': items, Back last');
   assert.ok(s.focus&&s.focus!=='back',tag+' '+hub+': focus lands on the first item');
   if(w===1440)await page.screenshot({path:path.join(out,'compact-'+hub+'-'+tag+'.png')});
   await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>mScreen),'home',tag+' '+hub+': Esc goes back');
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),hub,tag+' '+hub+': focus returns to the hub row');
   // Back row works with the pointer too
   await page.locator('#homeList [data-nav='+hub+']').click();await page.locator('#homeSubmenu [data-nav=back]').click();
   assert.equal(await page.evaluate(()=>mScreen),'home',tag+' '+hub+': Back row returns home');
  }
  // reduced motion: switching lists starts no animation
  const anims=await page.evaluate(()=>{nav('solo');const n=document.querySelector('#scr-home .home-menu').getAnimations({subtree:true}).length;nav('back');return n;});
  assert.equal(anims,0,tag+': reduced motion switches the list without animation');
  // the other routes still open their screens
  for(const [route,expect] of [['leader','leader'],['replays','replays'],['settings','settings']]){await page.evaluate(()=>nav('home',false));await page.locator('#homeList [data-nav='+route+']').click();assert.equal(await page.evaluate(()=>settingsOpen()?'settings':mScreen),expect,tag+': '+route);await page.evaluate(()=>{if(settingsOpen())closeSettings();});}
  // Settings On / Off: the pressed half must stand out from its track (it was the row grey, about 1.5:1)
  const tog=await page.evaluate(()=>{openSettings('general');const lum=c=>{const [r,g,b]=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};const on=document.querySelector('#drawer .settings-window .sx-tog button[aria-pressed=true]');const o={on:on&&getComputedStyle(on).backgroundColor,track:on&&getComputedStyle(on.parentElement).backgroundColor};closeSettings();if(!on)return {...o,ratio:0};const a=lum(o.on),b=lum(o.track);o.ratio=+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2);return o;});
  assert.ok(tog.ratio>=3,tag+': pressed Settings toggle stands out from its track (3:1) '+JSON.stringify(tog));
  await page.close();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,'compact-menu-results.json'),JSON.stringify(report,null,2));
 console.log('PASS compact menu: both games at 1440 and 375 px, six rows in one dark team-green panel over the field picture, switcher row, in-place submenus (gold-light title, Back last), green row + gold bar selection, keyboard + D-pad, reduced motion '+JSON.stringify(Object.fromEntries(Object.entries(report).map(([k,v])=>[k,[Math.round(v.panel.x),Math.round(v.panel.w),Math.round(v.panel.h)]]))));
}finally{await browser.close();}
