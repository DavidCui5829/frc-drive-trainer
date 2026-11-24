// The room's math hash (window.SIM_MATH in src/sim_src.html), which a rollback room compares instead of browser names. With
// the page's own functions (src/sim_math.js) Chromium 157, Firefox 155 and WebKit 26.6 all computed 21b01169 (2026-11-24,
// tests/netxengine.mjs); Node's own Math (V8 12.4) gives another value, so the hash does tell such pages apart.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const html=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),own=fs.readFileSync(new URL('../src/sim_math.js',import.meta.url),'utf8');
const m=html.match(/window\.SIM_MATH=(\(\(\)=>\{[\s\S]*?\}\)\(\));/);assert.ok(m,'SIM_MATH is defined in sim_src.html');
const page=withOwn=>{const ctx=vm.createContext({document:{}});ctx.window=ctx;if(withOwn)vm.runInContext(own,ctx);return ctx;};
const A=page(true),B=page(false);
const hashA=vm.runInContext(m[1],A),hashB=vm.runInContext(m[1],B);
assert.equal(hashA,'21b01169','the page\'s own math gives the hash the browsers gave ('+hashA+')');
assert.notEqual(hashB,hashA,'the engine\'s own Math functions (here V8 12.4) give another hash');
assert.match(hashA,/^[0-9a-f]{8}$/);
// cost: computed once when the page loads
const fn=vm.runInContext('()=>'+m[1],A),t=performance.now(),N=200;for(let i=0;i<N;i++)fn();const us=(performance.now()-t)/N*1000;
assert.ok(us<5000,'well under 5 ms ('+us.toFixed(0)+' µs)');
console.log('PASS math hash: page functions '+hashA+' (as Chromium, Firefox and WebKit), Node\'s own '+hashB+'; '+us.toFixed(0)+' µs to compute');
