import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const ctx=vm.createContext({performance});vm.runInContext(fs.readFileSync(new URL('../src/net_rollback.js',import.meta.url),'utf8'),ctx);const {Session}=ctx.NetRollback;
function world(){let state={x:0,v:0,other:0},clock=0;const session=new Session({players:[2,1],history:32,predict:12,now:()=>clock,
 save:()=>structuredClone(state),load:s=>{state=structuredClone(s);},advance:(f,inputs)=>{clock+=1;state.v+=(inputs.get(1)[0]-state.v)*.2;state.x+=state.v;state.other+=inputs.get(2)[0]*state.x;}});return {session,get state(){return state;}};}
const a=world(),b=world();for(let f=0;f<20;f++){a.session.submit(1,f,{lx:f<5?0:1});a.session.submit(2,f,{lx:f<8?0:-1});b.session.submit(1,f,{lx:f<5?0:1});if(f<8)b.session.submit(2,f,{});}
a.session.advance(20,{budgetMs:100,maxSteps:30});b.session.advance(20,{budgetMs:100,maxSteps:30});assert.notDeepEqual(b.state,a.state,'late remote change really changes the world');
for(let f=8;f<20;f++)b.session.submit(2,f,{lx:-1});const displayed=structuredClone(b.state);
let r=b.session.advance(20,{budgetMs:2,maxSteps:2});assert.equal(r.ready,false);assert.deepEqual(b.state,displayed,'never display a half-replayed world');
// Another correction arriving while catch-up is paused restarts from a valid earlier save.
while(!r.ready)r=b.session.advance(20,{budgetMs:2,maxSteps:2});assert.deepEqual(b.state,a.state);assert.ok(b.session.stats.replayed>=12);assert.ok(b.session.stats.yields>0);
assert.equal(b.session.submit(2,10,{lx:1}),'conflict');assert.equal(b.session.submit(2,10,{lx:-1}),'duplicate');assert.equal(b.session.submit(99,10,{}),'invalid');
for(let f=20;f<100;f++){for(const w of [a,b]){w.session.submit(1,f,{});w.session.submit(2,f,{});w.session.advance(f+1);}}
assert.ok(b.session.states.size<=33);assert.ok(b.session.inputs.get(1).size<=32);assert.equal(b.session.submit(2,1,{}),'expired');assert.deepEqual(a.state,b.state);
const stalled=world();assert.equal(stalled.session.advance(100,{budgetMs:100,maxSteps:100}).head,12,'prediction cannot run beyond the bounded unknown-input window');
console.log('PASS rollback scheduler: late inputs, exact replay, bounded work, atomic presentation, immutable confirmed inputs, history and prediction bounds ERRORS []');

// A host deadline may replace the driver's locally submitted control. Peers must replay that authoritative
// decision even though they already know their own original input. An ordinary conflicting input stays rejected.
const canonical=world(),timedOut=world();for(let f=0;f<20;f++)for(const id of [1,2]){
 canonical.session.submit(id,f,{lx:id===2&&f===8?0:.5});timedOut.session.submit(id,f,{lx:.5});}
for(const w of [canonical,timedOut])w.session.advance(20,{budgetMs:100,maxSteps:30});
assert.equal(timedOut.session.submit(2,8,{}),'conflict');assert.equal(timedOut.session.correct(2,8,{}),'accepted');
while(!timedOut.session.advance(20,{budgetMs:2,maxSteps:2}).ready){}
assert.deepEqual(timedOut.state,canonical.state,'host neutral override replays identically to receiving neutral on time');
assert.equal(timedOut.session.correct(99,8,{}),'invalid');assert.equal(timedOut.session.correct(2,-1,{}),'invalid');
console.log('PASS authoritative input correction preserves ordinary input immutability and exact replay ERRORS []');
// -0 never enters the journal (JSON would deliver it to the host as 0)
{const v=ctx.NetRollback.control([-0.0001,-0,0.0004]);if(!(Object.is(v[0],0)&&Object.is(v[1],0)&&Object.is(v[2],0)))throw Error('control keeps -0: '+v.map(x=>Object.is(x,-0)?'-0':x));console.log('PASS canonical controls (no -0) ERRORS []');}
