// Lightweight DOM/layout fixture; networking functions are spies, not fake peers.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const page=await browser.newPage({viewport:{width:1440,height:960}});
try{
  await page.setContent(fs.readFileSync('src/sim_src.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));
  for(const file of ['menu.css','panels.css','prematch-fit.css','fit-split.css','fit-online.css','online-sections.css','workspace-ui.css','multiplayer-menu.css','lan-card.css'])await page.addStyleTag({content:fs.readFileSync('src/'+file,'utf8')});
  await page.addScriptTag({content:`
    var menuRoot=document.getElementById('menu'),home=document.getElementById('scr-home'),homeList=document.getElementById('homeList'),homeSubmenu=document.createElement('nav');
    homeSubmenu.id='homeSubmenu';document.querySelector('.home-menu').appendChild(homeSubmenu);homeSubmenu.hidden=true;
    var homeInputCard=document.querySelector('.home-menu'),homeFieldScreens=[],reducedMotion={matches:true},mScreen='home',menuOpen=true,ONL={pend:null},S={driverName:'Fixture'},calls=[];
    var netLive=()=>false,syncHomeField=()=>{},saveS=()=>{},netNameChanged=()=>{},netCheckRun=()=>calls.push('check'),netLanAllow=done=>{calls.push('permission');done();};
    var netWatchSet=on=>{ONL.wantWatch=!!on;watchSwitchSync();},netHost=()=>calls.push('host'),netJoin=code=>calls.push('join:'+code),setFitSection=()=>calls.push('fit'),revealFitControl=()=>{},cycleSection=()=>calls.push('cycle'),settingsOpen=()=>false;
    window.RoomAccess={setVisibility:value=>calls.push('visibility:'+value)};
    var focusControl=el=>el?.focus(),visibleControls=root=>[...root.querySelectorAll('button,input')].filter(el=>el.offsetParent&&!el.disabled);
    const slot=document.createElement('div');slot.id='mpStartSlot';document.querySelector('#scr-multi .mfoot2').before(slot);
    // Match the existing direct-placement presentation before testing this module.
    document.getElementById('spReset').parentElement.hidden=true;document.getElementById('startRule').parentElement.classList.add('placement-detail');
    const hint=document.createElement('p');hint.className='placement-hint';hint.textContent='Drag to move · J / L to turn';document.getElementById('startMap').after(hint);
    for(const [id,child] of [['onNetworkPane','netChkBox'],['onRoomsPane','netRoomsBox']]){const pane=document.createElement('div');pane.id=id;pane.className='online-extra-pane';pane.appendChild(document.getElementById(child));document.querySelector('#scr-online>.msingle').appendChild(pane);}
    for(const key of ['multi','online']){const tabs=document.createElement('nav');tabs.className='fit-tabs';document.querySelector('#scr-'+key+' .mh').after(tabs);}
    var nav=function(screen){mScreen=screen;document.querySelectorAll('#menu .mscr').forEach(el=>el.hidden=el.id!=='scr-'+screen);if(screen==='multi')slot.appendChild(document.getElementById('startPicker'));if(screen==='online')document.getElementById('onStartSlot').appendChild(document.getElementById('startPicker'));};
    menuRoot.hidden=false;nav('home');document.addEventListener('click',event=>event.target.closest('button')?.blur(),true);
  `});
  await page.addScriptTag({content:fs.readFileSync('src/multiplayer-menu.js','utf8')});
  await page.addScriptTag({content:fs.readFileSync('src/lan-card.js','utf8')});
  assert.equal(await page.locator('#scr-multi>.elastic-tabs,#scr-multi>.fit-tabs,#scr-online>.elastic-tabs,#scr-online>.fit-tabs').count(),0,'All multiplayer tabs removed');
  await page.evaluate(()=>nav('online'));
  assert.equal(await page.evaluate(()=>mScreen),'online-menu');
  assert.equal(Math.round((await page.locator('#scr-online-menu').boundingBox()).width),440,'Desktop entry is a compact 440px card');
  assert.ok(await page.locator('#scr-home').isVisible(),'Home identity remains visible');
  assert.ok(await page.locator('.home-menu').isHidden(),'One card at a time');
  assert.equal(await page.locator('#scr-lan #netChkBox').count(),1,'Diagnostics moved to LAN');
  await page.locator('#onlineHostPrivate').evaluate(el=>el.click());
  assert.deepEqual(await page.evaluate(()=>({screen:mScreen,calls})),{screen:'online',calls:['visibility:private','host']});
  await page.evaluate(()=>nav('lan'));
  await page.locator('#lanDriverName').fill('LAN Driver');
  assert.equal(await page.evaluate(()=>S.driverName),'LAN Driver','Inline driver name uses the existing persisted setting');
  assert.equal(await page.evaluate(()=>calls.includes('permission')),false,'Opening LAN never requests microphone');
  await page.locator('#lanAllowLinks').evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>calls.includes('permission')),false,'Allow LAN first explains the microphone prompt');
  assert.ok(await page.locator('.lan-permission-panel').isVisible());
  await page.locator('#lanPermissionContinue').evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>calls.filter(x=>x==='permission').length),1,'Only Continue after the explanation requests microphone');
  /* Just watch is on both cards, is one choice for both, and hosting turns it off */
  assert.equal(await page.locator('#scr-lan #lanWatch').count(),1,'LAN has the Just watch switch');
  await page.locator('#lanWatch').evaluate(el=>el.click());assert.deepEqual(await page.evaluate(()=>[ONL.wantWatch,lanWatch.getAttribute('aria-pressed'),onlineWatch.getAttribute('aria-pressed')]),[true,'true','true']);
  await page.locator('#lanHost').evaluate(el=>el.click());assert.deepEqual(await page.evaluate(()=>[ONL.wantWatch,lanWatch.getAttribute('aria-pressed'),lanEntryStatus.textContent]),[false,'false','']);await page.evaluate(()=>nav('lan'));
  await page.locator('#lanCode').fill('ABCD');await page.locator('#lanJoin').evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>calls.at(-1)),'join:ABCD');
  for(const [width,height] of [[1440,900],[1366,768],[390,844]]){
    await page.setViewportSize({width,height});
    for(const route of ['online-menu','lan','multi','online-setup']){
      await page.evaluate(route=>nav(route),route);
      const selector=route==='online-setup'?'#scr-online':'#scr-'+route;
      const rect=await page.locator(selector).boundingBox();assert.ok(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,route+' fits viewport');
      if(route==='lan'){
        assert.ok(rect.height<=Math.min(height*.7,640)+1,'LAN card stays within its bounded height');
        const body=await page.locator('#scr-lan .multiplayer-entry-body').evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight}));
        assert.ok(body.scroll<=body.client+1,'Only LAN results/read panel may scroll '+JSON.stringify({width,height,...body}));
      }
      if(route==='multi'){
        const body=await page.locator('#multiplayerSetupBody').evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight}));
        assert.ok(body.scroll<=body.client+1,'Splitscreen setup fits without scrolling '+JSON.stringify({width,height,...body}));
        for(const id of ['mpP1','mpP2','p1Rob','p2Rob','p1All','p2All','p1St','p2St','spInput','mpStartSlot'])assert.ok(await page.locator('#'+id).isVisible(),id+' remains available without tabs');
        await page.evaluate(()=>{setFitSection('multi',1);cycleSection(1);});
        assert.equal(await page.locator('#scr-multi').getAttribute('data-fit'),null);
      }
      if(route==='online-setup'){
        for(const id of ['onRob','onAll','onSt','onStartSlot'])assert.ok(await page.locator('#'+id).isVisible(),id+' remains available without tabs');
        const body=await page.locator('#scr-online>.msingle').evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight}));
        assert.ok(body.scroll<=body.client+1,'Online setup fits without scrolling '+JSON.stringify({width,height,...body}));
      }
    }
  }
  const ids=await page.evaluate(()=>[...document.querySelectorAll('[id]')].map(el=>el.id));assert.equal(new Set(ids).size,ids.length,'No duplicate IDs');
  console.log('MULTIPLAYER MENU VERIFIED: tab removal, three viewports, host/join dispatch, explicit permission and original controls');
}finally{await browser.close();}
