/* Bounded graph serialization for a complete physics checkpoint. Unlike JSON alone this keeps shared fuel/owner
   references, maps, sets, typed arrays, quaternions and IEEE special values. No constructor names are evaluated. */
(function(root){'use strict';
const MAX_BYTES=12*1024*1024,MAX_NODES=100000;
const TYPES={Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array};
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
function pack(value,{checksum=false}={}){const nodes=[],seen=new Map();
 function encode(v){if(v===undefined||typeof v==='function')return ['u'];if(typeof v==='number'){if(Object.is(v,-0))return ['n','-0'];if(!Number.isFinite(v))return ['n',String(v)];return v;}
  if(v===null||typeof v==='string'||typeof v==='boolean')return v;if(typeof v!=='object')throw Error('Unsupported checkpoint value');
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
 const head=encode(value),text=JSON.stringify({v:1,root:head,nodes});if(text.length>MAX_BYTES)throw Error('Checkpoint exceeds size limit');return text;
}
function unpack(text,three=root.THREE){if(typeof text!=='string'||text.length>MAX_BYTES)throw Error('Checkpoint exceeds size limit');const data=JSON.parse(text);
 if(data?.v!==1||!Array.isArray(data.nodes)||data.nodes.length>MAX_NODES)throw Error('Invalid checkpoint');const nodes=data.nodes,refs=new Array(nodes.length);let bytes=0;
 const numbers=(a,n)=>{if(!Array.isArray(a)||a.length!==n)throw Error('Invalid checkpoint vector');return a.map(decode);};
 function buffer(s){if(typeof s!=='string'||s.length>MAX_BYTES||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))throw Error('Invalid checkpoint bytes');const raw=atob(s);bytes+=raw.length;if(bytes>MAX_BYTES)throw Error('Checkpoint exceeds byte limit');return Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;}
 function decode(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number')return v;
  if(!Array.isArray(v))throw Error('Invalid checkpoint reference');if(v.length===1&&v[0]==='u')return undefined;
  if(v.length===2&&v[0]==='n'&&['-0','NaN','Infinity','-Infinity'].includes(v[1]))return v[1]==='-0'?-0:Number(v[1]);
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
function checksum(value){const s=pack(value,{checksum:true});let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0');}
root.NetState=Object.freeze({pack,unpack,checksum,MAX_BYTES});
})(typeof globalThis==='object'?globalThis:this);
