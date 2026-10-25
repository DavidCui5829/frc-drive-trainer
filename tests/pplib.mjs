// The PathPlannerLib port in the sim (PPLIB block) against the real PathPlannerLib 2026.1.2 Java library: path points,
// trajectory states and 50 Hz samples for every path in a folder, both alliances, and event-marker timing. Reference
// JSON comes from tests/pplib/Ref.java and events.py (see tests/pplib/README.md). Runs in Node, no browser:
//   node tests/pplib.mjs <ref.json> <settings.json> <paths dir>
import fs from 'node:fs';import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname);
const [ref=path.join(here,'pplib/ref.json'),settings=path.join(here,'pplib/settings.json'),dir=path.join(here,'pplib/paths')]=process.argv.slice(2);
const src=fs.readFileSync(path.join(here,'../src/sim_src.html'),'utf8');
const a=src.indexOf('/* ==== PPLIB BEGIN'),b=src.indexOf('/* ==== PPLIB END ==== */');if(a<0||b<0)throw new Error('PPLIB block not found');
const PPL=new Function(src.slice(a,b)+'\nreturn PPL;')();
const R=JSON.parse(fs.readFileSync(ref,'utf8')),cfg=PPL.config(JSON.parse(fs.readFileSync(settings,'utf8')));
let worst={pt:0,st:0,smp:0,T:0,rot:0},fails=[],n=0;
const ad=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)));
for(const [key,r] of Object.entries(R)){const [file,al]=key.split('|');
  let P=PPL.pathFromJson(JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')),file.replace(/\.path$/,''));
  const zero={vx:0,vy:0,w:0};PPL.idealTraj(P,cfg);if(al==='red')P=PPL.flipPath(P);
  const T=P.idealT||PPL.generate(P,zero,0,cfg);n++;
  let e=0;if(r.pts.length!==P.pts.length)fails.push(key+': '+P.pts.length+' points, Java '+r.pts.length);
  for(let i=0;i<Math.min(r.pts.length,P.pts.length);i++){const q=P.pts[i],j=r.pts[i];e=Math.max(e,Math.hypot(q.p[0]-j[0],q.p[1]-j[1]),Math.abs(q.w-j[2]),Math.abs(q.d-j[3]));}
  worst.pt=Math.max(worst.pt,e);
  let es=0;for(let i=0;i<Math.min(r.st.length,T.S.length);i++){const s=T.S[i],j=r.st[i];es=Math.max(es,Math.abs(s.t-j[0]),Math.hypot(s.x-j[1],s.y-j[2]),ad(s.rot,j[3]),Math.abs(s.lv-j[4]));}
  worst.st=Math.max(worst.st,es);worst.T=Math.max(worst.T,Math.abs(T.T-r.T));
  let ep=0,er=0;for(const j of r.s){const s=PPL.sample(T,j[0]);ep=Math.max(ep,Math.hypot(s.x-j[1],s.y-j[2]),Math.abs(s.fs.vx-j[4]),Math.abs(s.fs.vy-j[5]),Math.abs(s.fs.w-j[6]));er=Math.max(er,ad(s.rot,j[3]));}
  worst.smp=Math.max(worst.smp,ep);worst.rot=Math.max(worst.rot,er);
  if(e>1e-6||es>1e-5||ep>1e-4||er>1e-5||Math.abs(T.T-r.T)>1e-5)fails.push(`${key}: points ${e.toExponential(1)} states ${es.toExponential(1)} samples ${ep.toExponential(1)} rot ${er.toExponential(1)} T ${T.T.toFixed(4)} vs ${r.T.toFixed(4)}`);}
// event markers: when each trigger fires, against the Python PathPlannerLib (events.json; same code path as on the robot)
const evf=path.join(path.dirname(ref),'events.json');let evN=0;
if(fs.existsSync(evf))for(const [file,want] of Object.entries(JSON.parse(fs.readFileSync(evf,'utf8')))){const j=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));for(const e of j.eventMarkers)e.command=null;
  const P=PPL.pathFromJson(j,file),T=PPL.idealTraj(P,cfg),nm={oneshot:'OneShotTriggerEvent',trigger:'TriggerEvent',zone:'PointTowardsZoneEvent'};
  const got=T.events.map(e=>[nm[e.kind],+e.ts.toFixed(6)]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]),w=want.slice().sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);evN+=w.length;
  if(got.length!==w.length||got.some((g,i)=>g[0]!==w[i][0]||Math.abs(g[1]-w[i][1])>1e-5))fails.push(file+' events '+JSON.stringify(got)+' vs '+JSON.stringify(w));}
console.log(JSON.stringify({trajectories:n,events:evN,worst:Object.fromEntries(Object.entries(worst).map(([k,v])=>[k,+v.toExponential(2)]))}));
for(const f of fails.slice(0,20))console.log('  '+f);
console.log(fails.length?'FAIL':'PASS');process.exit(fails.length?1:0);
