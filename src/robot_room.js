/* Private room robot sharing over a reliable stream on the existing peer link. No draft uploads or extra service. */
(function(G){
'use strict';
// Leave room for PeerJS's envelope under its 16,300-byte internal chunk threshold.
const MAX=7000000,TRIS=350000,CHUNK=16000,KEY=/^n[0-9a-f]{32}$/,HASH=/^[0-9a-f]{64}$/;
const text=(v,n)=>String(v??'').replace(/[<>&"'`\\]/g,'').slice(0,n);
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const hash=async b=>Array.from(new Uint8Array(await G.crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=v=>v instanceof ArrayBuffer?new Uint8Array(v):ArrayBuffer.isView(v)?new Uint8Array(v.buffer,v.byteOffset,v.byteLength):null;
function clean(v,depth=0){
  if(typeof v==='number'){if(!Number.isFinite(v)||Math.abs(v)>100000)throw new Error('Invalid robot profile number');return v;}
  if(typeof v==='boolean')return v;if(typeof v==='string')return text(v,80);
  if(!v||typeof v!=='object'||depth>6)throw new Error('Invalid robot profile');
  if(Array.isArray(v)){if(v.length>64)throw new Error('Robot profile array is too large');return v.map(x=>clean(x,depth+1));}
  const out={};for(const [k,x] of Object.entries(v)){if(!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(k)||/^(model|key|constructor|prototype|sub|upkey|uploadkey|token|secret|password|authorization)$/i.test(k))continue;if(x!=null)out[k]=clean(x,depth+1);}return out;
}
function profile(v){const p=clean(v);if(!['none','dumper','turret'].includes(p.kind))throw new Error('Invalid robot kind');
  for(const [k,lo,hi] of [['mass',20,80],['moi',.05,100],['hx',.2,.7],['hy',.2,.7],['modX',.1,.6],['modY',.1,.6]])if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw new Error('Invalid robot '+k);
  if(p.cap!=null&&(!Number.isFinite(p.cap)||p.cap<0||p.cap>200))throw new Error('Invalid robot capacity');
  if(JSON.stringify(p).length>16384)throw new Error('Robot profile is too large');return p;}
function info(v={}){return {num:text(v.num,8),name:text(v.name,40),loc:text(v.loc,60),tags:(Array.isArray(v.tags)?v.tags:[]).slice(0,6).map(x=>text(x,24))};}
function inspectGlb(value){const b=bytes(value);if(!b||b.length<20||b.length>MAX)throw new Error('Robot model must be a GLB of at most 7 MB');const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length||d.getUint32(16,true)!==0x4e4f534a)throw new Error('Invalid robot GLB');
  const n=d.getUint32(12,true);if(n>b.length-20)throw new Error('Invalid GLB JSON chunk');let g;try{g=JSON.parse(new TextDecoder().decode(b.subarray(20,20+n)));}catch(e){throw new Error('Invalid GLB JSON');}
  const list=v=>Array.isArray(v)?v:[];if([...list(g.buffers),...list(g.images)].some(x=>x&&'uri'in x))throw new Error('Room robot GLBs cannot load external files');
  if(list(g.extensionsUsed).includes('EXT_mesh_gpu_instancing'))throw new Error('GPU-instanced robot imports are not supported');
  const nodes=list(g.nodes);if(nodes.length>50000)throw new Error('Robot model has too many nodes');const color=new Uint8Array(nodes.length),parents=new Uint8Array(nodes.length);
  for(let root=0;root<nodes.length;root++){if(color[root])continue;const stack=[[root,0]];while(stack.length){const [i,end]=stack.pop();if(end){color[i]=2;continue;}if(color[i]===1)throw new Error('Robot model node cycle');if(color[i]===2)continue;if(stack.length>256)throw new Error('Robot model hierarchy is too deep');color[i]=1;stack.push([i,1]);for(const child of list(nodes[i]?.children)){if(!Number.isInteger(child)||child<0||child>=nodes.length||++parents[child]>1)throw new Error('Invalid robot node hierarchy');stack.push([child,0]);}}}
  const ac=list(g.accessors),count=i=>Number.isInteger(i)&&Number.isInteger(ac[i]?.count)&&ac[i].count>0?ac[i].count:0;
  const mt=list(g.meshes).map(m=>list(m?.primitives).reduce((s,p)=>{const n=p?.indices!=null?count(p.indices):count(p?.attributes?.POSITION),mode=p?.mode??4;return s+(mode===4?Math.floor(n/3):mode===5||mode===6?Math.max(0,n-2):0);},0)),tris=Math.max(mt.reduce((a,b)=>a+b,0),list(g.nodes).reduce((s,n)=>s+(Number.isInteger(n?.mesh)?mt[n.mesh]||0:0),0));
  if(tris>TRIS)throw new Error('Robot model exceeds 350k triangles');return {tris};
}
const identity=m=>({size:m.size,tris:m.tris,modelHash:m.modelHash,profile:m.profile,info:m.info});
async function manifest(m){if(!m||!KEY.test(m.key)||!HASH.test(m.digest)||!HASH.test(m.modelHash)||!Number.isInteger(m.size)||m.size<20||m.size>MAX||!Number.isInteger(m.tris)||m.tris<0||m.tris>TRIS)throw new Error('Invalid room robot description');
  const out={key:m.key,digest:m.digest,size:m.size,tris:m.tris,modelHash:m.modelHash,profile:profile(m.profile),info:info(m.info)};
  const digest=await hash(new TextEncoder().encode(canonical(identity(out))));if(digest!==out.digest||out.key!=='n'+digest.slice(0,32))throw new Error('Robot identity does not match its profile');return out;}
async function makeAsset(p,i,value){const b=bytes(value);const {tris}=inspectGlb(b),base=p?._base,raw=base?{...p,cap:base.cap??p.cap,height:base.height??p.height,hop:p.hop?{...p.hop,top:base.top??p.hop.top}:p.hop}:p,m={size:b.length,tris,modelHash:await hash(b),profile:profile(raw),info:info(i)},digest=await hash(new TextEncoder().encode(canonical(m)));return {manifest:{...m,digest,key:'n'+digest.slice(0,32)},bytes:b};}
function deferred(){let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});promise.catch(()=>{});return {promise,resolve,reject};}
class Channel{
  constructor(options){this.o=options;this.timeout=options.timeout??90000;this.incoming=new Map();this.ignored=new Set();this.outgoing=new Map();this.waiters=new Map();this.have=new Set();this.cache=new Map();this.closed=false;this.queue=Promise.resolve();this.rx=Promise.resolve();}
  emit(m){if(this.closed||this.o.isOpen&&!this.o.isOpen())throw new Error('Robot sharing connection closed');this.o.send({t:'robot',...m});}
  get(k){return this.cache.get(k)||this.o.lookup?.(k);}
  refresh(map,k){const p=map.get(k);if(!p)return;clearTimeout(p.timer);p.timer=setTimeout(()=>{map.delete(k);p.reject(new Error('Timed out sharing the robot model'));},this.timeout);}
  pending(map,k,start=true){let p=map.get(k);if(!p){p=deferred();map.set(k,p);if(start)this.refresh(map,k);}return p;}
  finish(map,k,error){const p=map.get(k);if(!p)return;clearTimeout(p.timer);map.delete(k);error?p.reject(error):p.resolve(k);}
  async wait(k){if(!KEY.test(k))throw new Error('Unknown room robot');const cached=await this.get(k);if(this.closed)throw new Error('Robot sharing connection closed');if(cached)return k;const p=this.pending(this.waiters,k);this.emit({op:'need',key:k});return p.promise;}
  sendAsset(asset){if(this.closed)return Promise.reject(new Error('Robot sharing connection closed'));const k=asset.manifest.key;if(this.have.has(k))return Promise.resolve(k);if(this.outgoing.has(k))return this.outgoing.get(k).promise;const p=this.pending(this.outgoing,k,false);
    this.queue=this.queue.catch(()=>{}).then(async()=>{try{if(this.have.has(k)){this.finish(this.outgoing,k);return;}this.refresh(this.outgoing,k);this.emit({op:'begin',manifest:asset.manifest});let chunks=0;
      for(let off=0;off<asset.bytes.length&&!this.have.has(k);off+=CHUNK){while((this.o.bufferedAmount?.()||0)>262144){if(!this.outgoing.has(k))throw new Error('Robot sharing timed out');await new Promise(ok=>setTimeout(ok,8));}if(!this.outgoing.has(k))throw new Error('Robot sharing cancelled');
        this.emit({op:'chunk',key:k,offset:off,bytes:asset.bytes.slice(off,off+CHUNK).buffer});this.refresh(this.outgoing,k);this.o.onProgress?.(asset.manifest,Math.min(off+CHUNK,asset.bytes.length),'send');if(++chunks%16===0)await new Promise(ok=>setTimeout(ok,0));}
      if(!this.have.has(k))this.emit({op:'end',key:k});await p.promise;
    }catch(e){this.finish(this.outgoing,k,e);}});return p.promise;}
  receive(m){if(m?.t!=='robot')return Promise.resolve(false);this.rx=this.rx.catch(()=>{}).then(()=>this.handle(m));return this.rx;}
  async handle(m){if(this.closed)return true;const k=m.key;
    try{
      if(m.op==='ready'){if(KEY.test(k)&&this.outgoing.has(k)){this.have.add(k);this.finish(this.outgoing,k);}return true;}
      if(m.op==='error'){const e=new Error(text(m.why||'Could not share robot',120));this.finish(this.outgoing,k,e);this.finish(this.waiters,k,e);const a=this.incoming.get(k);if(a)clearTimeout(a.timer);this.incoming.delete(k);return true;}
      if(m.op==='need'){if(!KEY.test(k))throw new Error('Invalid robot identity');const asset=await this.get(k);if(!asset)throw new Error('The requested robot is unavailable');this.sendAsset(asset).catch(e=>{try{this.emit({op:'error',key:k,why:e.message});}catch(x){}});return true;}
      if(m.op==='begin'){const d=await manifest(m.manifest),key=d.key;if(this.closed)return true;if(this.incoming.has(key)||this.incoming.size>=2)throw new Error('Too many robot transfers');
        const cached=await this.get(key);if(this.closed)return true;if(cached){this.ignored.add(key);this.finish(this.waiters,key);this.emit({op:'ready',key});return true;}
        const a={manifest:d,bytes:new Uint8Array(d.size),offset:0};a.touch=()=>{clearTimeout(a.timer);a.timer=setTimeout(()=>{this.incoming.delete(key);this.finish(this.waiters,key,new Error('Robot transfer timed out'));try{this.emit({op:'error',key,why:'Robot transfer timed out'});}catch(e){}},this.timeout);};a.touch();this.refresh(this.waiters,key);this.incoming.set(key,a);return true;}
      if(!KEY.test(k))throw new Error('Invalid robot identity');if(this.ignored.has(k)){if(m.op==='end')this.ignored.delete(k);return true;}const a=this.incoming.get(k);if(!a)throw new Error('Robot transfer has not started');
      if(m.op==='chunk'){const b=bytes(m.bytes);if(!b||!b.length||b.length>CHUNK||m.offset!==a.offset||a.offset+b.length>a.bytes.length)throw new Error('Invalid robot model chunk');a.bytes.set(b,a.offset);a.offset+=b.length;a.touch();this.refresh(this.waiters,k);this.o.onProgress?.(a.manifest,a.offset,'receive');return true;}
      if(m.op==='end'){if(a.offset!==a.bytes.length)throw new Error('Robot transfer is incomplete');const {tris}=inspectGlb(a.bytes);if(tris!==a.manifest.tris||await hash(a.bytes)!==a.manifest.modelHash)throw new Error('Robot model does not match its description');if(this.closed)return true;
        await this.o.install(a.manifest,a.bytes);if(this.closed)return true;const asset={manifest:a.manifest,bytes:a.bytes};this.cache.set(k,asset);await this.o.put?.(asset);clearTimeout(a.timer);this.incoming.delete(k);this.finish(this.waiters,k);this.emit({op:'ready',key:k});return true;}
      throw new Error('Unknown robot transfer message');
    }catch(e){const key=k||m.manifest?.key,a=this.incoming.get(key);if(a)clearTimeout(a.timer);this.incoming.delete(key);this.finish(this.waiters,key,e);try{this.emit({op:'error',key,why:e.message});}catch(x){}this.o.onError?.(e);return true;}
  }
  close(){if(this.closed)return;this.closed=true;const e=new Error('Robot sharing connection closed');for(const [k]of this.outgoing)this.finish(this.outgoing,k,e);for(const [k]of this.waiters)this.finish(this.waiters,k,e);for(const a of this.incoming.values())clearTimeout(a.timer);this.incoming.clear();this.ignored.clear();this.cache.clear();}
}
G.RobotRoom={MAX,TRIS,CHUNK,isKey:k=>KEY.test(k),profile,info,inspectGlb,makeAsset,Channel};
})(globalThis);
