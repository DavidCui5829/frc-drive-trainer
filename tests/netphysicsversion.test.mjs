// A host running load-dependent steering must reject clients using the previous ground model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const current=Number(source.match(/NET_V=(\d+)/)[1]),previousGroundModel=7;
assert.ok(current>previousGroundModel);
const start=source.indexOf('function netHello('),end=source.indexOf('function netHostData(',start);
const sent=[],timers=[],ctx=vm.createContext({NET_V:current,NET_MAX:6,ONL:{conns:new Map()},SPLIT:{c:Array.from({length:6},()=>({}))},setTimeout:f=>timers.push(f)});
vm.runInContext(source.slice(start,end),ctx);
let closed=0;const conn={send:m=>sent.push(m),close:()=>closed++};
ctx.netHello(conn,{v:previousGroundModel});assert.equal(sent.at(-1).t,'bye');assert.match(sent.at(-1).why,/different versions.*reload/i);
timers.pop()();assert.equal(closed,1);assert.equal(conn._adding,undefined);
ctx.netHello(conn,{v:current});assert.match(sent.at(-1).why,/room is full/i,'matching physics reaches ordinary room admission');
console.log('PASS old physics rejected before admission, reload guidance and matching-version admission ERRORS []');
