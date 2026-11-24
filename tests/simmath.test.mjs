// Deterministic Math functions for rollback physics (src/sim_math.js): sin, cos, exp, log, atan, atan2, tanh, hypot. V8 has
// changed them between versions (Chrome 153 and 157 round some cosines differently; V8 12.4 computes exp, log, atan, atan2
// and tanh with fdlibm, Chrome 153 and 157 otherwise), so the page brings its own, which must give the same bits in every
// engine. Node runs the same file: the fingerprints below are what Chrome 153, Chrome 157 and Node all produced.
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
assert.equal(vm.runInContext("['exp','log','atan','atan2','tanh','hypot'].every(k=>Math[k]===SimMath[k]&&SimMath.native[k]!==SimMath[k])",page),true,'and as the other Math functions');
// A worker (the shooter calibration) gets them from the module's own source, installed though it has no document.
assert.ok(typeof M.source==='string'&&M.source.startsWith('function simMath('),'SimMath.source is the module');
const worker=vm.createContext({});vm.runInContext('('+M.source+')(globalThis,true)',worker);
assert.equal(vm.runInContext("['sin','cos','exp','log','atan','atan2','tanh','hypot'].every(k=>Math[k]===SimMath[k]&&SimMath.native[k]!==SimMath[k])",worker),true,'a worker that asks uses them as Math.*');
for(const [k,x,v] of [['cos',-0.04804411204531789,0.9988461036300031],['sin',1e5,0.03574879797201651],['exp',0.5,1.6487212707001282],['tanh',0.5,0.46211715726000974]])
  assert.equal(bits(vm.runInContext('Math.'+k+'('+x+')',worker)),bits(v),'the worker\'s Math.'+k+'('+x+') has the page\'s bits');
// exp, log, atan, atan2, tanh: fdlibm as V8 12.4 has it; hypot: V8's own algorithm. Fixed values, special cases, then the same
// million inputs (wide ranges, tiny and huge values) whose fingerprints every engine must reproduce.
for(const [k,args,v] of [['exp',[1],2.718281828459045],['exp',[0.5],1.6487212707001282],['exp',[-745.1332191019412],0],['exp',[710],Infinity],['exp',[-Infinity],0],
  ['log',[10],2.302585092994046],['log',[0],-Infinity],['log',[-1],NaN],['log',[5e-324],-744.4400719213812],
  ['atan',[1],0.7853981633974483],['atan',[-Infinity],-1.5707963267948966],['atan2',[1,-1],2.356194490192345],['atan2',[-0,-1],-Math.PI],['atan2',[0,-0],Math.PI],['atan2',[-0,0],-0],
  ['tanh',[0.5],0.46211715726000974],['tanh',[-30],-1],['tanh',[-0],-0],
  ['hypot',[3,4],5],['hypot',[],0],['hypot',[-0],0],['hypot',[NaN,Infinity],Infinity],['hypot',[NaN,1],NaN],['hypot',[1e-200,1e-200,1e-200],1.7320508075688773e-200],['hypot',[1,2,3,4,5],7.416198487095663]]){
  const got=M[k](...args);assert.ok(Object.is(got,v)||(got!==got&&v!==v),k+'('+args+') = '+got+', expected '+v);}
{const sp=[0,-0,1,-1,0.5,2,-2,Infinity,-Infinity,NaN,5e-324,-5e-324,2.2250738585072014e-308,1e-300,1e300,-1e300,1.7976931348623157e308,709.78,709.7827128933840,-745.1,-745.13321910194122,22,-22,1e-9,0.4375,1.1875,2.4375,3.141592653589793,1.5707963267948966];
  const R={exp:[[-750,750],[-1,1],[-1e-7,1e-7]],log:[[0,1e10],[0.5,2],[0,1e-300]],atan:[[-1e3,1e3],[-3,3],[-1e-8,1e-8]],tanh:[[-30,30],[-1.2,1.2],[-1e-7,1e-7]],sin:[[-10,10],[-1e6,1e6],[-0.3,0.3]],cos:[[-10,10],[-1e6,1e6],[-0.3,0.3]]};
  let s=31337;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;},mix=(h,v)=>{F[0]=v!==v?NaN:v;h=Math.imul(h^U[0],16777619);return Math.imul(h^U[1],16777619);};
  const fp={},worstUlp={},N=1000000;
  for(const k of Object.keys(R)){let h=2166136261,w=0;for(const x of sp)h=mix(h,M[k](x));
    for(let i=0;i<N;i++){const r=R[k][i%3],x=r[0]+(r[1]-r[0])*rnd(),v=M[k](x),e=Math[k](x);h=mix(h,v);if(Number.isFinite(e)&&e!==0)w=Math.max(w,Math.abs(v-e)/ulp(e));}fp[k]=(h>>>0).toString(16);worstUlp[k]=w;}
  {let h=2166136261,w=0;for(const y of sp)for(const x of sp)h=mix(h,M.atan2(y,x));
    for(let i=0;i<N;i++){const y=(rnd()-0.5)*20*(i%7?1:1e-200),x=(rnd()-0.5)*20*(i%11?1:1e200),v=M.atan2(y,x),e=Math.atan2(y,x);h=mix(h,v);if(e!==0)w=Math.max(w,Math.abs(v-e)/ulp(e));}fp.atan2=(h>>>0).toString(16);worstUlp.atan2=w;}
  {let h=2166136261;for(const a of sp)for(const b of sp){h=mix(h,M.hypot(a,b));h=mix(h,M.hypot(a,b,0.5));h=mix(h,M.hypot(a,0.5,b));}
    for(let i=0;i<N;i++){const a=(rnd()-0.5)*20,b=(rnd()-0.5)*(i%5?20:1e-6),c=(rnd()-0.5)*3;h=mix(h,M.hypot(a,b));h=mix(h,M.hypot(a,b,c));}
    for(const v of [M.hypot(),M.hypot(3),M.hypot(-0),M.hypot(1,2,3,4,5),M.hypot(NaN,1,Infinity,2)])h=mix(h,v);fp.hypot=(h>>>0).toString(16);}
  assert.deepEqual(fp,{exp:'644d7d67',log:'22832f24',atan:'2af68262',tanh:'c9ad7d41',sin:'54c94b53',cos:'78b9c6c9',atan2:'7535583d',hypot:'3f8da9c'},'fingerprints of every function');
  // Within a few ulp of this engine's own (V8 12.4 in Node 22 gives exactly these; Chrome 157 is at most 1 ulp away, tanh 3)
  for(const [k,lim]of Object.entries({exp:1,log:1,atan:1,atan2:1,tanh:3,sin:1,cos:1}))assert.ok(worstUlp[k]<=lim,k+' is '+worstUlp[k]+' ulp from Node');}
console.log('PASS deterministic sin, cos, exp, log, atan, atan2, tanh and hypot: fixed bits, special cases and fingerprints; sin/cos '+(100*same/(2*N)).toFixed(1)+'% identical to Node');
