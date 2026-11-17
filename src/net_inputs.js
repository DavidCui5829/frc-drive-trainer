/* Numbered, acknowledged control history. The transport may drop/reorder entire packets; each new packet carries
   recent unacknowledged transitions with their ORIGINAL times, rather than repeating only today's stick position.
   Independent of WebRTC/WebSocket and the physics engine. No FRS source or dependencies are included. */
(function(root){'use strict';
const LIMIT=12,AGE=1000,FLAGS=['a','b','w','s','e','r'];
const seq=q=>Number.isSafeInteger(q)&&q>0&&q<=0x7fffffff;
const axis=v=>Number.isFinite(v)?Math.round(Math.max(-1,Math.min(1,v))*1000)/1000:0;
function clean(p){if(!p||!seq(p.q)||!Number.isFinite(p.ct)||Math.abs(p.ct)>1e12)return null;
  const v={q:p.q,ct:p.ct,lx:axis(p.lx),ly:axis(p.ly),rx:axis(p.rx)};
  for(const k of FLAGS)v[k]=p[k]?1:0;return v;}
const row=p=>[p.q,p.ct,p.lx,p.ly,p.rx,FLAGS.reduce((m,k,i)=>m|(p[k]?1<<i:0),0)];
function unrow(r){if(!Array.isArray(r)||r.length!==6||!Number.isInteger(r[5])||r[5]<0||r[5]>63)return null;
  const p={q:r[0],ct:r[1],lx:r[2],ly:r[3],rx:r[4]};for(let i=0;i<FLAGS.length;i++)p[FLAGS[i]]=(r[5]>>i)&1;return clean(p);}
class Journal{
  constructor(){this.pending=[];this.acked=0;}
  ack(q){if(!seq(q)||q<=this.acked||q>(this.last||0))return;this.acked=q;this.pending=this.pending.filter(p=>p.q>q);}
  packet(p){const v=clean(p);if(!v||v.q<=(this.last||0))throw Error('Input sequence must increase');this.last=v.q;
    this.pending=this.pending.filter(x=>v.ct-x.ct<=AGE);const h=this.pending.slice(-(LIMIT-1)).map(row);
    this.pending.push(v);if(this.pending.length>LIMIT)this.pending.shift();return {...p,...v,h};}
}
function decode(p){const latest=clean(p);if(!latest)return [];
  const list=[],seen=new Set();
  for(const r of Array.isArray(p.h)?p.h.slice(-(LIMIT-1)):[]){const v=unrow(r);if(!v||v.q>=latest.q||v.ct>latest.ct||latest.ct-v.ct>AGE||seen.has(v.q))continue;seen.add(v.q);list.push(v);}
  list.sort((a,b)=>a.q-b.q);list.push(latest);
  // A clock can have an arbitrary offset, but its own transition times cannot go backwards. Keep the latest
  // command even when malformed history would otherwise place a later timestamp in front of it.
  const valid=[latest];let time=latest.ct;for(let i=list.length-2;i>=0;i--)if(list[i].ct<=time){valid.push(list[i]);time=list[i].ct;}return valid.reverse();
}
root.NetInputs=Object.freeze({Journal,decode,LIMIT,AGE});
})(typeof globalThis==='object'?globalThis:this);
