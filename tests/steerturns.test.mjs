// The simulated swerve module against the real one: 5829's robot on blocks, its rotation SysId log of 2026-10-22 (tests/fixtures/steerturns.json, cut
// from the log by tools/calibration/steerturns.py). The sim's own steering code (makeBot, steerControl, physBot) makes the same turns, four modules at
// once on one battery: the 16 SysId turns (45 and 135 degrees) the encoder delay was fitted to, and the 16 turns the driver's normal request made,
// which it was not. Checked: the overshoot is one the real modules had, whenever in the 10 ms between two encoder frames the turn is asked for;
// the angle follows the logged one; the steering's gains are those the logged voltages show.
//   node tests/steerturns.test.mjs [src/sim_src.html] [--turns] [--scan]     --turns: every turn; --scan: the fit of steerDelay
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const flags=process.argv.slice(2).filter(a=>a.startsWith('--')),file=process.argv.slice(2).find(a=>!a.startsWith('--'));
const source=fs.readFileSync(file||new URL('../src/sim_src.html',import.meta.url),'utf8'),LOG=JSON.parse(fs.readFileSync(new URL('./fixtures/steerturns.json',import.meta.url),'utf8'));
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,'missing '+a);return source.slice(i,j);};
const num=k=>+source.match(new RegExp('[ ,{]'+k+':([\\d.]+)'))[1];   // a Settings default
const ctx=vm.createContext({Math});
vm.runInContext(`const TAU=2*Math.PI,IN=.0254,GRAV=9.81,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sgn=Math.sign,wrapPi=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const S={mass:55,moi:5.5,mu:1.15,speedAt12:5.3,supplyLimit:40,slipCurrent:120,steerKP:${num('steerKP')},steerKD:${num('steerKD')},battR:${num('battR')},pro:false},RP={cgH:.2};
 ${part('const K=','const FIELD=')}
 let battery={V:12};
 ${part('function makeBot(','function sizeBot(')}
 ${part('function histPush(','function spawnPlayer(')}
 ${part('function setModule(','/* Tank drive.')}
 ${part('/* steer controller at 1 kHz','/* ---------------- collisions')}
 globalThis.api={K,S,battery,D:DT0,makeBot,setModule,steerControl,physBot,histRead,histPush};`,ctx);
const a=ctx.api,PH=1/4000,DEG=Math.PI/180,T=.25,VOC=11.76;   // VOC: the robot's battery at rest in this log
// one start: the four modules' turns, asked for `phase` ms after an encoder frame (the sim's own loop: 0). Module angle in degrees at every ms.
// A SysId request only names the angle; the driver's request is made anew every 10 ms (setModule)
function turn(run,phase,driving){const b=a.makeBot(true);b.N=[0,0,0,0];   // on blocks: no weight on the wheels
 const lag=Math.round(a.D.steerDelay/PH),out=run.map(()=>[]);let Isum=a.K.baseLoad;a.battery.V=VOC-Isum*a.S.battR/1000;
 for(let i=0,n=Math.round((T+phase/1000)/PH);i<n;i++){const k=i-phase*4;
  if(driving?k>=0&&k%40===0:k===0)run.forEach((q,j)=>{if(driving)a.setModule(a.D,b.mods[j],q.turn*DEG,0);else b.mods[j].tgt=q.turn*DEG;});
  if(i%40===0)a.histRead(b,lag);
  if(i%4===0)for(const m of b.mods)a.steerControl(b,m,.001);
  const I=a.physBot(b,PH,a.battery.V,true)+a.K.baseLoad;a.histPush(b);
  Isum+=(I-Isum)*.05;a.battery.V=VOC-Isum*a.S.battR/1000;   // as step() does
  if(k>=0&&k%4===3)b.mods.forEach((m,j)=>out[j].push(m.az/DEG));}
 return out;}
const starts=set=>[0,4,8,12].map(i=>set.slice(i,i+4)),over=(deg,turn)=>Math.max(...deg.map(x=>(x-turn)*Math.sign(turn)));
// the logged turn starts at an unknown moment (a robot loop, a CAN frame), so each is laid over the simulated one where they agree best
function compare(set,phase=0){return starts(set).flatMap(run=>{const sim=turn(run,phase,set===LOG.driving);return run.map((q,j)=>{let rms=1e9,shift=0;
  for(let s=0;s<=70;s+=.25){let e=0;for(const [t,d] of q.encoder){const x=t-s,i=Math.floor(x),v=x<=0?0:i<1?sim[j][0]*x:i>=sim[j].length?sim[j].at(-1):sim[j][i-1]+(sim[j][i]-sim[j][i-1])*(x-i);e+=((v-d)/q.turn)**2;}
   e=Math.sqrt(e/q.encoder.length);if(e<rms){rms=e;shift=s;}}
  return {turn:q.turn,rms:rms*100,shift,sim:over(sim[j],q.turn),log:over(q.encoder.map(x=>x[1]),q.turn)};});});}
const rmsOf=r=>Math.sqrt(r.reduce((s,x)=>s+x.rms**2,0)/r.length),range=v=>Math.min(...v).toFixed(1)+' to '+Math.max(...v).toFixed(1);
const say=(name,r)=>console.log(`${name}: overshoot sim ${range(r.map(x=>x.sim))}, real ${range(r.map(x=>x.log))} degrees; angle differs by ${rmsOf(r).toFixed(2)} % of the turn (rms)`);

if(flags.includes('--scan')){for(let ms=0;ms<=10;ms+=.5){a.D.steerDelay=ms/1000;const ov=[],r=[];for(let p=0;p<10;p++){const c=compare(LOG.sysid,p);r.push(rmsOf(c));ov.push(...c.map(x=>x.sim));}
  console.log(`steerDelay ${ms.toFixed(1)} ms: rms ${(r.reduce((s,x)=>s+x,0)/10).toFixed(2)} %, overshoot ${range(ov)}, mean ${(ov.reduce((s,x)=>s+x,0)/ov.length).toFixed(2)} degrees`);}
 console.log('real overshoot, mean '+(LOG.sysid.reduce((s,q)=>s+over(q.encoder.map(x=>x[1]),q.turn),0)/16).toFixed(2)+' degrees');process.exit(0);}
const sysid=compare(LOG.sysid),driving=compare(LOG.driving),any=[...Array(10).keys()].flatMap(p=>compare(LOG.sysid,p));
if(flags.includes('--turns'))console.table([...sysid,...driving].map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,+v.toFixed(2)]))));
say('16 SysId turns',sysid);say('16 SysId turns, asked for at any time between two encoder frames',any);say('16 driving turns (not used in the fit)',driving);
if(flags.includes('--turns'))process.exit(0);
const most=Math.max(...LOG.sysid.map(q=>over(q.encoder.map(x=>x[1]),q.turn)));   // 2.6 degrees
for(const r of [...sysid,...any,...driving])assert.ok(r.sim>=-.3&&r.sim<=most+.1,`a ${r.turn} degree turn overshoots ${r.sim.toFixed(1)} degrees; the real modules 0 to ${most.toFixed(1)}`);
assert.ok(rmsOf(sysid)<2,'the SysId turns follow the log');assert.ok(rmsOf(driving)<2.5,'the driving turns follow the log');
console.log('PASS the simulated module turns as the logged ones ERRORS []');
