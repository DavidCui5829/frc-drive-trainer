/* Reusable storage for complete rollback graphs. An arena belongs to ONE saved state; only a retired
   state may be recycled. Live simulation roots, retained checkpoints and published frames never share it. */
(function(root){'use strict';
class Arena{
  // One pool record per kind ({pool, i, epoch}): one Map lookup per object instead of three. Plain objects keep their
  // key list beside them, so reuse can check the shape without allocating (a checkpoint holds ~1.3k objects, ~4k arrays).
  // During a copy the array and plain-object records (most of a checkpoint) are also held in fields: no lookup for those.
  constructor(){this.pools=new Map();this.seen=new Map();this.allocations=0;this.reuses=0;this.epoch=0;this.arrays=null;this.objects=null;}
  begin(){this.epoch++;this.seen.clear();this.arrays=this.objects=null;return this.seen;}
  end(){this.seen.clear();this.arrays=this.objects=null;for(const [kind,rec]of this.pools)if(rec.epoch!==this.epoch)this.pools.delete(kind);}
  rec(kind){let r=this.pools.get(kind);if(!r)this.pools.set(kind,r={pool:[],keys:[],i:0,epoch:this.epoch});else if(r.epoch!==this.epoch){r.epoch=this.epoch;r.i=0;}return r;}
  take(kind){const r=this.rec(kind),i=r.i++;if(i<r.pool.length){this.reuses++;return r.pool[i];}return undefined;}
  store(kind,value){const r=this.pools.get(kind);r.pool[r.i-1]=value;this.allocations++;return value;}
}
const SKIP='_roofP',THREE_KEY=k=>k==='isQuaternion'||k==='isVector3'||k==='isMatrix4';
// NetState.referenceId for the copy under way, read once per copy rather than once per object (net_state.js loads after
// this file, so it is read when a copy starts).
let referenceId=null;
function clone(v,seen=new Map(),arena=null){referenceId=root.NetState?.referenceId??null;return copy(v,seen,arena);}
// The copy is the same as before 2026-11-25 (the same graph, keys in the same order, the same sharing); it costs less per
// object: one lookup in seen (it never holds undefined: every value is a copy or, for a restore, a live root), the external
// check after it (an external reference is never a key of seen, so the order changes nothing), no Map lookup for an
// array or a plain object in an arena, and a plain object goes straight to its copy instead of past the Map / Set / buffer
// / THREE tests. tests/snapshotclone-bench.mjs compares every saved state with the older copy's.
function copy(v,seen,arena){
  if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
  const was=seen.get(v);if(was!==undefined)return was;
  if(referenceId!==null){const external=referenceId(v);if(external!==undefined)return root.NetState.resolveReference(external);}
  let out;
  if(Array.isArray(v)){
    if(arena!==null){const r=arena.arrays||(arena.arrays=arena.rec('array')),i=r.i++;if(i<r.pool.length){out=r.pool[i];arena.reuses++;}else{out=r.pool[i]=[];arena.allocations++;}}
    else out=[];
    seen.set(v,out);const n=v.length;out.length=n;
    // Physics lists are dense. Preserve their existing simClone semantics for sparse indices too.
    for(let i=0;i<n;i++){const x=v[i];out[i]=x!==null&&typeof x==='object'?copy(x,seen,arena):typeof x==='function'?undefined:x;}return out;}
  if(arena!==null){const proto=Object.getPrototypeOf(v);if(proto===Object.prototype||proto===null){out=plainInto(v,seen,arena,proto);if(out!==undefined)return out;}}
  if(v instanceof Map){out=arena?.take('map');if(!out){out=new Map();arena?.store('map',out);}seen.set(v,out);out.clear();for(const [k,x]of v)out.set(copy(k,seen,arena),copy(x,seen,arena));return out;}
  if(v instanceof Set){out=arena?.take('set');if(!out){out=new Set();arena?.store('set',out);}seen.set(v,out);out.clear();for(const x of v)out.add(copy(x,seen,arena));return out;}
  if(v instanceof ArrayBuffer){const kind='buffer:'+v.byteLength;out=arena?.take(kind);if(!out){out=new ArrayBuffer(v.byteLength);arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out).set(new Uint8Array(v));return out;}
  if(ArrayBuffer.isView(v)){
    if(v instanceof DataView){const kind='view:'+v.byteLength;out=arena?.take(kind);if(!out){out=new DataView(new ArrayBuffer(v.byteLength));arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out.buffer,out.byteOffset,out.byteLength).set(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return out;}
    const C=v.constructor,kind='typed:'+C.name+':'+v.length;out=arena?.take(kind);if(!out){out=new C(v.length);arena?.store(kind,out);}seen.set(v,out);out.set(v);return out;}
  if(v.isQuaternion||v.isVector3||v.isMatrix4){const kind=v.isQuaternion?'quaternion':v.isVector3?'vector3':'matrix4';out=arena?.take(kind);if(!out){out=v.clone();arena?.store(kind,out);}seen.set(v,out);out.copy(v);return out;}
  const proto=Object.getPrototypeOf(v);if(proto!==null&&proto!==Object.prototype)return v;
  // A plain object without an arena (a restore, a checkpoint): always a fresh object.
  let keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);out=Object.create(proto);
  seen.set(v,out);fill(v,out,keys,seen,arena);return out;
}
// A plain object copied into its arena slot. Reuse a pooled object only when it already has exactly these keys in this
// order. Deleting / re-adding keys gives objects another property order (and V8 dictionary mode); a restore copies that
// order into the LIVE physics objects, which then run slower. Measured: replay ticks ~15 % slower with blind reuse (six
// robots, full field). A key list that names isQuaternion / isVector3 / isMatrix4 is marked: such an object, if one of
// those is set, goes the THREE way as it always did (undefined here, nothing taken from the pool).
function plainInto(v,seen,arena,proto){
  const r=proto===null?arena.rec('nullObject'):arena.objects||(arena.objects=arena.rec('object')),i=r.i;
  let out=r.pool[i],shape=r.keys[i];
  if(out!==undefined){const pk=shape.keys;let j=0;for(const k in v){if(k===SKIP)continue;if(k!==pk[j++]){out=undefined;break;}}if(j!==pk.length)out=undefined;}
  if(out===undefined){let keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);shape={keys,three:keys.some(THREE_KEY)};
    if(shape.three&&(v.isQuaternion||v.isVector3||v.isMatrix4))return undefined;
    out=Object.create(proto);r.pool[i]=out;r.keys[i]=shape;arena.allocations++;}
  else{if(shape.three&&(v.isQuaternion||v.isVector3||v.isMatrix4))return undefined;arena.reuses++;}
  r.i=i+1;seen.set(v,out);fill(v,out,shape.keys,seen,arena);return out;}
function fill(v,out,keys,seen,arena){
  for(let i=0;i<keys.length;i++){const k=keys[i],x=v[k],value=x!==null&&typeof x==='object'?copy(x,seen,arena):typeof x==='function'?undefined:x;
    if(k==='__proto__')Object.defineProperty(out,k,{value,writable:true,enumerable:true,configurable:true});else out[k]=value;}}
root.NetSnapshot=Object.freeze({Arena,clone});
})(typeof globalThis==='object'?globalThis:this);
