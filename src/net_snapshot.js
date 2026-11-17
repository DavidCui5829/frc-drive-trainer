/* Reusable storage for complete rollback graphs. An arena belongs to ONE saved state; only a retired
   state may be recycled. Live simulation roots, retained checkpoints and published frames never share it. */
(function(root){'use strict';
class Arena{
  constructor(){this.pools=new Map();this.next=new Map();this.seen=new Map();this.allocations=0;this.reuses=0;}
  begin(){this.next.clear();this.seen.clear();return this.seen;}
  end(){this.seen.clear();for(const kind of this.pools.keys())if(!this.next.has(kind))this.pools.delete(kind);}
  take(kind){let pool=this.pools.get(kind);if(!pool)this.pools.set(kind,pool=[]);const i=this.next.get(kind)||0;this.next.set(kind,i+1);
    if(i<pool.length){this.reuses++;return pool[i];}return undefined;}
  store(kind,value){this.pools.get(kind)[this.next.get(kind)-1]=value;this.allocations++;return value;}

}
function clone(v,seen=new Map(),arena=null){
  if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;
  const external=root.NetState?.referenceId?.(v);if(external!==undefined)return root.NetState.resolveReference(external);
  if(seen.has(v))return seen.get(v);
  let out;
  if(Array.isArray(v)){out=arena?.take('array');if(!out){out=[];arena?.store('array',out);}seen.set(v,out);out.length=v.length;
    // Physics lists are dense. Preserve their existing simClone semantics for sparse indices too.
    for(let i=0;i<v.length;i++)out[i]=clone(v[i],seen,arena);return out;}
  if(v instanceof Map){out=arena?.take('map');if(!out){out=new Map();arena?.store('map',out);}seen.set(v,out);out.clear();for(const [k,x]of v)out.set(clone(k,seen,arena),clone(x,seen,arena));return out;}
  if(v instanceof Set){out=arena?.take('set');if(!out){out=new Set();arena?.store('set',out);}seen.set(v,out);out.clear();for(const x of v)out.add(clone(x,seen,arena));return out;}
  if(v instanceof ArrayBuffer){const kind='buffer:'+v.byteLength;out=arena?.take(kind);if(!out){out=new ArrayBuffer(v.byteLength);arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out).set(new Uint8Array(v));return out;}
  if(ArrayBuffer.isView(v)){
    if(v instanceof DataView){const kind='view:'+v.byteLength;out=arena?.take(kind);if(!out){out=new DataView(new ArrayBuffer(v.byteLength));arena?.store(kind,out);}seen.set(v,out);new Uint8Array(out.buffer,out.byteOffset,out.byteLength).set(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return out;}
    const C=v.constructor,kind='typed:'+C.name+':'+v.length;out=arena?.take(kind);if(!out){out=new C(v.length);arena?.store(kind,out);}seen.set(v,out);out.set(v);return out;}
  if(v.isQuaternion||v.isVector3||v.isMatrix4){const kind=v.isQuaternion?'quaternion':v.isVector3?'vector3':'matrix4';out=arena?.take(kind);if(!out){out=v.clone();arena?.store(kind,out);}seen.set(v,out);out.copy(v);return out;}
  const proto=Object.getPrototypeOf(v);if(proto!==null&&proto!==Object.prototype)return v;
  const kind=proto===null?'nullObject':'object',keys=Object.keys(v).filter(k=>k!=='_roofP');out=arena?.take(kind);
  // Reuse a pooled object only when it already has exactly these keys in this order. Deleting / re-adding keys gives
  // objects another property order (and V8 dictionary mode); a restore copies that order into the LIVE physics objects,
  // which then run slower. Measured: replay ticks ~15 % slower with blind reuse (six robots, full field).
  if(out){const ok=Object.keys(out);if(ok.length!==keys.length||ok.some((k,i)=>k!==keys[i]))out=undefined;}
  if(!out){out=Object.create(proto);arena?.store(kind,out);}seen.set(v,out);
  for(const k of keys){const value=clone(v[k],seen,arena);
    if(k==='__proto__')Object.defineProperty(out,k,{value,writable:true,enumerable:true,configurable:true});else out[k]=value;}
  return out;
}
root.NetSnapshot=Object.freeze({Arena,clone});
})(typeof globalThis==='object'?globalThis:this);
