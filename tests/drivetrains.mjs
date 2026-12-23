// Drivetrain physics check: runs the sim's own robot code (makeBot, applyRequest/setModule/tankRequest, steerControl,
// physBot) headless for several Robot Builder drivetrains and measures top speed, acceleration, turning and pushing.
// node tests/drivetrains.mjs [src/sim_src.html | dist/index.html] [--json]
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const file=process.argv.slice(2).find(a=>!a.startsWith('--'))||new URL('../src/sim_src.html',import.meta.url);
let src=fs.readFileSync(file,'utf8');
const sec=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,'missing '+a);return src.slice(i,j);};
const has=src.includes('function dtBuild(');
const code=`const TAU=2*Math.PI,IN=.0254,GRAV=9.81,clamp=(x,a,b)=>x<a?a:x>b?b:x,sgn=x=>x>0?1:x<0?-1:0,wrapPi=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI;};
 const S={mass:57,moi:7,mu:1.15,slipCurrent:120,supplyLimit:40,speedAt12:5.30,steerKP:100,steerKD:0.5,pro:false,deadband:10,fieldCentric:true,alliance:'blue',rotCap:'drive',maxRot:.75};
 let RP={cgH:.2,modX:.2985,modY:.2985},FM='practice',camMode='',look={},battery={V:12.4};const GM=null;
 ${sec('const K=','const FIELD=')}
 ${sec('function maxAngRate(','\n')}
 ${sec('function makeBot(','let player=')}
 ${sec('function histPush(','function spawnPlayer(')}
 ${sec('function applyRequest(','// makeBot orders')}
 ${sec(src.includes('function wheelLoads(')?'function wheelLoads(':'/* one physics tick','/* ---------------- collisions')}
 globalThis.api={S,K,setRP:p=>{RP=p;},makeBot,sizeBot,applyRequest,steerControl,physBot,histPush,histRead,dtOf:typeof dtOf==='function'?dtOf:null,dtBuild:typeof dtBuild==='function'?dtBuild:null,battery};`;
const ctx=vm.createContext({console,Math,Float64Array});vm.runInContext(code,ctx);const A=ctx.api;
const PH=1/4000;
function run(drive,plan,{mass=57,T=4}={}){A.setRP(Object.assign({cgH:.2,modX:.2985,modY:.2985,hx:.44,hy:.44},drive?{drive}:{}));A.S.mass=mass;A.S.moi=mass*(0.88**2*2)/12;
  const b=A.makeBot(true);A.sizeBot(b);b.th=0;const out=[];let tick=0;const D=A.dtOf?A.dtOf(b):null;
  for(let t=0;t<T;t+=PH){tick++;b.req=plan(t,b);if(tick%40===0)A.applyRequest(b);if(tick%40===0)A.histRead(b,Math.round((D||A.K).steerDelay/PH));if(tick%4===0)for(const m of b.mods)A.steerControl(b,m,0.001);
    A.physBot(b,PH,12.4,true);A.histPush(b);if(tick%40===0)out.push({t,az:b.mods.map(m=>m.az),v:Math.hypot(b.vx,b.vy),vx:b.vx,vy:b.vy,w:b.w,x:b.x,y:b.y,th:b.th});}
  return {out,D,b};}
const full=(type)=>t=>type==='tank'?{type:'tank',fwd:1,turn:0}:{type:'field',vx:9,vy:0,w:0};
function metrics(drive,label,type){const r=run(drive,full(type));const v=r.out.map(o=>o.v),top=Math.max(...v);
  const tAt=x=>{const o=r.out.find(o=>o.v>=x);return o?o.t:null;};
  const spin=run(drive,t=>type==='tank'?{type:'tank',fwd:0,turn:1}:{type:'field',vx:0,vy:0,w:20},{T:3});const wTop=Math.max(...spin.out.map(o=>Math.abs(o.w)));
  // steering: time from a new direction (80 degrees round) until every module points within 2 degrees of it
  let steer=null;if(type!=='tank'){const a=80*Math.PI/180;const sr=run(drive,t=>t<0.4?{type:'field',vx:0.3,vy:0,w:0}:{type:'field',vx:0.3*Math.cos(a),vy:0.3*Math.sin(a),w:0},{T:1});
    const o=sr.out.find(o=>o.t>0.4&&o.az.every(z=>Math.abs(Math.atan2(Math.sin(z+sr.b.th-a),Math.cos(z+sr.b.th-a)))<2*Math.PI/180));steer=o?Math.round((o.t-0.4)*1000):null;}
  const D=r.D||{vmax:5.30,vfree:5.30,ke:A.K.ke,driveRatio:A.K.driveRatio,wheelR:A.K.wheelR};
  // the motor model's own free speed at the voltage it gets (12 V, or the 12.4 V battery for duty cycle)
  const vMot=(type==='tank'?12.4:12)/D.ke/D.driveRatio*D.wheelR;
  return {label,free:+(D.vfree||5.3).toFixed(2),freeV:+vMot.toFixed(2),cmdMax:+(D.vmax||5.3).toFixed(2),top:+top.toFixed(2),t3:tAt(3)&&+tAt(3).toFixed(2),t90:tAt(0.9*top)&&+tAt(0.9*top).toFixed(2),
    a0:+((r.out[3].v-r.out[0].v)/(r.out[3].t-r.out[0].t)).toFixed(1),spin:+(wTop/TAU).toFixed(2),steer80ms:steer,drift:+Math.abs(r.out.at(-1).y).toFixed(3)};}
