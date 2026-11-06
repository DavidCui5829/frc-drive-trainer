// Match-only hint suppression: no frame polling, help or gameplay state changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';

const source=fs.readFileSync(new URL('../src/match-controls.js',import.meta.url),'utf8');
let hidden=false,writes=0,calls=0,lastNow;
const hint={get hidden(){return hidden;},set hidden(value){hidden=value;writes++;}};
const match={on:false,over:false,phase:'auto',t:20};
const context=vm.createContext({match,document:{getElementById(id){assert.equal(id,'hint');return hint;}},
  updateHud(now){calls++;lastNow=now;return 'original';}});
vm.runInContext(source,context);
const update=()=>vm.runInContext('updateHud(123)',context);
assert.equal(hint.hidden,false,'Free drive retains the original hint');
match.on=true;
assert.equal(update(),'original','Original HUD return value preserved');
assert.equal(lastNow,123,'Original HUD time argument preserved');
assert.equal(hint.hidden,true,'Active match countdown hides the hint');
for(const phase of ['auto','delay','teleop','post']){
  match.phase=phase;update();assert.equal(hint.hidden,true,phase+' hides the hint');
}
context.paused=true;context.pmOpen=true;update();
assert.equal(hint.hidden,true,'Pause keeps the match hint hidden');
context.paused=false;context.pmOpen=false;update();
assert.equal(hint.hidden,true,'Resume keeps the match hint hidden');
const stableWrites=writes;
const start=performance.now();
vm.runInContext('for(let i=0;i<100000;i++)updateHud(i)',context);
const updatesMs=performance.now()-start;
assert.equal(writes,stableWrites,'No repeated DOM writes in steady match state');
assert.ok(calls>=100000,'Original HUD still called');
match.over=true;update();assert.equal(hint.hidden,false,'Match completion restores the hint');
match.over=false;update();assert.equal(hint.hidden,true,'Restart hides it again');
match.on=false;update();assert.equal(hint.hidden,false,'Returning to free drive restores it');
assert.equal(match.t,20,'Match time unchanged');
assert.equal(match.phase,'post','Match phase unchanged');
console.log('MATCH CONTROLS VERIFIED '+JSON.stringify({updates:100000,updatesMs,domWrites:writes}));
