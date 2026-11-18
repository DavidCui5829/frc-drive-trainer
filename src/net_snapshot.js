/* Reusable storage for complete rollback graphs. An arena belongs to ONE saved state; only a retired
   state may be recycled. Live simulation roots, retained checkpoints and published frames never share it. */
(function(root){'use strict';
class Arena{
  // One pool record per kind ({pool, i, epoch}): one Map lookup per object instead of three. Plain objects keep their
  // key list beside them, so reuse can check the shape without allocating (a checkpoint holds ~1.3k objects, ~4k arrays).
  constructor(){this.pools=new Map();this.seen=new Map();this.allocations=0;this.reuses=0;this.epoch=0;}
  begin(){this.epoch++;this.seen.clear();return this.seen;}
  end(){this.seen.clear();for(const [kind,rec]of this.pools)if(rec.epoch!==this.epoch)this.pools.delete(kind);}
  rec(kind){let r=this.pools.get(kind);if(!r)this.pools.set(kind,r={pool:[],keys:[],i:0,epoch:this.epoch});else if(r.epoch!==this.epoch){r.epoch=this.epoch;r.i=0;}return r;}
  take(kind){const r=this.rec(kind),i=r.i++;if(i<r.pool.length){this.reuses++;return r.pool[i];}return undefined;}
  store(kind,value){const r=this.pools.get(kind);r.pool[r.i-1]=value;this.allocations++;return value;}
}
const SKIP='_roofP';
function clone(v,seen=new Map(),arena=null){
  if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
  const external=root.NetState?.referenceId?.(v);if(external!==undefined)return root.NetState.resolveReference(external);
  const was=seen.get(v);if(was!==undefined||seen.has(v))return was;
  let out;
  if(Array.isArray(v)){out=arena?.take('array');if(!out){out=[];arena?.store('array',out);}seen.set(v,out);const n=v.length;out.length=n;
    // Physics lists are dense. Preserve their existing simClone semantics for sparse indices too.
    for(let i=0;i<n;i++){const x=v[i];out[i]=x!==null&&typeof x==='object'?clone(x,seen,arena):typeof x==='function'?undefined:x;}return out;}
  if(v instanceof Map){out=arena?.take('map');if(!out){out=new Map();arena?.store('map',out);}seen.set(v,out);out.clear();for(const [k,x]of v)out.set(clone(k,seen,arena),clone(x,seen,arena));return out;}
  if(v instanceof Set){out=arena?.take('set');if(!out){out=new Set();arena?.store('set',out);}seen.set(v,out);out.clear();for(const x of v)out.add(clone(x,seen,arena));return out;}
  if(v instanceof ArrayBuffer){const kind='buffer:'+v.byteLength;out=arena?.take(kind);if(!out){out=new ArrayBuffer(v.byteLength);arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out).set(new Uint8Array(v));return out;}
  if(ArrayBuffer.isView(v)){
    if(v instanceof DataView){const kind='view:'+v.byteLength;out=arena?.take(kind);if(!out){out=new DataView(new ArrayBuffer(v.byteLength));arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out.buffer,out.byteOffset,out.byteLength).set(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return out;}
    const C=v.constructor,kind='typed:'+C.name+':'+v.length;out=arena?.take(kind);if(!out){out=new C(v.length);arena?.store(kind,out);}seen.set(v,out);out.set(v);return out;}
  if(v.isQuaternion||v.isVector3||v.isMatrix4){const kind=v.isQuaternion?'quaternion':v.isVector3?'vector3':'matrix4';out=arena?.take(kind);if(!out){out=v.clone();arena?.store(kind,out);}seen.set(v,out);out.copy(v);return out;}
  const proto=Object.getPrototypeOf(v);if(proto!==null&&proto!==Object.prototype)return v;
  // Reuse a pooled object only when it already has exactly these keys in this order. Deleting / re-adding keys gives
  // objects another property order (and V8 dictionary mode); a restore copies that order into the LIVE physics objects,
  // which then run slower. Measured: replay ticks ~15 % slower with blind reuse (six robots, full field).
  const kind=proto===null?'nullObject':'object';let keys=null;
  if(arena){const r=arena.rec(kind),i=r.i++;const prev=r.pool[i],pk=r.keys[i];
    if(prev!==undefined){let j=0,same=true;for(const k in v){if(k===SKIP)continue;if(k!==pk[j++]){same=false;break;}}
      if(same&&j===pk.length){out=prev;keys=pk;arena.reuses++;}}
    if(!out){keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);out=Object.create(proto);r.pool[i]=out;r.keys[i]=keys;arena.allocations++;}}
  else{keys=Object.keys(v);if(keys.includes(SKIP))keys=keys.filter(k=>k!==SKIP);out=Object.create(proto);}
  seen.set(v,out);
  for(let i=0;i<keys.length;i++){const k=keys[i],x=v[k],value=x!==null&&typeof x==='object'?clone(x,seen,arena):typeof x==='function'?undefined:x;
    if(k==='__proto__')Object.defineProperty(out,k,{value,writable:true,enumerable:true,configurable:true});else out[k]=value;}
  return out;
}
root.NetSnapshot=Object.freeze({Arena,clone});
})(typeof globalThis==='object'?globalThis:this);
