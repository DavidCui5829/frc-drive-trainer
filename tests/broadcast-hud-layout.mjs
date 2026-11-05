// Render real HUD markup/formatters in isolation; no simulation or fabricated live match.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/sim_src.html','utf8');
const take=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage();
fs.mkdirSync('dist/ui-review',{recursive:true});
try{
  await page.setContent('<style>'+source.match(/<style>([\s\S]*?)<\/style>/)[1]+'</style>'+take('<div id="bcast"','<div id="tools"'));
  await page.addStyleTag({content:'@font-face{font-family:Inter;src:url(data:font/ttf;base64,'+fs.readFileSync('assets/inter.ttf').toString('base64')+');font-weight:100 900}body{background:#626970}'});
  await page.addStyleTag({content:fs.readFileSync('src/broadcast-hud.css','utf8')});
  await page.addScriptTag({content:`var FM='rebuilt',mode='free',match={on:true,phase:'auto',t:20,over:false},S={team:'5829',alliance:'blue',station:2},RP={team:'5829'},SPLIT=null,SHIFT={first:'blue'},GAME={score:{blue:246,red:132},fuel:{blue:123,red:66}},BCK='';var $=id=>document.getElementById(id),hubLightMode=()=> 'solid',allianceTeams=al=>al==='blue'?['5829','','']:['9995','',''];\n`+take('function hubPhase(){','function hubLive(')+'\n'+take('function updateBcast(){','function fmtClock(')+'\n'+take('function fmtClock(','function freeRebuiltHTML(')});
  await page.addScriptTag({content:fs.readFileSync('src/broadcast-hud.js','utf8')});
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [1440,1366,860,390,320]){
    await page.setViewportSize({width,height:900});
    for(const phase of ['auto','teleop']){
      await page.evaluate(phase=>{match.phase=phase;match.t=phase==='auto'?20:124;updateBcast();},phase);
      const boxes=await page.locator('#bcast,#bcScB,#bcScR,#bcClock,#bcHubB,#bcHubR,#bcTeamsB,#bcTeamsR').evaluateAll(els=>els.map(el=>({id:el.id,x:el.getBoundingClientRect().x,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width,scroll:el.scrollWidth,client:el.clientWidth,display:getComputedStyle(el).display,font:getComputedStyle(el).fontFamily})));
      for(const box of boxes){assert.ok(box.x>=-.5&&box.right<=width+.5,phase+' '+width+' '+JSON.stringify(box));assert.notEqual(box.display,'none',box.id+' remains visible');assert.ok(box.scroll<=box.client+1,phase+' '+width+' text fits '+JSON.stringify(box));}
      assert.equal(await page.locator('#bcPhase').isVisible(),phase==='teleop');
      if(width===1440||width===390)await page.screenshot({path:`dist/ui-review/hud-fixture-${phase}-${width}.png`});
    }
  }
  console.log('BROADCAST LAYOUT VERIFIED:five widths, auto/teleop, score/fuel/team/clock visibility and no overflow');
}finally{await browser.close();}
