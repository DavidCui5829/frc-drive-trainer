import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';

const code=fs.readFileSync(new URL('../src/match-crowd.js',import.meta.url),'utf8');
let writes=0,previousCalls=0;
function object(properties={}){
 let visible=true;
 return {...properties,get visible(){return visible;},set visible(value){visible=value;writes++;}};
}
const bodies=object({isInstancedMesh:true,material:{isMeshLambertMaterial:true}});
const heads=object({isInstancedMesh:true,material:{isMeshLambertMaterial:true}});
const lights=object({isInstancedMesh:true,material:{isMeshStandardMaterial:true}});
const lenses=object({isInstancedMesh:true,material:{isMeshBasicMaterial:true}});
const bleachers=object({material:{isMeshLambertMaterial:true}}),staffGroup=object();
const scene={onBeforeRender(...args){assert.equal(this,scene);assert.deepEqual(args,['renderer','scene','camera']);previousCalls++;}};
const match={on:false,over:false};
const context=vm.createContext({arena:{children:[bodies,heads,lights,lenses,bleachers,staffGroup]},staffGroup,scene,match});
vm.runInContext(code,context);
const render=()=>scene.onBeforeRender('renderer','scene','camera');
const people=[bodies,heads,staffGroup],venue=[lights,lenses,bleachers];
for(const state of [
 {on:true,over:false,visible:false,label:'match countdown / auto'},
 {on:true,over:false,visible:false,label:'teleop / paused match / online'},
 {on:true,over:true,visible:true,label:'results'},
 {on:true,over:false,visible:false,label:'restart'},
 {on:false,over:false,visible:true,label:'quit / free drive'}
]){
 Object.assign(match,{on:state.on,over:state.over});render();
 assert.ok(people.every(person=>person.visible===state.visible),state.label);
 assert.ok(venue.every(part=>part.visible),'venue remains visible: '+state.label);
}
const writesBefore=writes,start=performance.now();
for(let i=0;i<100000;i++)render();
const elapsed=performance.now()-start;
assert.equal(writes,writesBefore,'stable match state never rewrites visibility');
assert.equal(previousCalls,100005,'previous scene callback is preserved');
assert.equal(match.on,false,'no gameplay state mutation');
console.log('MATCH CROWD VERIFIED '+JSON.stringify({stableCallbacks:100000,visibilityWrites:0,callbackMs:elapsed}));
