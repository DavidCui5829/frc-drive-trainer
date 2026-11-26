// REEFSCAPE M3 scoring, node vm over the field data (no browser): which branches the REEF's starting algae block (manual
// 6.5.1: a coral touching algae does not score), branch locking (seat, lateral miss, one coral per branch), the point tally
// and the ranking-point rules.   node tests/reef_score.test.mjs
import fs from 'node:fs';import vm from 'node:vm';
const rd=f=>fs.readFileSync(new URL('../src/games/reefscape/'+f,import.meta.url),'utf8');
const D=JSON.parse(fs.readFileSync(new URL('../assets/field_reef.json',import.meta.url),'utf8'));
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m);};
const g=vm.createContext({Math,console,JSON,FM:'reefscape',window:{FIELDDATA_REEF:D},piecesOn:true,SPLIT:null,CUR:null,S:{alliance:'blue',reefRpSet:'regional'},
  GAME:{score:{blue:0,red:0}},match:{on:false,over:false,phase:'teleop',t:135},toast:()=>{},matchSnd:()=>{},finishMatchEffects:()=>{},fmtClock:t=>String(t),ownAl:()=>'blue',
  extX:(th,b)=>Math.abs(b.hx*Math.cos(th))+Math.abs(b.hy*Math.sin(th)),extY:(th,b)=>Math.abs(b.hx*Math.sin(th))+Math.abs(b.hy*Math.cos(th)),clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  RS:{ss:null},RP:{},player:{x:0,y:0,th:0,hx:0.43,hy:0.43},tick:1});
vm.runInContext(['field.js','pieces.js','robots.js','controls.js','superstructure.js','scoring.js','match.js'].map(rd).join('\n')+`
  var L=REEF.L,W=REEF.W;REEF.ready=true;reefVolInit();reefSpawnPieces();
  this.api={REEF,REEFP,REEF_GAME,match,S,reefBlocked,reefScoreFree,reefTally,reefPoints,reefRP,reefSegD2,CORAL_LEN,CORAL_R,ALGAE_R};`,g);
const A=g.api,V=A.REEF.vol,P=A.REEFP.pieces;
// ---- volumes ----
ok(V.br.length===72&&V.trough.length===12&&Object.keys(V.net).length===2&&Object.keys(V.proc).length===2&&V.cage.length===6,'volumes: 72 branches, 12 troughs, 2 nets, 2 processors, 6 cages');
const zc=l=>{const b=V.br.find(x=>x.lvl===l);return b.tip[2]-b.dir[2]*b.len/2;};
ok(Math.abs(zc(2)-0.709)<0.006&&Math.abs(zc(3)-1.112)<0.006&&Math.abs(zc(4)-1.729)<0.006,`trigger centres z ${zc(2).toFixed(3)} ${zc(3).toFixed(3)} ${zc(4).toFixed(3)} vs MoSim 0.709/1.112/1.729`);
// ---- blocked set at the start ----
for(const al of ['blue','red']){const bl=V.br.filter(b=>b.al===al&&A.reefBlocked(b)).map(b=>b.letter+b.lvl).sort();
  const want=[...'CDGHKL'].map(x=>x+'2').concat([...'ABCDEFGHIJKL'].map(x=>x+'3')).sort();
  ok(JSON.stringify(bl)===JSON.stringify(want),al+' blocked at the start: L2 CDGHKL + all L3, no L4 (got '+bl.join(' ')+')');}
// low algae to the L3 seated coral (face CD): pins the 0.242 m measurement (blocked below 0.2603)
{const b=V.br.find(x=>x.al==='blue'&&x.letter==='C'&&x.lvl===3),h=A.CORAL_LEN/2,s=b.seat,d=b.dir;let m=9;
  for(const p of P){if(p.t!=='algae'||p.st!=='reef'||p.z>1.1)continue;const ax=s[0]-d[0]*h,ay=s[1]-d[1]*h,az=s[2]-d[2]*h,ux=2*d[0]*h,uy=2*d[1]*h,uz=2*d[2]*h;
    let t=((p.x-ax)*ux+(p.y-ay)*uy+(p.z-az)*uz)/(ux*ux+uy*uy+uz*uz);t=Math.max(0,Math.min(1,t));m=Math.min(m,Math.hypot(ax+ux*t-p.x,ay+uy*t-p.y,az+uz*t-p.z));}
  ok(m>=0.240&&m<=0.245,'low algae to the C L3 coral '+m.toFixed(4)+' m in [0.240, 0.245]');}
