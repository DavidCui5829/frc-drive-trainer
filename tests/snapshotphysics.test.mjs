import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const s=await fs.readFile(new URL('../src/sim_src.html',import.meta.url),'utf8');
const RS={},c={netId:4,RP:{},S:{robot:'5829',alliance:'blue',station:2},RS,battery:{V:12,brown:false},player:{x:1,y:2,th:0,mods:Array.from({length:4},()=>({az:0,spin:0}))}};
const balls=[{st:'floor',x:3.21,y:2.34,z:.075},{st:'air',x:4.56,y:1.23,z:1.25},{st:'hub',x:5,y:3,z:2},
  {st:'intake',own:RS,hx:.5,hy:.1,hz:.2},{st:'held',own:RS,hx:.2,hy:-.1,hz:.4},
  {st:'feed',own:RS,ft:.5,fd:1,f0:[.1,.2,.3],f1:[.3,.4,.5]}];
const ctx=vm.createContext({Math,Int16Array,Uint16Array,Map,SPLIT:null,balls,ballMesh:{instanceMatrix:{array:new Float32Array(6*16)}},
  BALL_R:.075,FEED_P:[],feedDrawLocal:o=>o.f0.map((v,i)=>v+(o.f1[i]-v)*o.ft/o.fd),tick:0,snapCtxs:()=>[c],simTime:2,SHOT_MODES:['none','hub','ferry'],match:{on:false,phase:'free',t:0,ph:0},autoModeNow:()=>'',GM:{netState:()=>'blue'},
  GAME:Object.fromEntries(['score','hpPts','fuel','autoFuel','foulAl'].map(k=>[k,{blue:0,red:0}]))});
// Other protocol constants may share this declaration; extract the real declaration without depending on its first name.
vm.runInContext(s.match(/const [^;\n]*\bNET_CMD_MARK=[^;]*;/)[0].replace('const ','var ')+s.slice(s.indexOf('function botCmd('),s.indexOf('function botAccel(')),ctx);
for(const line of [/^const hasBlock=.*$/m,/^const rowPartsN=.*$/m,/^function rowParts\(.*$/m])vm.runInContext(s.match(line)[0].replace(/^const /,'var '),ctx);
vm.runInContext(s.slice(s.indexOf('const snapId='),s.indexOf('function netHostTick(')),ctx);
const snapshot=ctx.snapBuild();
assert.equal(snapshot.base.n,balls.length,'simulation fuel count is independent of render geometry');
assert.deepEqual(Array.from(snapshot.B),[321,234,8,456,123,125,0,0,-32768,50,10,20,20,-10,40,20,30,40]);
assert.deepEqual(Array.from(snapshot.H),[0,0,0,5,5,5]);
// a second turret and a wall that Retract raises travel after the first 34 numbers
const plain=snapshot.base.rb[0].length;c.RP={turrets:[{},{}],mechs:[{drive:'block'}]};RS.tur=[{turret:.5,hoodDeg:20}];RS.block=.7;const extra=ctx.snapBuild().base.rb[0];
assert.deepEqual(Array.from(extra.slice(34,37)),[.5,20,.7]);assert.equal(extra.length,plain+3);assert.equal(extra.length-34-17,ctx.rowPartsN(c.RP));c.RP={};
ctx.ballMesh=null;const noMesh=ctx.snapBuild();assert.deepEqual(Array.from(noMesh.B),Array.from(snapshot.B),'headless hosts do not need a GPU instance table');
console.log('PASS authoritative snapshots: floor, flight, hub, intake, held/feed, stale and absent render meshes');
