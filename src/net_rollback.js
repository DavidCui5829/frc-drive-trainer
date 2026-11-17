/* Independent input-only rollback scheduler. Fixed gameplay frames wrap the existing physics substeps; no physics
   is approximated here. Presentation sees complete states only. A rewind can be continued over several draw frames.
   Based on published rollback architecture, not copied from FRS's unavailable WASM. */
(function(root){'use strict';
const KEYS=['lx','ly','rx','a','b','w','s','e','r','seed'];
// Controls are canonical numbers: a tiny negative stick rounds to -0, which JSON sends as 0. The owner journalled -0 and
// the host 0, and atan2(0,-0) !== atan2(0,0): the same controls simulated differently (found by tests/rbroom.mjs).
function control(v){const a=Array.isArray(v)?v:KEYS.map(k=>v?.[k]);return Object.freeze(KEYS.map((k,i)=>i<3?(Number.isFinite(a[i])?Math.round(Math.max(-1,Math.min(1,a[i]))*1000)/1000+0:0):+!!a[i]));}
const ZERO=control([]),same=(a,b)=>a.every((v,i)=>v===b[i]);
class Session{
  constructor(o){if(!o.players?.length||new Set(o.players).size!==o.players.length)throw Error('Rollback needs distinct players');
    this.o=o;this.players=[...o.players].sort((a,b)=>a-b);this.history=o.history??32;this.predict=o.predict??12;
    if(!Number.isInteger(this.history)||this.history<2||this.history>120||!Number.isInteger(this.predict)||this.predict<0||this.predict>=this.history)throw Error('Invalid rollback window');
    this.head=0;this.oldest=0;this.inputs=new Map();this.base=new Map();this.known=new Map();
    for(const id of this.players){this.inputs.set(id,new Map());this.base.set(id,ZERO);this.known.set(id,-1);}
    this.states=new Map();this.retired=new Set();this.pins=new Map();this.used=new Map();this.dirty=null;this.work=null;this.present=o.save();this.states.set(0,this.present);
    this.stats={rewinds:0,replayed:0,advanced:0,expired:0,yields:0,released:0,worstMs:0,totalMs:0,calls:0};
  }
  retire(state){if(this.o.release)this.retired.add(state);}
  setState(frame,state){if(this.states.has(frame)&&this.states.get(frame)!==state)this.retire(this.states.get(frame));this.states.set(frame,state);}
  publish(state){if(this.present!==state)this.retire(this.present);this.present=state;}
  pin(state){this.pins.set(state,(this.pins.get(state)||0)+1);}
  unpin(state){const n=this.pins.get(state)||0;if(n<=1)this.pins.delete(state);else this.pins.set(state,n-1);this.collect();}
  collect(){if(!this.o.release||!this.retired.size)return;
    // A partial rewind must keep the last published graph intact. Retire only after ALL retained frame/present
    // references are gone; presentation and authoritative checkpoint readers only use those retained graphs.
    const live=new Set(this.states.values());live.add(this.present);for(const state of this.pins.keys())live.add(state);
    for(const state of this.retired)if(!live.has(state)){this.retired.delete(state);this.o.release(state);this.stats.released++;}}
  get confirmed(){return Math.min(...this.known.values());}
  // Only the host's deadline policy may revise an already journalled input. Ordinary peer submissions remain
  // immutable. Reuse submit's invalidation so an authoritative neutral replaces prediction AND local input.
  correct(id,frame,value){const m=this.inputs.get(id);if(!m||!Number.isSafeInteger(frame)||frame<this.oldest||frame>this.head+this.history*2)return 'invalid';
    const v=control(value),old=m.get(frame);if(old&&same(old,v))return 'duplicate';if(old)m.delete(frame);return this.submit(id,frame,v);}
  submit(id,frame,value){const m=this.inputs.get(id);if(!m||!Number.isSafeInteger(frame)||frame<0||frame>this.head+this.history*2)return 'invalid';
    if(frame<this.oldest){this.stats.expired++;return 'expired';}const v=control(value),old=m.get(frame);
    if(old)return same(v,old)?'duplicate':'conflict'; // a confirmed driver's input is immutable
    m.set(frame,v);let k=this.known.get(id);while(m.has(k+1))k++;this.known.set(id,k);
    const used=this.used.get(frame)?.get(id);if(used&&!same(used,v)){
      if(this.work){
        // Future replay steps have not used their old prediction yet. Do not throw away a valid replay prefix
        // whenever another packet arrives; that can starve catch-up indefinitely on a changing joystick.
        if(frame<this.work.next){this.work.next=frame;this.work.start=Math.min(this.work.start,frame);}
      }else this.dirty=Math.min(this.dirty??frame,frame);
    }return 'accepted';
  }
  at(id,frame){const m=this.inputs.get(id);if(m.has(frame))return m.get(frame);let best=-1,value=this.base.get(id);
    for(const [f,v]of m)if(f<=frame&&f>best){best=f;value=v;}return value;
  }
  frameInputs(frame){return new Map(this.players.map(id=>[id,this.at(id,frame)]));}
  trim(){const keep=Math.max(0,this.head-this.history);if(keep<=this.oldest)return;this.oldest=keep;
    for(const f of this.states.keys())if(f<keep){this.retire(this.states.get(f));this.states.delete(f);}for(const f of this.used.keys())if(f<keep)this.used.delete(f);
    for(const [id,m]of this.inputs){let best=-1;for(const [f,v]of m)if(f<keep&&f>best){best=f;this.base.set(id,v);}for(const f of m.keys())if(f<keep)m.delete(f);}
  }
  advance(target,{budgetMs=8,maxSteps=12}={}){if(!Number.isSafeInteger(target)||target<this.head)target=this.head;
    const now=this.o.now||(()=>performance.now()),start=now();let steps=0,replayed=0;
    target=Math.min(target,this.confirmed+1+this.predict);
    if(this.dirty!=null){const from=this.dirty;this.dirty=null;if(!this.states.has(from))throw Error('Rollback state expired');
      this.work={start:from,next:from,goal:this.head};this.stats.rewinds++;}
    // Replay toward the last PUBLISHED frame, never a wall-clock target that keeps moving away. Forward catch-up
    // is published normally after the rewind. Otherwise busy rooms can stay hidden in replay indefinitely.
    const w=this.work;if(w)this.o.load(this.states.get(w.next));
    while(steps<maxSteps&&(steps===0||now()-start<budgetMs)){
      const frame=w?w.next:this.head,goal=w?w.goal:target;if(frame>=goal)break;
      if(frame>=this.head)this.o.beforeFrame?.(frame);
      const inputs=this.frameInputs(frame);this.used.set(frame,inputs);this.o.advance(frame,inputs,!!w);
      const state=this.o.save();this.setState(frame+1,state);steps++;
      if(w){w.next++;replayed++;}else{this.head++;this.publish(state);this.stats.advanced++;}
    }
    let ready=true;
    if(w){if(w.next<w.goal){this.o.load(this.present);this.stats.yields++;ready=false;}
      else{this.head=w.next;this.publish(this.states.get(this.head));this.work=null;}}
    if(ready)this.trim();this.collect();
    const elapsed=now()-start;this.stats.replayed+=replayed;this.stats.worstMs=Math.max(this.stats.worstMs,elapsed);this.stats.totalMs+=elapsed;this.stats.calls++;
    return {ready,head:this.head,steps,replayed,waiting:this.head>=this.confirmed+1+this.predict};
  }
  reset(frame,state,base,{discardInputs=false}={}){if(!Number.isSafeInteger(frame)||frame<0)throw Error('Invalid recovery frame');
    this.o.load(state);const next=this.o.save();for(const old of this.states.values())this.retire(old);this.head=this.oldest=frame;this.publish(next);this.states=new Map([[frame,this.present]]);this.used.clear();this.work=null;this.dirty=null;
    for(const [id,m]of this.inputs){for(const f of m.keys())if(discardInputs||f<frame)m.delete(f);this.base.set(id,control(base?.[id]||ZERO));let k=frame-1;while(m.has(k+1))k++;this.known.set(id,k);}
    this.collect();
  }
}
root.NetRollback=Object.freeze({Session,control,same,KEYS,ZERO});
})(typeof globalThis==='object'?globalThis:this);
