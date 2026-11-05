// Exercise the new presentation over the real score/phase formatter without WebGL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('src/sim_src.html','utf8'),presentation=fs.readFileSync('src/broadcast-hud.js','utf8');
const take=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
class Element{
  constructor(){this.textContent='';this.innerHTML='';this.hidden=false;this.className='';this.dataset={};this.attributes={};this.children=[];this.classes=new Set();this.classList={add:name=>this.classes.add(name),toggle:(name,on)=>{if(on)this.classes.add(name);else this.classes.delete(name);}};}
  setAttribute(name,value){this.attributes[name]=value;}
  get textContent(){return this._textContent;}
  set textContent(value){this._textContent=String(value);}
  appendChild(child){this.children.push(child);}
  replaceChildren(...children){this.children=children;}
}
const ids=Object.fromEntries(['bcast','bcScB','bcScR','bcHubB','bcHubR','bcArrB','bcArrR','bcPhase','bcTitle','bcClock','bcTeamsB','bcTeamsR'].map(id=>[id,new Element()]));
const plaques={'.bc-tab.l small':new Element(),'.bc-tab.l b':new Element()};ids.bcast.querySelector=selector=>plaques[selector];
let geometryReads=0;ids.bcast.getBoundingClientRect=()=>{geometryReads++;return {height:110};};
const body=new Element();body.style={setProperty(){}};
const context=vm.createContext({
  document:{getElementById:id=>ids[id],body,createElementNS:()=>new Element()},$:id=>ids[id],
  FM:'rebuilt',mode:'free',match:{on:true,phase:'auto',t:20,over:false},S:{team:'5829',alliance:'blue',station:2},RP:{team:'5829'},SPLIT:null,SHIFT:{first:'blue'},
  GAME:Object.freeze({score:Object.freeze({blue:246,red:132}),fuel:Object.freeze({blue:123,red:66})}),
  hubLightMode:()=> 'solid',allianceTeams:alliance=>alliance==='blue'?['5829','9995','']:['9128','',''],console
});
vm.runInContext('let BCK="";\n'+take('function hubPhase(){','function hubLive(')+'\n'+take('function updateBcast(){','function fmtClock(')+'\n'+take('function fmtClock(','function freeRebuiltHTML('),context);
vm.runInContext(presentation,context);
assert.equal(ids.bcClock.textContent,'0:20','Auto retains the real clock');assert.equal(ids.bcPhase.hidden,true,'Auto has no shift row');
assert.equal(ids.bcTitle.textContent,'Singleplayer');assert.equal(plaques['.bc-tab.l small'].textContent,'2026 SEASON','No official Championship claim');
assert.equal(ids.bcScB.textContent,'246');assert.equal(ids.bcHubR.textContent,'66');assert.match(ids.bcTeamsB.innerHTML,/5829/);assert.match(ids.bcTeamsR.innerHTML,/9128/);
const cases=[[140,'Transition · 0:10'],[130,'Shift 2 · 0:25'],[105,'Shift 3 · 0:25'],[80,'Shift 4 · 0:25'],[55,'Shift 5 · 0:25'],[30,'Endgame · 0:30'],[14.4,'Endgame · 0:15'],[0,'Endgame · 0:00']];
for(const [time,label] of cases){context.match=Object.freeze({on:true,phase:'teleop',t:time,over:false});vm.runInContext('updateBcast()',context);assert.equal(ids.bcPhase.hidden,false);assert.equal(ids.bcPhase.textContent,label);assert.equal(ids.bcClock.textContent,Math.floor(Math.ceil(time)/60)+':'+String(Math.ceil(time)%60).padStart(2,'0'),'Main clock stays simulator-owned');}
context.match={on:true,phase:'teleop',t:120,over:false};vm.runInContext('updateBcast()',context);assert.ok(ids.bcArrR.classes.has('on')&&!ids.bcArrB.classes.has('on'),'Real active-alliance indicators remain intact');
context.SPLIT={online:true,c:[]};vm.runInContext('updateBcast()',context);assert.equal(ids.bcTitle.textContent,'Online');
context.SPLIT={online:false,c:[]};vm.runInContext('updateBcast()',context);assert.equal(ids.bcTitle.textContent,'Splitscreen');
context.SPLIT=null;
for(const [phase,over,title] of [['delay',false,'Singleplayer · Auto scoring'],['post',false,'Singleplayer · Final scoring'],['teleop',true,'Singleplayer · Final']]){context.match={on:true,phase,t:0,over};vm.runInContext('updateBcast()',context);assert.equal(ids.bcTitle.textContent,title);assert.equal(ids.bcPhase.hidden,true);}
context.match={on:false,phase:'teleop',t:0,over:false};vm.runInContext('updateBcast()',context);assert.equal(ids.bcTitle.textContent,'Free Drive');assert.equal(ids.bcPhase.hidden,true);
assert.equal(ids.bcScB.dataset.digits,'3','Three-digit scores receive width-aware type sizing');
const geometryBefore=geometryReads,started=performance.now();for(let i=0;i<1000;i++)vm.runInContext('updateBcast()',context);const handlerMs=performance.now()-started;
assert.equal(geometryReads-geometryBefore,1000,'Only the original HUD geometry read remains');
assert.ok(!/requestAnimationFrame|setInterval|setTimeout|getBoundingClientRect/.test(presentation),'Presentation adds no rendering loop, polling or geometry reads');
console.log('BROADCAST HUD VERIFIED '+JSON.stringify({realPhaseCases:cases.length,unchangedScores:true,unchangedClock:true,extraGeometryReads:0,thousandCallsMs:handlerMs}));
