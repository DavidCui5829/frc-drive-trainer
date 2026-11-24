// tests/support/ordered-delay.mjs: delayed test links keep message order, as a WebSocket does. Bursts of messages with
// jittered, non-decreasing due times (as tests/rbsync.mjs makes them) must come out in the order sent and not early. The
// old way (one setTimeout per message) is run on the same bursts for comparison: it reorders some of them.
import assert from 'node:assert/strict';import {orderedDelay} from './support/ordered-delay.mjs';
let seed=5;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
async function run(ordered){const got=[],sent=new Map();let next=0,n=0;const put=orderedDelay(m=>{got.push(m);});
  for(let burst=0;burst<40;burst++){for(let i=0;i<25;i++){const id=n++;next=Math.max(next,performance.now()+10+r()*15);sent.set(id,next);
      if(ordered)put(next,id);else{const due=next;setTimeout(()=>got.push(id),due-performance.now());}}
    await new Promise(ok=>setTimeout(ok,3));}
  await new Promise(ok=>setTimeout(ok,80));return {got,sent,n};}
const a=await run(true);
assert.equal(a.got.length,a.n,'every message delivered');
let inv=0;for(let i=1;i<a.got.length;i++)if(a.got[i]<a.got[i-1])inv++;assert.equal(inv,0,'ordered queue: no message overtakes another');
const b=await run(false);let invOld=0;for(let i=1;i<b.got.length;i++)if(b.got[i]<b.got[i-1])invOld++;
// not early: the queue never delivers before a message's due time (checked live)
{const t0=performance.now(),early=[];const put=orderedDelay(m=>{if(performance.now()<m-0.3)early.push(m);});for(let i=0;i<50;i++)put(t0+5+i*0.4,t0+5+i*0.4);await new Promise(ok=>setTimeout(ok,60));assert.equal(early.length,0,'nothing leaves before its due time');}
// a closed link sends nothing more
{let live=true,count=0;const put=orderedDelay(()=>count++,()=>live);put(performance.now()+5,1);live=false;await new Promise(ok=>setTimeout(ok,20));assert.equal(count,0);}
console.log('PASS ordered delay: '+a.n+' messages in order (one timer per message reordered '+invOld+' of the same bursts here)');
