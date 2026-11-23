// Deterministic Math.sin/Math.cos for rollback physics (src/sim_math.js). Chrome 153 and 157 round some cosines differently
// (found 2026-11-23: a server room on Chrome 153 drifted from players on Chrome 157); the page's own functions must give
// the same bits in every engine. Node runs the same file, so the fingerprint below is what every browser must produce.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const SRC=fs.readFileSync(new URL('../src/sim_math.js',import.meta.url),'utf8');
const ctx=vm.createContext({});vm.runInContext(SRC,ctx);const M=ctx.SimMath;
const bits=x=>{const f=new Float64Array([x]);return Buffer.from(f.buffer).toString('hex');};
// The inputs where Chrome 153 and Chrome 157 disagree (153 gives ...031, 157 gives ...030): one fixed answer everywhere.
for(const [x,s,c] of [[-0.04804411204531789,-0.048025631314550433,0.9988461036300031],[0.04727006098255515,0.04725245911630712,0.9988829786854223],
  [-0.025737901916727424,-0.025735060376625856,0.9996687984864845],[-7.809984934911788,-0.9990323013495275,0.04398250629815246],[1e5,0.03574879797201651,-0.9993608074382124]]){
  assert.equal(bits(M.sin(x)),bits(s),'sin '+x);assert.equal(bits(M.cos(x)),bits(c),'cos '+x);}
// Exact and special values keep the browser's behaviour: signed zero, quadrant points, NaN and infinities.
assert.ok(Object.is(M.sin(-0),-0)&&Object.is(M.sin(0),0)&&M.cos(-0)===1&&M.cos(0)===1);
assert.equal(M.sin(Math.PI/2),1);assert.equal(M.cos(Math.PI),-1);assert.equal(M.sin(-Math.PI/2),-1);
for(const x of [NaN,Infinity,-Infinity]){assert.ok(Number.isNaN(M.sin(x))&&Number.isNaN(M.cos(x)),'NaN for '+x);}
assert.equal(M.sin(1e-9),1e-9);assert.equal(M.cos(1e-9),1);
// Within one unit in the last place of Node's own Math on a million angles a robot can reach (and far beyond).
let s=12345;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
const F=new Float64Array(1),U=new Uint32Array(F.buffer),ulp=v=>{const a=Math.abs(v);return a<2.2250738585072014e-308?5e-324:2**(Math.floor(Math.log2(a))-52);};
let h=2166136261,worst=0,same=0;const N=1000000;
for(let i=0;i<N;i++){const x=(rnd()-0.5)*(i%3===0?1:i%3===1?14:2e4),a=M.sin(x),b=M.cos(x);
  worst=Math.max(worst,Math.abs(a-Math.sin(x))/ulp(Math.sin(x)),Math.abs(b-Math.cos(x))/ulp(Math.cos(x)));same+=(a===Math.sin(x))+(b===Math.cos(x));
  F[0]=a;h=Math.imul(h^U[0],16777619);h=Math.imul(h^U[1],16777619);F[0]=b;h=Math.imul(h^U[0],16777619);h=Math.imul(h^U[1],16777619);}
assert.ok(worst<=1,'at most 1 ulp from the engine, got '+worst);
assert.equal((h>>>0).toString(16),'cdd0bbec','the same bits as recorded (identical in Chrome 153, Chrome 157 and Node)');
// Installed only in a page (document present); Node's Math stays untouched.
assert.equal(vm.runInContext('Math.sin===SimMath.nativeSin&&Math.cos===SimMath.nativeCos',ctx),true,'no document: Math untouched');
const page=vm.createContext({document:{}});vm.runInContext(SRC,page);
assert.equal(vm.runInContext('Math.cos===SimMath.cos&&Math.sin===SimMath.sin&&SimMath.nativeCos!==SimMath.cos',page),true,'a page uses them as Math.sin/Math.cos');
console.log('PASS deterministic sin/cos: fixed bits for the Chrome 153/157 cases, <=1 ulp ('+(100*same/(2*N)).toFixed(1)+'% identical to Node), fingerprint cdd0bbec');
