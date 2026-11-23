/* A joiner's view of the host's clock and of the round trip, from ping answers (NTP's method): the host stamps its own time on
   each answer, so offset = hostTime - (sent + received) / 2. A page that is busy (loading robots, building shot tables, a long
   frame) reads or answers a ping late. That round trip is long and its offset is off by up to half of it, so the offset comes
   from the fastest round trip in the window and the typical round trip is the median: one stalled answer changes neither.
   (Before this, every answer went into an average that started at 120 ms and kept 70 % of the old value per answer: a 1.5 s
   stall during a match's preparation put a joiner's room clock half a second away from the host's.) */
(function(root){'use strict';
const KEEP=16,MAX_AGE_MS=40000,MAX_RTT_MS=5000;
class Clock{
  constructor(){this.samples=[];}
  // sent / received: this page's clock when the ping left and when its answer arrived; hostTime: the host's clock in the answer
  // (missing from an older host: the sample still counts for the round trip).
  add(sent,hostTime,received){const rtt=received-sent;if(!Number.isFinite(sent)||!Number.isFinite(received)||!(rtt>=0)||rtt>=MAX_RTT_MS)return false;
    const s=this.samples;s.push({rtt,offset:Number.isFinite(hostTime)?hostTime-(sent+received)/2:null,at:received});
    while(s.length>KEEP||s.length>1&&received-s[0].at>MAX_AGE_MS)s.shift();return true;}
  get count(){return this.samples.length;}
  // host clock minus this page's clock (ms), or null before the first stamped answer
  get offset(){let best=null;for(const s of this.samples)if(s.offset!=null&&(!best||s.rtt<best.rtt))best=s;return best?best.offset:null;}
  get rttMin(){let m=null;for(const s of this.samples)if(m==null||s.rtt<m)m=s.rtt;return m;}
  // Typical round trip: the median of the newest answers, leaving out stalls (more than twice the fastest trip plus 50 ms).
  // Preparing a match can hold several answers in a row for seconds; when every newest answer is that slow, the link itself
  // got slower and the plain median follows it.
  rtt(recent=7){const r=this.samples.slice(-recent).map(s=>s.rtt);if(!r.length)return null;const limit=this.rttMin*2+50,kept=r.filter(x=>x<=limit),use=(kept.length?kept:r).sort((a,b)=>a-b);
    return use[(use.length-1)>>1];}
  toLocal(hostTime){const o=this.offset;return o==null?null:hostTime-o;}
  reset(){this.samples.length=0;}
}
root.NetClock=Object.freeze({Clock,KEEP,MAX_AGE_MS});
})(typeof globalThis==='object'?globalThis:this);
