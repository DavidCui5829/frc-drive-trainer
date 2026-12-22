// Use the original keyboard/help handlers and actual presentation input bridges.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const sim=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8').replaceAll('\r\n','\n');
const menu=fs.readFileSync(new URL('../src/menu-ui.js',import.meta.url),'utf8');
const originalKey=sim.slice(sim.indexOf("addEventListener('keydown',e=>{\n  if(e.target"),sim.indexOf("document.addEventListener('click',e=>{const bt="));
const originalMenu=sim.slice(sim.indexOf('function menuPad(edge)'),sim.indexOf('// wiring',sim.indexOf('function menuPad(edge)')));
// the rebindable one-press keys (seed, reset, view, pause...): the gameplay key handler asks it first
const originalCodeAction=sim.slice(sim.indexOf('function codeAction(ec)'),sim.indexOf('\n',sim.indexOf('else return false;return true;}',sim.indexOf('function codeAction(ec)')))+1);
const originalShort=sim.slice(sim.indexOf('function keyShort(e)'),sim.indexOf('\n',sim.indexOf('function keyShort(e)'))+1);
const originalHelp=sim.slice(sim.indexOf('function openHelp()'),sim.indexOf("  $('defaults').onclick",sim.indexOf('function openHelp()')));
const presentedPad=menu.slice(menu.indexOf('const baseMenuPad=menuPad;'),menu.indexOf('const basePausePad=pausePad;'));
const bridge=fs.readFileSync(new URL('../src/home-overlay-fix.js',import.meta.url),'utf8');
const input=fs.readFileSync(new URL('../src/home-input.js',import.meta.url),'utf8');
assert.ok(originalKey.startsWith('addEventListener'),'Original keyboard handler found');
assert.ok(originalCodeAction.startsWith('function codeAction(ec)')&&originalCodeAction.trim().endsWith('return true;}'),'Original key-binding actions found');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
  const page=await browser.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));   // a handler that throws (a missing function) shows here, not as a silent no-op
  await page.setContent('<style>[hidden]{display:none!important}</style><div id="menu"><section id="scr-home"><nav class="home-menu"><button class="mitem" data-nav="solo">Singleplayer</button><button class="mitem" data-nav="multiplayer">Multiplayer</button><button class="mitem" data-nav="robot">Robot</button></nav></section></div><div id="nameDlg" hidden></div><div id="plan" hidden></div><div id="help" hidden><div id="helpDrills"></div><button id="manualClose">Close</button></div><button id="settingsControls">Controls reference</button><input id="name">');
  await page.evaluate(()=>{
    Object.assign(window,{menuOpen:true,menuStarted:false,mScreen:'home',helpOpen:false,planOpen:false,pmOpen:false,settings:false,lastT:0,pad:{gp:null},prevBtn:[],codes:new Set(),P2:{},homeIdx:0,activated:[],rawLaunches:0});
    window.home=document.getElementById('scr-home');window.$=id=>document.getElementById(id);
    window.activeMenuSurface=()=>document.getElementById('scr-'+mScreen);
    window.settingsOpen=()=>settings;window.kbCode=()=>'';window.ownKeys=()=>({});window.keyOwned=()=>false;window.GM=null;window.GMAIN={};window.padHelp=window.kbHelp=window.helpAbout=()=>{};window.gmPad=()=>false;window.netDigitalEdge=()=>{};window.renderer={domElement:{focus(){}}};
    window.focusControl=el=>el?.focus({preventScroll:true});window.mMove=()=>{};window.mActivate=()=>{};
    window.closeMenu=()=>{rawLaunches++;menuOpen=false;};window.cycleSection=()=>{};window.openSettings=()=>{settings=true;};window.closeSettings=()=>{settings=false;};
    window.visibleControls=root=>[...root.querySelectorAll('button')].filter(b=>b.offsetParent!==null);
    document.querySelectorAll('.mitem').forEach(button=>button.onclick=()=>activated.push(button.dataset.nav));
  });
  await page.addScriptTag({content:originalShort+originalHelp+'\n'+originalCodeAction+'\n'+originalMenu+'\n'+originalKey+'\n'+presentedPad+'\n'+input+'\n'+bridge});
  await page.evaluate(()=>{document.getElementById('settingsControls').onclick=()=>{closeSettings();openHelp();};document.getElementById('manualClose').onclick=()=>closeHelp();});
  for(const screen of ['home','solo','multiplayer','robot','online-menu','rooms','lan']){
    await page.evaluate(screen=>{mScreen=screen;},screen);
    await page.keyboard.press('h');
    await page.evaluate(()=>menuPad(index=>index===3));
    assert.equal(await page.evaluate(()=>helpOpen),false,screen+' ignores raw H/Y Controls shortcuts');
  }
  await page.evaluate(()=>{mScreen='home';for(let i=0;i<200;i++)menuPad(()=>false);});
  assert.equal(await page.evaluate(()=>helpOpen),false,'Idle controller polls never request Controls');
  await page.locator('.mitem[data-nav="robot"]').dispatchEvent('pointermove');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>activated.at(-1)),'robot','Enter activates pointer-owned row');
  await page.locator('.mitem[data-nav="robot"]').dispatchEvent('pointermove');
  await page.locator('.home-menu').dispatchEvent('pointerleave');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>activated.at(-1)),'solo','Enter without a highlight selects visible first row');
  assert.equal(await page.evaluate(()=>rawLaunches),0,'Enter never bypasses setup for raw simulation');
  await page.evaluate(()=>{
    document.querySelector('.home-menu').hidden=true;
    for(const route of ['online-menu','rooms','lan']){
      const screen=document.createElement('section');screen.id='scr-'+route;
      screen.innerHTML='<button class="entry-action">Host</button><input class="room-code"><button class="entry-join">Join</button>';
      screen.querySelector('.entry-action').onclick=()=>activated.push(route+'-host');
      screen.querySelector('.entry-join').onclick=()=>activated.push(route+'-join');
      screen.querySelector('input').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();activated.push(route+'-code:'+event.target.value);}});
      document.getElementById('menu').appendChild(screen);
    }
  });
  for(const route of ['online-menu','rooms','lan']){
    await page.evaluate(route=>{mScreen=route;document.querySelectorAll('#menu>section:not(#scr-home)').forEach(screen=>screen.hidden=screen.id!=='scr-'+route);},route);
    await page.locator('#scr-'+route+' .entry-join').focus();await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>activated.at(-1)),route+'-join',route+' Enter activates the focused entry action');
    await page.locator('#scr-'+route+' input').fill('ABCD');await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>activated.at(-1)),route+'-code:ABCD',route+' input Enter remains owned by the form');
    await page.evaluate(()=>document.activeElement.blur());await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>activated.at(-1)),route+'-host',route+' unfocused Enter selects first visible entry action');
  }
  assert.equal(await page.evaluate(()=>rawLaunches),0,'Entry menus never launch raw simulation');
  await page.evaluate(()=>{mScreen='home';document.querySelector('.home-menu').hidden=false;document.querySelectorAll('#menu>section:not(#scr-home)').forEach(screen=>screen.hidden=true);});
  await page.locator('#name').focus();await page.keyboard.type('h');
  assert.equal(await page.locator('#name').inputValue(),'h','H remains valid text input');
  assert.equal(await page.evaluate(()=>helpOpen),false,'Typing a name does not open Controls');
  await page.locator('#settingsControls').click();
  assert.equal(await page.evaluate(()=>helpOpen),true,'Explicit Settings Controls still opens');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>helpOpen),false,'Original keyboard dismissal still works');
  await page.evaluate(()=>{mScreen='single';menuPad(index=>index===3);});
  assert.equal(await page.evaluate(()=>helpOpen),true,'Pre-match controller Controls remains available');
  await page.locator('#manualClose').click();
  await page.evaluate(()=>{menuOpen=false;});await page.locator('body').click();await page.keyboard.press('h');
  assert.equal(await page.evaluate(()=>helpOpen),true,'Gameplay H Controls remains available');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>helpOpen),false,'Gameplay keyboard closes Controls normally');
  assert.deepEqual(pageErrors,[],'No errors in the handlers');
  console.log('HOME OVERLAY ROUTING VERIFIED');
}finally{await browser.close();}
