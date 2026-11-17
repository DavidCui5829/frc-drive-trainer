/* Bounded graph serialization for a complete physics checkpoint. Unlike JSON alone this keeps shared fuel/owner
   references, maps, sets, typed arrays, quaternions and IEEE special values. No constructor names are evaluated. */
(function(root){'use strict';
const MAX_BYTES=12*1024*1024,MAX_NODES=100000;
// Immutable CAD/configuration stays on each page. Mutable matrices, fuel and actuator state stay in the graph.
// Keep old object -> ID bindings weakly so an in-memory checkpoint can rebind a rebuilt mesh to its current node.
const KNOWN_REFERENCES=new WeakMap();let REFERENCES=new Map();
function setReferences(entries){const next=new Map(),objects=new WeakMap();if(!Array.isArray(entries)||entries.length>MAX_NODES)throw Error('Invalid checkpoint references');
 for(const [id,value]of entries){if(typeof id!=='string'||!id.length||id.length>1024||!value||typeof value!=='object'||next.has(id)||objects.has(value))throw Error('Invalid checkpoint reference');next.set(id,value);objects.set(value,id);}
 for(const [id,value]of next)KNOWN_REFERENCES.set(value,id);REFERENCES=next;}
const referenceId=value=>{const id=value&&typeof value==='object'?KNOWN_REFERENCES.get(value):undefined;return id!==undefined&&REFERENCES.has(id)?id:undefined;};
function resolveReference(id){if(!REFERENCES.has(id))throw Error('Checkpoint requires a different robot asset: '+String(id).slice(0,100));return REFERENCES.get(id);}
const TYPES={Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array};
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
function pack(value,{checksum=false}={}){const nodes=[],seen=new Map();
 function encode(v){if(v===undefined||typeof v==='function')return ['u'];if(typeof v==='number'){if(Object.is(v,-0))return ['n','-0'];if(!Number.isFinite(v))return ['n',String(v)];return v;}
  if(v===null||typeof v==='string'||typeof v==='boolean')return v;if(typeof v!=='object')throw Error('Unsupported checkpoint value');
  const external=referenceId(v);if(external!==undefined){resolveReference(external);return ['e',external];}
  if(seen.has(v))return ['r',seen.get(v)];const id=nodes.length;if(id>=MAX_NODES)throw Error('Checkpoint has too many objects');seen.set(v,id);nodes.push(null);let node;
  if(Array.isArray(v))node=['a',v.length,Object.keys(v).map(k=>[k,encode(v[k])])];
  else if(v instanceof Map)node=['m',[...v].map(([k,x])=>[encode(k),encode(x)])];
  else if(v instanceof Set)node=['s',[...v].map(encode)];
  else if(v instanceof ArrayBuffer)node=['b',b64(new Uint8Array(v))];
  else if(ArrayBuffer.isView(v)&&Object.hasOwn(TYPES,v.constructor.name))node=['t',v.constructor.name,b64(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))];
  else if(v.isQuaternion)node=['q',checksum?[0,0,0,1]:[v.x,v.y,v.z,v.w].map(encode)]; // fuel orientation is presentation only
  else if(v.isVector3)node=['v',[v.x,v.y,v.z].map(encode)];
  else if(v.isMatrix4)node=['x',v.elements.map(encode)];
  else{const p=Object.getPrototypeOf(v);if(p!==null&&p!==Object.prototype)throw Error('Unsupported checkpoint object');node=['o',p===null?0:1,Object.keys(v).sort().map(k=>[k,encode(v[k])])];}
  nodes[id]=node;return ['r',id];}
 const head=encode(value),text=JSON.stringify({v:2,root:head,nodes});if(text.length>MAX_BYTES)throw Error('Checkpoint exceeds size limit');return text;
}
function unpack(text,three=root.THREE){if(typeof text!=='string'||text.length>MAX_BYTES)throw Error('Checkpoint exceeds size limit');const data=JSON.parse(text);
 if(data?.v!==2||!Array.isArray(data.nodes)||data.nodes.length>MAX_NODES)throw Error('Invalid checkpoint');const nodes=data.nodes,refs=new Array(nodes.length);let bytes=0;
 const numbers=(a,n)=>{if(!Array.isArray(a)||a.length!==n)throw Error('Invalid checkpoint vector');return a.map(decode);};
 function buffer(s){if(typeof s!=='string'||s.length>MAX_BYTES||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))throw Error('Invalid checkpoint bytes');const raw=atob(s);bytes+=raw.length;if(bytes>MAX_BYTES)throw Error('Checkpoint exceeds byte limit');return Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;}
 function decode(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number')return v;
  if(!Array.isArray(v))throw Error('Invalid checkpoint reference');if(v.length===1&&v[0]==='u')return undefined;
  if(v.length===2&&v[0]==='n'&&['-0','NaN','Infinity','-Infinity'].includes(v[1]))return v[1]==='-0'?-0:Number(v[1]);
  if(v.length===2&&v[0]==='e'&&typeof v[1]==='string')return resolveReference(v[1]);
  if(v.length===2&&v[0]==='r'&&Number.isInteger(v[1])&&v[1]>=0&&v[1]<refs.length)return refs[v[1]];throw Error('Invalid checkpoint reference');}
 for(let i=0;i<nodes.length;i++){const n=nodes[i];if(!Array.isArray(n))throw Error('Invalid checkpoint node');switch(n[0]){
  case 'a':if(!Number.isInteger(n[1])||n[1]<0||n[1]>1000000)throw Error('Invalid checkpoint array');refs[i]=new Array(n[1]);break;
  case 'o':refs[i]=n[1]===0?Object.create(null):{};break;case 'm':refs[i]=new Map();break;case 's':refs[i]=new Set();break;
  case 'b':refs[i]=buffer(n[1]);break;case 't':{if(!Object.hasOwn(TYPES,n[1]))throw Error('Invalid checkpoint type');const C=TYPES[n[1]],b=buffer(n[2]);if(b.byteLength%C.BYTES_PER_ELEMENT)throw Error('Invalid checkpoint array bytes');refs[i]=new C(b);break;}
  case 'q':if(!three?.Quaternion)throw Error('Quaternion support missing');refs[i]=new three.Quaternion();break;
  case 'v':if(!three?.Vector3)throw Error('Vector support missing');refs[i]=new three.Vector3();break;
  case 'x':if(!three?.Matrix4)throw Error('Matrix support missing');refs[i]=new three.Matrix4();break;
  default:throw Error('Invalid checkpoint node type');}}
 for(let i=0;i<nodes.length;i++){const n=nodes[i],out=refs[i];if(n[0]==='a'||n[0]==='o'){
   if(!Array.isArray(n[2]))throw Error('Invalid checkpoint properties');for(const entry of n[2]){if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string'||entry[0]==='length'&&n[0]==='a')throw Error('Invalid checkpoint property');Object.defineProperty(out,entry[0],{value:decode(entry[1]),writable:true,enumerable:true,configurable:true});}}
  else if(n[0]==='m'){if(!Array.isArray(n[1]))throw Error('Invalid checkpoint map');for(const a of n[1]){if(!Array.isArray(a)||a.length!==2)throw Error('Invalid checkpoint map entry');out.set(decode(a[0]),decode(a[1]));}}
  else if(n[0]==='s'){if(!Array.isArray(n[1]))throw Error('Invalid checkpoint set');for(const a of n[1])out.add(decode(a));}
  else if(n[0]==='q')out.set(...numbers(n[1],4));else if(n[0]==='v')out.set(...numbers(n[1],3));else if(n[0]==='x')out.fromArray(numbers(n[1],16));}
 return decode(data.root);
}
// Direct graph hash: the same content as pack(..,{checksum:true}) (shared references, map/set order, sorted object keys,
// exact number bits, typed-array bytes; quaternions are presentation only) without building JSON/base64 strings.
// About 10 ms -> ~1 ms for a six-robot full-field room, so the once-a-second desync check no longer hitches a frame.
const F64=new Float64Array(1),U32=new Uint32Array(F64.buffer);
function checksum(value,{references=true}={}){let h=2166136261,n=0;const seen=new Map();
 const mix=x=>{h=Math.imul(h^(x>>>0),16777619);h^=h>>>13;};
 const str=s=>{mix(s.length);for(let i=0;i<s.length;i++)mix(s.charCodeAt(i));};
 const num=v=>{if(v!==v){mix(3);mix(0x7ff80000);return;}F64[0]=v;mix(U32[0]);mix(U32[1]);};
 function bytes(v){const len=v.byteLength,off=v.byteOffset;mix(len);
  if(off%4===0&&len%4===0){const w=new Uint32Array(v.buffer,off,len/4);for(let i=0;i<w.length;i++)mix(w[i]);}
  else{const b=new Uint8Array(v.buffer,off,len);for(let i=0;i<len;i++)mix(b[i]);}}
 function walk(v){if(v===undefined||typeof v==='function'){mix(1);return;}if(v===null){mix(2);return;}
  switch(typeof v){case 'number':mix(4);num(v);return;case 'boolean':mix(v?5:6);return;case 'string':mix(7);str(v);return;case 'object':break;default:throw Error('Unsupported checkpoint value');}
  const external=references?referenceId(v):undefined;if(external!==undefined){resolveReference(external);mix(19);str(external);return;}
  const ref=seen.get(v);if(ref!==undefined){mix(8);mix(ref);return;}if(n>=MAX_NODES)throw Error('Checkpoint has too many objects');seen.set(v,n++);
  if(Array.isArray(v)){mix(9);mix(v.length);for(const k of Object.keys(v)){str(k);walk(v[k]);}}
  else if(v instanceof Map){mix(10);mix(v.size);for(const [k,x]of v){walk(k);walk(x);}}
  else if(v instanceof Set){mix(11);mix(v.size);for(const x of v)walk(x);}
  else if(v instanceof ArrayBuffer){mix(12);bytes(new Uint8Array(v));}
  else if(ArrayBuffer.isView(v)&&Object.hasOwn(TYPES,v.constructor.name)){mix(13);str(v.constructor.name);bytes(v);}
  else if(v.isQuaternion)mix(14);
  else if(v.isVector3){mix(15);num(v.x);num(v.y);num(v.z);}
  else if(v.isMatrix4){mix(16);for(const e of v.elements)num(e);}
  else{const p=Object.getPrototypeOf(v);if(p!==null&&p!==Object.prototype)throw Error('Unsupported checkpoint object');mix(p===null?17:18);const keys=Object.keys(v).sort();mix(keys.length);for(const k of keys){str(k);walk(v[k]);}}}
 walk(value);return (h>>>0).toString(16).padStart(8,'0');}
root.NetState=Object.freeze({pack,unpack,checksum,MAX_BYTES,version:2,setReferences,referenceId,resolveReference});
})(typeof globalThis==='object'?globalThis:this);