const TAU=2*Math.PI;
const cases=[[null,'5829 default (MK5n R2, Kraken X60) — built-in','swerve']];
if(has)cases.push(
 [{type:'swerve',mod:'mk5n',ratio:'R2',dm:'krakenX60',sm:'krakenX44'},'MK5n R2 Kraken X60 (builder)','swerve'],
 [{type:'swerve',mod:'mk5n',ratio:'R3',dm:'krakenX60',sm:'krakenX44'},'MK5n R3 Kraken X60','swerve'],
 [{type:'swerve',mod:'mk4i',ratio:'L2',dm:'falcon500',sm:'falcon500'},'MK4i L2 Falcon 500','swerve'],
 [{type:'swerve',mod:'mk4i',ratio:'L3',dm:'krakenX60FOC',sm:'krakenX60'},'MK4i L3 Kraken X60 FOC','swerve'],
 [{type:'swerve',mod:'mk4n',ratio:'L2+',dm:'neo',sm:'neo'},'MK4n L2+ NEO','swerve'],
 [{type:'swerve',mod:'maxswerve',ratio:'Mid (13T)',dm:'vortex',sm:'neo550'},'MAXSwerve Mid Vortex','swerve'],
 [{type:'swerve',mod:'maxswerve',ratio:'Low (12T)',dm:'neo',sm:'neo550'},'MAXSwerve Low NEO','swerve'],
 [{type:'swerve',mod:'x2',ratio:'X3 11t',dm:'krakenX60',sm:'krakenX44'},'WCP X2 X3-11t Kraken','swerve'],
 [{type:'swerve',mod:'x2s',ratio:'X2 18t',dm:'krakenX60',sm:'krakenX44'},'WCP X2S X2-18t Kraken','swerve'],
 [{type:'tank',mod:'kitbot',ratio:'8.45 (included)',dm:'cim',n:2},'AM14U6 kitbot 8.45 2 CIM/side','tank'],
 [{type:'tank',mod:'kitbot',ratio:'8.45 (included)',dm:'neo',n:2},'AM14U6 kitbot 8.45 2 NEO/side','tank'],
 [{type:'tank',mod:'wcd',ratio:'7.0',dm:'krakenX60',n:2,wheel:4},'WCD 7:1 4in 2 Kraken/side','tank']);
const res=cases.map(([d,l,t])=>metrics(d,l,t));
if(process.argv.includes('--json'))console.log(JSON.stringify(res));else console.table(res);
if(has){const [def,b]=res;
  // the builder's MK5n R2 Kraken X60 is the built-in 5829 drivetrain: the same numbers
  assert.equal(b.top,def.top,'builder MK5n R2 = built-in');assert.equal(b.t3,def.t3);assert.equal(b.spin,def.spin);
  for(const r of res){assert.ok(r.top<=r.freeV*1.001&&r.top>0.8*r.cmdMax,`${r.label}: top ${r.top} vs free ${r.freeV}`);assert.ok(r.drift<0.05,`${r.label}: drifts ${r.drift} m sideways`);}
  const kit=res.find(r=>r.label.startsWith('AM14U6 kitbot 8.45 2 CIM'));
  // AndyMark: 8.45:1 with 6 in wheels, CIM at 75% of free speed (4100 rpm) ~12.7 ft/s; the free speed is 16.5 ft/s
  assert.ok(Math.abs(kit.free*3.2808-16.4)<0.3,`kitbot free ${kit.free*3.2808} ft/s`);assert.ok(kit.top*3.2808>12.7,`kitbot top ${kit.top*3.2808} ft/s`);
  console.log('PASS drivetrains: builder MK5n R2 matches the built-in robot; every drivetrain tops out under its free speed and drives straight; kitbot speed matches AndyMark');}
