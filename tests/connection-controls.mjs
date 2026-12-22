// Isolated native-control fixture; no simulator, network, clipboard API or WebGL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const implementation=fs.readFileSync('src/connection-controls.js','utf8');
const normalizeSource=implementation.match(/function normalizeConnectionCode\(value\)\{[^\n]+\}/)?.[0];
const unit=vm.createContext({});vm.runInContext(normalizeSource,unit);
for(const [value,expected] of [['ab-cd9','ABCD'],[' 12az-z !q','AZZQ'],['abcdef','ABCD'],['',''],[null,'']])assert.equal(unit.normalizeConnectionCode(value),expected);
if(process.argv.includes('--unit')){console.log('CONNECTION CODE NORMALIZATION VERIFIED');process.exit(0);}
const {chromium}=await import('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const css=['menu.css','card-refine.css','home-input.css','online-card.css','lan-card.css','connection-controls.css'].map(file=>fs.readFileSync('src/'+file,'utf8')).join('\n');
 const font=fs.readFileSync('assets/poppins-semibold.ttf').toString('base64');
 await page.setContent(`<style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font});font-weight:600}[hidden]{display:none!important}${css}
 body{margin:16px;background:#17191e}#menu #scr-home{position:relative;min-height:0;padding:0;background:none}#menu .home-menu{position:relative;left:auto;bottom:auto;padding-top:0;width:304px;margin:0 0 16px}
 #menu :is(#scr-online-menu,#scr-lan){position:relative!important;top:auto!important;left:auto!important;bottom:auto!important;max-height:none!important;height:auto!important;width:min(440px,calc(100vw - 32px))!important}
 </style><div id="menu"><section id="scr-home"><nav class="home-menu"><nav id="homeList"><button class="mitem" id="homeReference">Singleplayer</button></nav></nav></section>
 <section class="mscr multiplayer-entry online-home-card" id="scr-online-menu"><div class="multiplayer-entry-body"><section class="inline-room-directory"><button id="roomBrowserRefresh">Refresh</button><button id="roomBrowserNext" disabled>Next</button></section><div class="multiplayer-code-row"><input id="netCodeIn" maxlength="4"><button id="netJoin">Join</button></div></div><footer class="multiplayer-entry-footer"><div class="multiplayer-host-actions"><button id="netHost" class="connection-main-action">Host public</button><button id="onlineHostPrivate" class="connection-main-action">Host private</button></div><button id="onlineBack" class="connection-main-action">Back</button></footer></section>
 <section class="mscr multiplayer-entry" id="scr-lan" hidden><div class="multiplayer-entry-body"><div class="multiplayer-code-row"><input id="lanCode" maxlength="4"><button id="lanJoin">Join</button></div></div><footer class="multiplayer-entry-footer"><button id="lanHost" class="connection-main-action">Host LAN</button><button id="lanAllowLinks" class="connection-main-action">Allow LAN links</button><button id="lanBack" class="connection-main-action">Back</button></footer></section></div>`);
 await page.evaluate(()=>{
  Object.assign(window,{menuOpen:true,mScreen:'online-menu',pad:{gp:null},ONL:{pend:null},joined:[],joinNames:[],savedName:'',sourceInputValues:[],actions:[]});
  window.MultiplayerUI={setDriverName:value=>{savedName=value;}};window.netFail=()=>{ONL.pend=null;};window.netClientData=()=>{};
  window.home=document.getElementById('scr-home');
  window.focusControl=control=>{document.querySelectorAll('.gpf').forEach(element=>element.classList.remove('gpf'));if(control){control.classList.add('gpf');control.focus({preventScroll:true});}};
  window.nav=screen=>{mScreen=screen;for(const id of ['online-menu','lan'])document.getElementById('scr-'+id).hidden=id!==screen;};
  window.mMove=(x,y)=>{const buttons=[...document.querySelectorAll('#scr-'+mScreen+' button')].filter(button=>!button.disabled&&button.offsetParent!==null),index=buttons.indexOf(document.activeElement);focusControl(buttons[(index+(y||x)+buttons.length)%buttons.length]);};
  window.menuPad=edge=>{if(edge(13))mMove(0,1);else if(edge(12))mMove(0,-1);else if(edge(0))document.activeElement.click();};
  for(const id of ['netCodeIn','lanCode']){
   const input=document.getElementById(id);
   const name=document.createElement('input');name.id=id==='lanCode'?'lanDriverName':'onlineDriverName';name.value='Fast Name';document.getElementById(id==='lanCode'?'scr-lan':'scr-online-menu').querySelector('.multiplayer-entry-body').prepend(name);
   document.getElementById(id==='lanCode'?'lanJoin':'netJoin').addEventListener('click',()=>{joined.push({id,value:input.value});joinNames.push(savedName);ONL.pend='join';});
   input.addEventListener('input',()=>sourceInputValues.push(input.value));
   input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();joined.push({id,value:input.value});}});
  }
  document.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>actions.push(button.id)));
  window.addEventListener('keydown',event=>{
   if(event.target.matches('input'))return;
   if(event.key==='ArrowDown'){event.preventDefault();mMove(0,1);}
   if(event.key==='Enter'){event.preventDefault();document.activeElement.click();}
  });
 });
 const core=fs.readFileSync('src/sim_src.html','utf8'),keyShort=core.slice(core.indexOf('function keyShort(e)'),core.indexOf('\n',core.indexOf('function keyShort(e)')));   // the shortcut reader both modules use
 await page.addScriptTag({content:keyShort+'\n'+fs.readFileSync('src/home-input.js','utf8')+'\n'+implementation});
 await page.evaluate(()=>document.fonts.ready);
 const settled=()=>page.waitForFunction(()=>document.getAnimations().every(a=>a.playState==='finished'||a.effect?.getTiming().iterations===Infinity));   // the colours fade: read half way, the test failed two times out of three
 assert.equal(await page.locator('.connection-code-widget').count(),2);
 assert.equal(await page.locator('.connection-code-slots[aria-hidden=true] .connection-code-cell').count(),8);
 assert.equal(await page.locator('.connection-code-widget input').count(),2,'Only one original input is accessible per widget');
 await page.evaluate(()=>{focusControl(document.getElementById('netHost'));document.getElementById('homeReference').classList.add('home-input-active');});
 const style=selector=>page.locator(selector).evaluate(button=>{const s=getComputedStyle(button),bar=getComputedStyle(button,'::before');return {background:s.backgroundColor,color:s.color,family:s.fontFamily,weight:s.fontWeight,radius:s.borderRadius,outline:s.outlineStyle,shadow:s.boxShadow,bar:{width:bar.width,top:bar.top,height:bar.height,left:bar.left,color:bar.backgroundColor}};});
 await settled();const reference=await style('#homeReference'),connected=await style('#netHost');
 for(const property of ['background','color','family','weight','radius','outline','shadow'])assert.equal(connected[property],reference[property],property+' matches the actual home menu');
 for(const property of ['width','left','color'])assert.equal(connected.bar[property],reference.bar[property],'Marker '+property+' matches home');
 await page.locator('#onlineHostPrivate').hover();
 assert.equal(await page.locator('#scr-online-menu .connection-input-active').count(),1);
 assert.ok(await page.locator('#onlineHostPrivate').evaluate(button=>button.classList.contains('connection-input-active')));
 await page.evaluate(()=>focusControl(document.getElementById('netHost')));
 assert.equal(await page.locator('#scr-online-menu .connection-input-active').count(),1,'Keyboard focus replaces a stationary pointer highlight');
 await page.waitForFunction(()=>getComputedStyle(document.getElementById('onlineHostPrivate')).backgroundColor==='rgba(0, 0, 0, 0)');
 assert.equal((await style('#onlineHostPrivate')).background,'rgba(0, 0, 0, 0)','Inactive hover cannot retain another highlight');
 await page.locator('#onlineHostPrivate').dispatchEvent('pointermove');await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>actions.at(-1)),'onlineHostPrivate','Enter activates the visibly pointer-owned action');
 await page.locator('#scr-online-menu').dispatchEvent('pointerleave');
 await page.locator('#onlineHostPrivate').dispatchEvent('pointermove');await page.locator('#scr-online-menu').dispatchEvent('pointerleave');
 assert.equal(await page.locator('#scr-online-menu .connection-input-active').count(),0,'Pointer leave clears the highlight');
 await page.evaluate(()=>{focusControl(document.getElementById('netHost'));menuPad(index=>index===13);});
 assert.equal(await page.locator('#scr-online-menu .connection-input-active').count(),1,'D-pad routing has one highlight');
 for(const id of ['netCodeIn','lanCode']){
  await page.evaluate(id=>nav(id==='lanCode'?'lan':'online-menu'),id);
  const baseline=await page.evaluate(()=>joined.length);
  const input=page.locator('#'+id),slots=page.locator('#'+id+' + .connection-code-slots .connection-code-cell');
  await input.fill('');await input.focus();await page.keyboard.insertText('ab-c d9');
  assert.equal(await input.inputValue(),'ABCD','Whole native paste-like insertion is normalized before four-letter limit');
  assert.deepEqual(await slots.allTextContents(),['A','B','C','D']);
  assert.equal(await page.evaluate(()=>sourceInputValues.at(-1)),'ABCD','Original listeners receive the normalized value');
  assert.equal(await page.evaluate(()=>joined.length),baseline+1,'Fourth user-entered letter joins once');
  assert.equal(await page.evaluate(()=>joinNames.at(-1)),'Fast Name','Driver name commits before automatic join');
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>joined.length),baseline+1,'Enter after automatic join never duplicates the attempt');
  await input.evaluate(element=>{element.value='ABCD';element.focus();element.setSelectionRange(1,3);});await page.keyboard.insertText('xy');
  assert.equal(await input.inputValue(),'AXYD');assert.equal(await input.evaluate(element=>element.selectionStart),3,'Selection replacement retains its native caret');
  await page.keyboard.press('Backspace');assert.equal(await input.inputValue(),'AXD');
  await page.keyboard.press('Home');assert.equal(await input.evaluate(element=>element.selectionStart),0);
  await page.keyboard.press('Shift+End');assert.deepEqual(await input.evaluate(element=>[element.selectionStart,element.selectionEnd]),[0,3]);
  assert.equal(await page.locator('#'+id+' + .connection-code-slots .is-selected').count(),3,'Visual slots reflect native selection');
  await page.keyboard.press('Backspace');assert.equal(await input.inputValue(),'');
  await input.evaluate(element=>{element.value='xy-z9';});assert.equal(await input.inputValue(),'XYZ','Programmatic prefill is normalized without polling');assert.deepEqual(await slots.allTextContents(),['X','Y','Z','']);
  await input.evaluate(element=>{element.value='abcd';});await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');
  assert.equal(await input.evaluate(element=>element.selectionStart),3);assert.equal(await page.locator('#'+id+' + .connection-code-slots .is-caret').count(),1,'Native caret is visible in one slot');
  assert.equal(await page.evaluate(()=>joined.length),baseline+1,'Correction during a pending attempt does not create another connection');
  await page.evaluate(()=>netFail('Fixture failure'));await page.keyboard.press('Enter');assert.deepEqual(await page.evaluate(()=>joined.at(-1)),{id,value:'ABCD'},'Enter retries the original join path after an error');
  assert.equal(await page.evaluate(()=>joined.length),baseline+2);
  await input.evaluate(element=>{element.value='ijkl';element.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await page.evaluate(()=>joined.length),baseline+2,'Programmatic prefill and synthetic input never auto-join');
  await page.evaluate(()=>netFail('Fixture failure'));await input.evaluate(element=>{element.value='efgh';element.focus();});await page.evaluate(()=>menuPad(index=>index===0));
  assert.deepEqual(await page.evaluate(()=>joined.at(-1)),{id,value:'EFGH'},'Controller A can retry a complete prefilled code');
  await page.evaluate(()=>menuPad(index=>index===0));assert.equal(await page.evaluate(()=>joined.length),baseline+3,'Repeated controller input cannot duplicate a pending join');
  await page.evaluate(()=>netFail('Fixture failure'));
 }
 for(const [width,height] of [[1440,960],[1366,768],[390,844]]){await page.setViewportSize({width,height});for(const route of ['online-menu','lan']){
  await page.evaluate(route=>nav(route),route);
  const card=await page.locator('#scr-'+route).boundingBox(),widget=await page.locator('#scr-'+route+' .connection-code-widget').boundingBox();
  assert.ok(widget.height>=44&&widget.x>=card.x&&widget.x+widget.width<=card.x+card.width+1,'Square code cells fit the card');
  const geometry=await page.locator('#scr-'+route+' .connection-code-widget').evaluate(element=>{const parent=element.parentElement,style=getComputedStyle(parent);return {width:element.getBoundingClientRect().width,available:parent.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),cells:[...element.querySelectorAll('.connection-code-cell')].map(cell=>cell.getBoundingClientRect().toJSON())};});
  assert.ok(Math.abs(geometry.width-geometry.available)<1,'Code cells fill the complete menu content width');for(const cell of geometry.cells)assert.ok(Math.abs(cell.width-cell.height)<1,'Every code cell is square');
  assert.ok(await page.locator('#scr-'+route+' .multiplayer-code-row>button').isHidden(),'Original Join handler remains without a visible button');
 }}
 fs.mkdirSync('dist/ui-review',{recursive:true});await page.screenshot({path:'dist/ui-review/connection-controls-fixture.png'});
 console.log('CONNECTION CONTROLS VERIFIED: exact home highlight, one owner, original native input IDs/Enter, complete paste/edit/selection and compact fit.');
}finally{await browser.close();}