// ---- locking on a branch (blue A L4: never blocked) ----
const k4=V.br.findIndex(x=>x.al==='blue'&&x.letter==='A'&&x.lvl===4),b4=V.br[k4];
const coral=(x,y,z,d)=>({t:'coral',st:'air',x,y,z,vx:0,vy:0,vz:-0.5,ax:d[0],ay:d[1],az:d[2],roll:0});
{const s=b4.seat,c1=coral(s[0],s[1],s[2]+0.02,b4.dir);P.push(c1);ok(A.reefScoreFree(c1,P.length-1)&&c1.st==='scored'&&c1.sc.br==='A'&&c1.sc.lvl===4&&c1.z===s[2],'coral at the seat locks on A L4');
  const c2=coral(s[0],s[1],s[2]+0.03,b4.dir);P.push(c2);ok(!A.reefScoreFree(c2,P.length-1)&&c2.st==='air','a second coral on the occupied branch does not lock');P.pop();
  const k2=V.br.findIndex(x=>x.al==='blue'&&x.letter==='B'&&x.lvl===4),b=V.br[k2],t=b.seat,c3=coral(t[0]+0.08,t[1],t[2],b.dir);P.push(c3);  // 0.08 m sideways (dir is vertical)
  ok(!A.reefScoreFree(c3,P.length-1),'0.08 m to the side does not lock');P.pop();
  const k3=V.br.findIndex(x=>x.al==='blue'&&x.letter==='C'&&x.lvl===2),b3=V.br[k3],c4=coral(b3.seat[0],b3.seat[1],b3.seat[2],b3.dir);P.push(c4);
  ok(!A.reefScoreFree(c4,P.length-1),'C L2 refused while its low algae touches the seat');P.pop();P.pop();}
// ---- tally: 1 auto L4 + 1 teleop L2 + processor + deep = 7 + 3 + 6 + 12 = 28 ----
{const kA2=V.br.findIndex(x=>x.al==='blue'&&x.letter==='A'&&x.lvl===2);const n0=P.length;
  P.push(Object.assign(coral(0,0,0,[0,0,1]),{st:'scored',sc:{k:'br',al:'blue',br:'A',lvl:4,bi:k4,auto:true}}),
    Object.assign(coral(0,0,0,[0,0,1]),{st:'scored',sc:{k:'br',al:'blue',br:'A',lvl:2,bi:kA2,auto:false}}),
    {t:'algae',st:'scoredHidden',x:0,y:0,z:0,vx:0,vy:0,vz:0,sc:{k:'proc',al:'blue',auto:false}});
  A.REEF_GAME.al[0]='blue';A.REEF_GAME.deep[0]=1;const T=A.reefTally();
  ok(A.reefPoints('blue',T)===28,'tally 7 + 3 + 6 + 12 = 28 (got '+A.reefPoints('blue',T)+')');ok(A.reefPoints('red',T)===0,'red 0');P.length=n0;A.REEF_GAME.deep[0]=0;}
// ---- ranking points ----
const mkT=(nb,procB,procR)=>{const z=()=>({L1:0,L2:0,L3:0,L4:0,net:0,proc:0}),T={blue:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:procB,netN:0},red:{a:z(),t:z(),n:{L1:0,L2:0,L3:0,L4:0},procN:procR,netN:0}};
  ['L1','L2','L3','L4'].forEach((k,i)=>{T.blue.n[k]=nb[i];T.blue.t[k]=nb[i];});T.blue.t.proc=procB;T.red.t.proc=procR;return T;};
ok(A.reefRP('blue',mkT([5,5,5,5],0,0)).coral,'coral RP: 5 on every level');
ok(!A.reefRP('blue',mkT([5,5,5,4],0,0)).coral,'no coral RP with one level short and no coopertition');
{const r=A.reefRP('blue',mkT([5,5,5,0],2,2));ok(r.coop&&r.coral,'coopertition (2 processor each): 3 levels are enough');}
ok(!A.reefRP('blue',mkT([5,5,5,0],2,1)).coop,'coopertition needs both alliances');
A.REEF_GAME.deep[0]=1;ok(!A.reefRP('blue',mkT([0,0,0,0],0,0)).barge,'barge RP: 12 < 14');A.REEF_GAME.deep[0]=0;
A.S.reefRpSet='champs';ok(!A.reefRP('blue',mkT([5,5,5,5],0,0)).coral&&A.reefRP('blue',mkT([7,7,7,7],0,0)).coral,'championship: 7 per level');A.S.reefRpSet='regional';
{const r=A.reefRP('blue',mkT([1,0,0,0],0,0));ok(r.win===3,'win 3');}
for(const f of fails)console.log('FAIL',f);
console.log(fails.length?'FAIL':'PASS','reef_score.test: volumes, blocking, locking, tally, RPs ERRORS []');process.exit(fails.length?1:0);
