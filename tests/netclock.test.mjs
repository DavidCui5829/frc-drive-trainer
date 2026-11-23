// The joiner's host-clock estimate (src/net_clock.js): offset from the fastest round trip, median round trip, stalls ignored.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(new URL('../src/net_clock.js',import.meta.url),'utf8'),ctx);const {Clock,KEEP}=ctx.NetClock;
// The host's clock runs 12345.6 ms ahead of this page's. Each ping takes `up` ms to the host and `down` ms back.
const OFF=12345.6;const ping=(c,t,up,down)=>c.add(t,t+up+OFF,t+up+down);
{const c=new Clock();assert.equal(c.offset,null);assert.equal(c.rtt(),null);
  ping(c,0,40,40);assert.ok(Math.abs(c.offset-OFF)<1e-9,'symmetric trip: exact offset');assert.equal(c.rtt(),80);
  // a page busy loading answers 1.4 s late: neither the offset nor the typical round trip moves
  ping(c,1000,1440,40);assert.ok(Math.abs(c.offset-OFF)<1e-9,'a stalled answer does not move the offset');assert.equal(c.rtt(),80,'one stall is not the median');
  ping(c,2000,45,38);ping(c,3000,41,44);assert.ok(Math.abs(c.offset-OFF)<1e-9);assert.equal(c.rttMin,80);assert.equal(c.rtt(),83);
  assert.ok(Math.abs(c.toLocal(OFF+5000)-5000)<1e-9,'host time to this page');}
// Preparing a match stalls four answers in a row: the typical round trip stays the link's, and a real slowdown is followed.
{const c=new Clock();for(let i=0;i<4;i++)ping(c,i*500,40,40);for(let i=4;i<8;i++)ping(c,i*500,1400+i*100,40);assert.equal(c.rtt(),80,'a burst of stalls is left out');
  for(let i=8;i<16;i++)ping(c,i*500,150,150);assert.equal(c.rtt(),300,'every newest answer slower: the link got slower');}
// The old estimate on the same answers (start 120 ms, 70 % kept per answer) for comparison: the stall leaves it far off.
{let rtt=120;for(const r of [80,1480,83,85])rtt=rtt*.7+r*.3;assert.ok(rtt>250,'old average is still about 3x the real round trip after the stall ('+rtt.toFixed(0)+' ms)');}
// Jitter only adds delay: the fastest trip's offset is within half the asymmetry of that trip.
{const c=new Clock();let seed=7;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<KEEP;i++)ping(c,i*500,30+r()*25,30+r()*25);assert.ok(Math.abs(c.offset-OFF)<12.5,'jittered offset within half the jitter');
  assert.ok(c.count===KEEP);ping(c,KEEP*500,30,30);assert.equal(c.count,KEEP,'window keeps the newest answers');}
// Answers older than the window's age limit leave (a clock that drifts is followed), and invalid answers are refused.
{const c=new Clock();ping(c,0,10,10);ping(c,60000,40,40);assert.equal(c.count,1);assert.equal(c.rtt(),80);
  assert.equal(c.add(5,NaN,1),false,'negative round trip');assert.equal(c.add(0,1,6000),false,'over 5 s');assert.equal(c.add(NaN,1,2),false);}
// An older host sends no time: the round trip still counts, the offset stays unknown until a stamped answer.
{const c=new Clock();c.add(0,undefined,90);assert.equal(c.rtt(),90);assert.equal(c.offset,null);assert.equal(c.toLocal(100),null);
  ping(c,1000,50,50);assert.ok(Math.abs(c.offset-OFF)<1e-9,'stamped answer gives the offset even when not the fastest');}
console.log('PASS net clock: fastest-trip offset, median round trip, stalls ignored, window, older hosts');
