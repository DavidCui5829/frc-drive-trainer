// OUTPOST HUMAN PLAYER (G425: fuel enters through the chute, the bottom opening, or thrown over the alliance wall; a thrown
// fuel in the hub scores like a robot's). Each end:
// - nobody near and the hub active: the human player throws the chute's 24 into the hub, about one every 1.7 s, most going in
// - the hub inactive (shift 1, blue off): blue throws none, red keeps throwing
// - an own robot waiting near the outpost (not lined up): the chute is dumped out onto the floor in front of it, a row at
//   a time across the full width of the 80.8 cm opening
// - the robot's outtake spits fuel out of the intake mouth across its width (low, forward, moving away; checked on clear carpet:
//   since fuel piles (2026-11-13) fuel spat into the field's fuel knocks it, which this check is not about)
// - lined up against the chute with the intake running: fed straight into the hopper, nothing spilled
// - the chute's fuel is drawn in the chute (CAD positions, about 0.8-1.0 m up)      node tests/outpost.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FMAP.top&&LD.done,null,{timeout:150000});   // both maps: flying fuel needs the second
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player;window.__noDraw=1;S.hpThrow=true;piecesOn=true;
  const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};
  const fresh=(x,y,th,want)=>{match.on=false;spawnBalls();rebuildBallMesh();GAME.hpPts={blue:0,red:0};GAME.score={blue:0,red:0};P.x=x;P.y=y;P.th=th;P.vx=P.vy=P.w=0;resetMech();
    window.__ap=()=>{RS.want=want;RS.shoot=false;return {lx:0,ly:0,rx:0};};};
  const out={};
  // chute fuel drawn where it sits
  fresh(8,4,0,false);const ch=RB_HP.blue.chute;out.chute={n:ch.length,z:[Math.min(...ch.map(o=>o.z)),Math.max(...ch.map(o=>o.z))].map(v=>+v.toFixed(2)),x:[Math.min(...ch.map(o=>o.x)),Math.max(...ch.map(o=>o.x))].map(v=>+v.toFixed(2))};
  // throwing, both ends, robot far away in the neutral zone
  run(48);out.throw={blue:{throws:RB_HP.blue.throws,made:RB_HP.blue.made,pts:GAME.hpPts.blue,left:RB_HP.blue.chute.length},red:{throws:RB_HP.red.throws,made:RB_HP.red.made,pts:GAME.hpPts.red,left:RB_HP.red.chute.length}};
  // how many of 1,500 go in, only the flights: 48 throws alone say too little (a run of luck made 46 of them on 2026-12-23)
  {let n=0,made=0;for(let k=0;k<1500;k++){const o={q:new THREE.Quaternion(),m:BALL_M,rvx:0,rvy:0};if(!rbHpThrow(k&1?'red':'blue',o))continue;n++;for(let i=0;i<4000&&o.st==='air'&&!o.inHub;i++)stepAir(o,.002);if(o.inHub)made++;}out.many={n,made};}
  // inactive hub: shift 1 with blue's hub off
  fresh(8,4,0,false);match.on=true;match.over=false;match.phase='teleop';match.t=128;RB_SHIFT.first='blue';RB_HUBDEACT.blue=-99;run(6);
  out.inactive={phase:rbHubPhase().label,blue:RB_HP.blue.throws,red:RB_HP.red.throws};match.on=false;
  // waiting near the outpost, facing away from it, intake off: dumped onto the floor in front of the outpost
  fresh(1.25,0.75,0,false);const n0=RB_HP.blue.chute.length;const take0=rbChuteTake,lanes=[];rbChuteTake=al=>{const o=take0(al);if(o&&RB_HP[al].dump)lanes.push(+rbHpLoc(al,o.x,o.y)[1].toFixed(3));return o;};run(5);rbChuteTake=take0;
  const spilled=balls.filter(o=>o.st==='floor'&&o.x>0&&o.x<2.2&&o.y<2.2).length;out.dump={from:n0,left:RB_HP.blue.chute.length,onFloorNear:spilled,throws:RB_HP.blue.throws,held:RS.held,lanes:[...new Set(lanes)].length,spread:lanes.length?+(Math.max(...lanes)-Math.min(...lanes)).toFixed(2):0};
  // robot outtake: fuel leaves through the intake mouth across its width, low, forward of the bumper
  fresh(8,4,0,false);balls=balls.filter(o=>o.st!=='floor'||Math.hypot(o.x-P.x,o.y-P.y)>2.5);rebuildBallMesh();preloadFuel(16);const ej=new Set(RS.hb),pts=[];window.__ap=()=>{RS.want=false;RS.shoot=false;RS.eject=true;return {lx:0,ly:0,rx:0};};
  for(let i=0;i<4000*1.2;i++){__sim.step();for(const o of ej)if(o.st!=='held'){ej.delete(o);const c=Math.cos(P.th),s=Math.sin(P.th),dx=o.x-P.x,dy=o.y-P.y;pts.push([dx*c+dy*s,-dx*s+dy*c,o.z,o.vx*c+o.vy*s]);}}
  window.__ap=null;const ys=pts.map(p=>p[1]);out.eject={n:pts.length,spread:pts.length?+(Math.max(...ys)-Math.min(...ys)).toFixed(2):0,front:pts.every(p=>p[0]>P.hx),low:pts.every(p=>p[2]<0.2),out:pts.every(p=>p[3]>0.5),halfW:RP.intake.halfW};
  // lined up against the chute, intake running: straight into the hopper
  fresh(0.9,0.67,Math.PI,true);run(1);P.x=0.9;P.y=0.67;P.th=Math.PI;P.vx=P.vy=P.w=0;run(8);
  out.catch={held:RS.held,left:RB_HP.blue.chute.length,atOutpost:RS.atOutpost,spilled:balls.filter(o=>o.st==='floor'&&o.x>0&&o.x<2.2&&o.y<2.2).length,throws:RB_HP.blue.throws};
  window.__ap=null;return out;});
for(const [k,v] of Object.entries(R))console.log(k.padEnd(9),JSON.stringify(v));
const T=R.throw,rate=(T.blue.made+T.red.made)/(T.blue.throws+T.red.throws),many=R.many.made/R.many.n;console.log('make rate',rate.toFixed(2)+' of 48, '+many.toFixed(3)+' of '+R.many.n);
const ok=R.chute.n===24&&R.chute.z[0]>0.75&&R.chute.z[1]<1.0&&R.chute.x[1]<0&&
  T.blue.throws===24&&T.red.throws===24&&T.blue.left===0&&rate>=0.55&&R.many.n===1500&&many>.76&&many<.87&&T.blue.pts===T.blue.made&&
  R.inactive.blue===0&&R.inactive.red>=2&&
  R.dump.left<=4&&R.dump.onFloorNear>=15&&R.dump.throws===0&&R.dump.spread>=0.5&&R.dump.lanes>=4&&R.eject.n>=8&&R.eject.spread>=0.3&&R.eject.front&&R.eject.low&&R.eject.out&&
  R.catch.held>=20&&R.catch.spilled<=2&&R.catch.throws===0&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
