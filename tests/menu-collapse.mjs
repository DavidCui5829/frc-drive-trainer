// Exercise the shipped submenu DOM/animation functions without starting WebGL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
const source=fs.readFileSync(new URL('../src/menu-ui.js',import.meta.url),'utf8');
const setup=source.slice(0,source.indexOf("document.querySelectorAll('#menu .mscr:not(.elastic-screen)"));
const navigation=source.slice(source.indexOf('const baseNav=nav;'),source.indexOf('window.nav=nav;')+'window.nav=nav;'.length);
const html=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const css=['menu.css','card-refine.css'].map(f=>fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8')).join('\n');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'no-preference'});
  await page.setContent('<style>[hidden]{display:none!important}'+css+'</style>');
  await page.evaluate(html=>{
    const original=new DOMParser().parseFromString(html,'text/html');
    const menu=document.createElement('div');menu.id='menu';
    for(const id of ['scr-home','scr-solo','scr-multiplayer','scr-robot'])menu.append(original.getElementById(id));
    document.body.append(menu,original.getElementById('nameDlg'));
    window.mScreen='home';window.menuOpen=true;window.S={askedName:true};window.stack=[];
    window.focusControl=el=>el?.focus({preventScroll:true});
    window.nav=function(screen,push){if(screen==='back'){screen=stack.pop()||'home';push=false;}if(push!==false&&screen!==mScreen)stack.push(mScreen);mScreen=screen;document.querySelectorAll('.mscr').forEach(el=>el.hidden=el.id!=='scr-'+screen);};
  },html);
  await page.addScriptTag({content:setup+'\n'+navigation});
  const size=()=>page.evaluate(()=>{const card=document.querySelector('.home-menu'),list=document.querySelector('#homeSubmenu[hidden]')?document.getElementById('homeList'):document.getElementById('homeSubmenu');return {card:card.getBoundingClientRect().height,list:list.getBoundingClientRect().height,fixed:card.style.height,animations:card.getAnimations().length};});
  const primary=await size(),heights={primary:primary.card};
  for(const screen of ['solo','multiplayer','robot']){
    await page.evaluate(screen=>nav(screen),screen);
    const during=await size();assert.equal(during.animations,1,screen+' animates card height');
    await page.waitForTimeout(280);
    const submenu=await size();heights[screen]=submenu.card;
    assert.ok(submenu.card<primary.card,screen+' collapses to fewer rows');
    assert.equal(submenu.card,submenu.list,screen+' has no empty retained height');
    assert.equal(submenu.fixed,'',screen+' uses natural height after transition');
    await page.evaluate(()=>nav('back'));
    const reverse=await size();assert.equal(reverse.animations,1,'Back reverses card height');
    await page.waitForTimeout(280);
    assert.equal((await size()).card,primary.card,'Back restores primary height');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.nav),screen,'Back restores category focus');
  }
  await page.evaluate(()=>{nav('solo');nav('back');nav('robot');nav('back');nav('multiplayer');});
  await page.waitForTimeout(280);
  assert.equal((await size()).card,heights.multiplayer,'Rapid interrupted navigation settles correctly');
  assert.equal(await page.evaluate(()=>document.querySelectorAll('#homeSubmenu button').length),3,'No stale submenu rows');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>nav('back'));
  assert.equal((await size()).card,primary.card,'Reduced motion restores natural height immediately');
  await page.evaluate(()=>nav('robot'));
  assert.equal((await size()).animations,0,'Reduced motion skips card animation');
  assert.equal((await size()).card,heights.robot,'Reduced motion collapses immediately');
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>nav('back'));
  const compactPrimary=await size();
  await page.evaluate(()=>nav('solo'));
  const compactSolo=await size();
  assert.ok(compactSolo.card<compactPrimary.card,'Compact submenu also collapses');
  assert.equal(compactSolo.card-compactSolo.list,320,'Compact height contains only existing scene spacing and list');
  assert.equal(compactSolo.fixed,'','Compact menu has no stale fixed height');
  fs.mkdirSync(path.resolve('dist/ui-review'),{recursive:true});
  await page.screenshot({path:path.resolve('dist/ui-review/menu-collapse-fixture.png')});
  console.log('MENU COLLAPSE VERIFIED',JSON.stringify(heights));
}finally{await browser.close();}
