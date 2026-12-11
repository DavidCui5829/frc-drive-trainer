// Render real HUD markup/formatters in isolation; no simulation or fabricated live match.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/sim_src.html','utf8');
const take=(start,end,src=source)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start))),game=fs.readFileSync('src/games/rebuilt.js','utf8');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined}),page=await browser.newPage();
fs.mkdirSync('dist/ui-review',{recursive:true});
try{
  await page.setContent('<style>'+source.match(/<style>([\s\S]*?)<\/style>/)[1]+'</style>'+take('<div id="bcast"','<div id="tools"'));
  await page.addStyleTag({content:'@font-face{font-family:Inter;src:url(data:font/ttf;base64,'+fs.readFileSync('assets/inter.ttf').toString('base64')+');font-weight:100 900}body{background:#626970}'});
  await page.addStyleTag({content:fs.readFileSync('src/broadcast-hud.css','utf8')});
  await page.addScriptTag({content:`var FM='rebuilt',mode='free',match={on:true,phase:'auto',t:20,over:false},S={team:'5829',alliance:'blue',station:2},RP={team:'5829'},SPLIT=null,RB_SHIFT={first:'blue'},GM={broadcast:true},gmPhase=()=>rbHubPhase(),GAME={score:{blue:246,red:132},fuel:{blue:123,red:66}},BCK='';var $=id=>document.getElementById(id),gmLight=()=> 'solid',allianceTeams=al=>al==='blue'?['5829','10014','2468']:['9128','1296','2728'];\n`+take('function rbHubPhase(){','function rbHubLive(',game)+'\n'+take('const hudTxt=','\nconst',source.slice(source.indexOf('const hudTxt=')))+take('const hudHtm=','\n')+'\n'+take('function updateBcast(){','function fmtClock(')+'\n'+take('function fmtClock(','function drawDrill(')});
  await page.addScriptTag({content:"var ovC=document.createElement('canvas');ovC.width=1280;ovC.height=720;var ovTex={needsUpdate:false},originalArenaDraws=0;function drawOverlay(){originalArenaDraws++;}"});
  await page.addScriptTag({content:'window.ASSETS='+JSON.stringify({logo:'data:image/png;base64,'+fs.readFileSync('assets/logo.png').toString('base64'),itkan_logo:'data:image/svg+xml;base64,'+fs.readFileSync('assets/itkan.svg').toString('base64')})+';'});
  await page.addScriptTag({content:fs.readFileSync('src/broadcast-hud.js','utf8')});
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [2048,1440,1366,1080,860,390,320]){
    await page.setViewportSize({width,height:900});
    for(const phase of ['auto','teleop']){
      await page.evaluate(phase=>{match.phase=phase;match.t=phase==='auto'?20:124;updateBcast();},phase);
      const boxes=await page.locator('#bcast,#bcScB,#bcScR,#bcClock,#bcHubB,#bcHubR,#bcTeamsB,#bcTeamsR').evaluateAll(els=>els.map(el=>({id:el.id,x:el.getBoundingClientRect().x,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width,scroll:el.scrollWidth,client:el.clientWidth,display:getComputedStyle(el).display,font:getComputedStyle(el).fontFamily})));
      for(const box of boxes){assert.ok(box.x>=-.5&&box.right<=width+.5,phase+' '+width+' '+JSON.stringify(box));assert.notEqual(box.display,'none',box.id+' remains visible');assert.ok(box.scroll<=box.client+1,phase+' '+width+' text fits '+JSON.stringify(box));}
      const sizing=await page.locator('#bcast').evaluate(e=>{const r=e.getBoundingClientRect(),main=e.querySelector('.bc-main').getBoundingClientRect();return {x:r.x,width:r.width,right:r.right,height:r.height,mainHeight:main.height,scale:[new DOMMatrixReadOnly(getComputedStyle(e).transform).a,new DOMMatrixReadOnly(getComputedStyle(e).transform).d]};});
      assert.ok(Math.abs(sizing.x+sizing.width/2-width/2)<1,'Compact HUD stays centered '+JSON.stringify({width,...sizing}));
      assert.deepEqual(sizing.scale,[1,1],'Compact layout must not rely on a transformed scale');
      if(width>600){assert.ok(sizing.width<=1000.5,'HUD has an actual1000px width cap '+JSON.stringify({width,...sizing}));assert.equal(sizing.mainHeight,80,'Laptop/desktop HUD is80px tall');assert.ok(sizing.height<=104.5,'Phase caption reserves only24px');}
      if(width>=1366)assert.ok(sizing.width<=width*.8,'Scorebar leaves field visible at laptop/desktop widths');
      const teamLabels=await page.locator('.bc-team-entry>span').evaluateAll(nodes=>nodes.map(e=>({text:e.textContent,scroll:e.scrollWidth,width:e.clientWidth})));for(const t of teamLabels)assert.ok(t.scroll<=t.width+1,'Actual team number is not ellipsized '+JSON.stringify({width,...t}));
      const composition=await page.locator('#bcast .bc-main').evaluate(e=>[...e.children].map(n=>n.className));assert.deepEqual(composition,['bc-side bc-reference-side r','bc-score-panel r','bc-clock','bc-score-panel b','bc-side bc-reference-side b']);
      assert.equal(await page.locator('#bcHubB').textContent(),'123');assert.equal(await page.locator('#bcHubR').textContent(),'66');assert.equal(await page.locator('.bc-team-entry').count(),6);assert.doesNotMatch(await page.locator('#bcast').textContent(),/240/);
      assert.equal(await page.locator('#bcPhase').isVisible(),phase==='teleop');
      if(width===1440||width===390)await page.screenshot({path:`dist/ui-review/hud-fixture-${phase}-${width}.png`});
    }
  }
  // Splitscreen shares the actual compact box; no visual scale can hide a larger layout box.
  await page.setViewportSize({width:1366,height:768});await page.evaluate(()=>document.body.classList.add('split'));const splitSize=await page.locator('#bcast').boundingBox();assert.ok(splitSize.width<=1000.5);assert.deepEqual(await page.locator('#bcast').evaluate(e=>{const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);return [m.a,m.d];}),[1,1]);assert.ok(Math.abs(splitSize.x+splitSize.width/2-683)<1);await page.evaluate(()=>document.body.classList.remove('split'));
  // Match lifecycle captions remain visible even outside normal teleop shifts.
  for(const [on,phase,over,label]of [[false,'teleop',false,'Free Drive'],[true,'delay',false,'Auto scoring'],[true,'post',false,'Final scoring'],[true,'teleop',true,'Final']]){await page.evaluate(s=>{Object.assign(match,{on:s.on,phase:s.phase,over:s.over});updateBcast();drawOverlay();},{on,phase,over});assert.equal(await page.locator('#bcPhase').textContent(),label);assert.equal(await page.locator('#bcPhase').isVisible(),true);assert.equal(await page.locator('#bcast').evaluate(e=>e.classList.contains('broadcast-caption')),true);}
  for(const width of [320,390]){await page.setViewportSize({width,height:900});await page.evaluate(()=>{Object.assign(match,{on:true,phase:'teleop',over:false,t:120});updateBcast();});const sizes=await page.locator('.bc-team-entry>span,.bc-score-name,#bcPhase,#bcHubB,#bcHubR').evaluateAll(nodes=>nodes.map(e=>({text:e.textContent,size:parseFloat(getComputedStyle(e).fontSize),scroll:e.scrollWidth,width:e.clientWidth})));for(const s of sizes){assert.ok(s.size>=(['123','66'].includes(s.text)?18:12),'Readable mobile scoreboard text '+JSON.stringify({width,...s}));assert.ok(s.scroll<=s.width+1,'All actual team numbers remain readable '+JSON.stringify({width,...s}));}assert.equal(await page.locator('.bc-fuel-value small:visible').count(),0);}
  for(const alliance of ['Red','Blue'])for(const field of ['score','teams','fuel scored'])assert.equal(await page.getByRole('group',{name:alliance+' alliance '+field,exact:true}).count(),1,'Named scoreboard group in accessibility tree');
  const contrast=await page.locator('.bc-score-panel.r').evaluate(e=>{const rgb=getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0,3).map(Number),linear=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return 1.05/(linear[0]*.2126+linear[1]*.7152+linear[2]*.0722+.05);});assert.ok(contrast>=4.5,'Reference red supports readable white labels');
  const arena=await page.evaluate(()=>{Object.assign(match,{on:true,phase:'auto',over:false,t:17});drawOverlay();const g=ovC.getContext('2d'),color=(x,y)=>[...g.getImageData(x,y,1,1).data].slice(0,3);return {colors:[color(20,5),color(450,10),color(640,10),color(800,10),color(1200,5)],textureUpdated:ovTex.needsUpdate,originalArenaDraws,png:ovC.toDataURL('image/png')};});
  assert.deepEqual(arena.colors,[[148,11,18],[229,22,35],[255,255,255],[0,116,185],[0,75,117]],'Arena canvas uses the same reference composition');assert.equal(arena.textureUpdated,true);assert.equal(arena.originalArenaDraws,0);fs.writeFileSync('dist/ui-review/reference-arena-overlay.png',Buffer.from(arena.png.split(',')[1],'base64'));
  const cache=await page.evaluate(()=>{const g=ovC.getContext('2d'),clear=g.clearRect;let clears=0;g.clearRect=function(...a){clears++;return clear.apply(this,a);};drawOverlay();drawOverlay();GAME.fuel.red++;drawOverlay();g.clearRect=clear;GM={broadcast:false};drawOverlay();GM={broadcast:true};return {clears,originalArenaDraws};});assert.equal(cache.clears,1,'Only changed live data redraws the overlay');assert.equal(cache.originalArenaDraws,1,'Non-REBUILT overlays delegate to the original painter');
  console.log('BROADCAST LAYOUT VERIFIED:seven widths, compact1000x80 desktop HUD, centered splitscreen, auto/teleop, reference red-left/blue-right composition, six complete teams, fuel/clock visibility and no overflow');
}finally{await browser.close();}
