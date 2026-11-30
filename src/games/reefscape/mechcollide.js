/* =========================================================================
   REEFSCAPE mechanism collision (docs/REEFSCAPE_DECISIONS.md, "Mechanism collision", MC1-MC10). The chassis meets the
   field through the 2D collision map (collideBotSDF: bumper height only, so an overhang like the BARGE truss is either a
   wall or nothing); this file gives the moving superstructure its own contact with the field parts it can reach:
   - field volumes (reefMCField, built once on first use from assets/field_reef.json, plus a few heights measured on the
     CAD collision raster, MC2): vertical prisms (a convex polygon as half-planes, with a z range) for the REEF base and its
     top, the BARGE truss, net and centre posts, the coral stations, the processor frame, the alliance walls and the
     guardrails; capsules for the REEF branch pipes;
   - mechanism volumes per robot (REEF_MC_LINKS): boxes in each moving link's own frame, measured from the robot's CAD
     export (bounding boxes of the joint nodes, MC3), posed each step from the joints with the kinematics of the hold
     (reefKinFK: 2910's shoulder, telescoping stages and wrist; 9128's stage 1, carriage, arm and four-bar intake);
   - responses (MC5-MC7): driving (reefMechDrive, 250 Hz from collideBot) pushes the robot out along the contact normal
     and stops the velocity into it, as the chassis; joint motion (reefMechStep, 250 Hz, wraps reefJoints) takes back a
     joint step that would push a link deeper into a field volume, so the joint stops at contact and goes on once its
     motion clears. 9128's intake fold is the exception: deploying into a field part pushes the robot back. Exclusions
     (MC8, MC12): held pieces; the end effector against the one branch it is scoring on (its coral seat within 0.10 m
     sideways, MC13) in the REEF scoring and L1 poses, against its own processor's frame in the processor pose and its own coral stations in the station pose.
     The held coral (its tube as a capsule) meets every other branch; the held algae (a sphere) meets the BARGE and the net's
   top rails when driving (AS7), never stopping a joint. A drive push is at most 1 cm a check; what an ending exclusion or hang uncovers is kept like a placement.
   State: RS.ss.mc and RS.ss.mcStop only (plain numbers), so a rollback snapshot covers it and replays stay exact. Per
   step: Math.sqrt, sin and cos only (no hypot, atan2 or exp). Everything here only declares at load (it runs on REBUILT
   pages too).
   ========================================================================= */
// link boxes [x0,x1, z0,z1, y0,y1] in the link's frame (x along the link at joint angle 0, z up in the swing plane, y left),
// metres, from the CAD export's joint nodes (bounding boxes in slices along each link, MC3). f: the frame the box rides;
// ee: the end effector (MC8: not checked against the branch pipes in the REEF scoring and REEF algae poses); push: a link
// whose joint is not stopped (9128's four-bar intake: it shoves the robot instead, MC7)
const REEF_MC_LINKS={
  '2910r':[{f:'arm',b:[-0.14,0,-0.225,0.091,-0.098,0.098]},{f:'arm',b:[0,0.20,-0.222,0.151,-0.114,0.114]},          // shoulder gearbox
    {f:'arm',b:[0.20,0.40,-0.175,0.118,-0.049,0.049]},{f:'arm',b:[0.40,0.552,-0.206,-0.035,-0.05,0.05]},            // fixed arm section
    {f:'st1',b:[-0.121,0.585,-0.195,-0.077,-0.04,0.04]},{f:'st2',b:[-0.108,0.669,-0.167,-0.087,-0.033,0.033]},      // telescoping stages
    {f:'wrist',ee:1,b:[-0.29,0.12,0.12,0.18,-0.159,0.159]},{f:'wrist',ee:1,b:[-0.14,0.10,0.18,0.28,-0.159,0.159]},  // wrist and end effector (its
    {f:'wrist',ee:1,b:[-0.12,0.06,0,0.12,-0.164,0.159]},{f:'wrist',ee:1,b:[-0.06,0.06,-0.06,0,-0.164,0.159]}],      // 2 cm occupancy, MC3)
  '9128r':[{f:'st1',b:[-0.165,0.165,0.55,1.064,0.192,0.324]},{f:'car',b:[-0.108,0.108,0.112,0.629,0.146,0.285]},   // stage 1 (its upper part), carriage
    {f:'arm',b:[-0.139,0.10,-0.109,0.109,0.047,0.268]},{f:'arm',b:[0.10,0.20,-0.037,0.032,0.011,0.197]},           // arm hub, arm
    {f:'arm',b:[0.20,0.40,-0.033,0.033,-0.065,0.078]},{f:'arm',ee:1,b:[0.40,0.545,-0.064,0.064,-0.124,0.124]},      // arm, gripper
    {f:'fold',push:1,b:[-0.051,0,-0.051,0.049,-0.347,0.348]},{f:'fold',push:1,b:[0,0.10,-0.162,0.049,-0.348,0.348]},       // four-bar intake in 0.1 m
    {f:'fold',push:1,b:[0.10,0.20,-0.293,0.059,-0.36,0.36]},{f:'fold',push:1,b:[0.20,0.30,-0.308,0.032,-0.359,0.359]},      // slices (folded up it stays
    {f:'fold',push:1,b:[0.30,0.343,-0.187,-0.078,-0.322,0.324]}]};                                                         // inside the bumper), rollers
const REEF_MC_EEPIPE={l1Trough:1,l1Vert:1,l2F:1,l2B:1,l3F:1,l3B:1,l4F:1,l4B:1,l4BPlace:1,l2FDrop:1,l2BDrop:1,l3FDrop:1,l3BDrop:1,l4FDrop:1,l4BDrop:1,lowAlgaeF:1,lowAlgaeB:1,highAlgaeF:1,highAlgaeB:1};
const REEF_MC_STEP=0.08,REEF_MC_SLOP=0.002,REEF_MC_PUSH=0.01,REEF_MC_EEWIN=0.10,REEF_MC_CORAL_R=0.05715,REEF_MC_CORAL_H=0.1508,REEF_MC_EPS=1e-4,REEF_MC_SKIN=0.02,REEF_MC_JUMP=0.05,REEF_MC_PIPE_R=0.021,REEF_MC_RAIL=0.0508;
// the points a box is checked with: a grid on its six faces, at most REEF_MC_STEP apart (corners and edges included)
function reefMCPoints(B){const n=(a,b)=>Math.max(2,Math.ceil((b-a)/REEF_MC_STEP)+1),nx=n(B[0],B[1]),nz=n(B[2],B[3]),ny=n(B[4],B[5]),p=[];
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)for(let l=0;l<ny;l++){if(i>0&&i<nx-1&&k>0&&k<nz-1&&l>0&&l<ny-1)continue;
    p.push(B[0]+(B[1]-B[0])*i/(nx-1),B[2]+(B[3]-B[2])*k/(nz-1),B[4]+(B[5]-B[4])*l/(ny-1));}
  return new Float64Array(p);}
// a robot's links with their points, centres and bounding radii (built once per profile key)
const REEF_MC_LK={};
function reefMCLinks(key){if(REEF_MC_LK[key]!==undefined)return REEF_MC_LK[key];const L=REEF_MC_LINKS[key];if(!L)return REEF_MC_LK[key]=null;
  return REEF_MC_LK[key]=L.map(l=>{const B=l.b,hx=(B[1]-B[0])/2,hz=(B[3]-B[2])/2,hy=(B[5]-B[4])/2;
    return {f:l.f,ee:!!l.ee,push:!!l.push,b:B,p:reefMCPoints(B),cx:(B[0]+B[1])/2,cz:(B[2]+B[3])/2,cy:(B[4]+B[5])/2,r:Math.sqrt(hx*hx+hz*hz+hy*hy)};});}

/* ---------------- field volumes (field coordinates, built once) ---------------- */
function reefMCField(){if(REEF.mc)return REEF.mc;const D=REEF.D,L0=REEF.L,W0=REEF.W,fx=REEF.fx,fy=REEF.fy,P=[],C=[],G=[];
  const prism=(k,pl,z0,z1)=>{P.push({k,h:new Float64Array(pl.flat()),z0,z1,proc:k.startsWith('processor'),sta:k.startsWith('station'),reef:k.startsWith('reef base'),al:/\bred\b/.test(k)?'red':/\bblue\b/.test(k)?'blue':''});};
  const box=(k,x0,x1,y0,y1,z0,z1)=>{prism(k,[[1,0,x1],[-1,0,-x0],[0,1,y1],[0,-1,-y0]],z0,z1);const V=P[P.length-1];V.bb=[x0,x1,y0,y1];V.bar=k.startsWith('barge');return V;};
  // REEF (MC2): the hexagonal base up to the trough lip (each face's trough edge, 0.832 m from the centre, top 0.457 m), its
  // top inside the troughs (0.58 m, 0.52 m) and centre (0.32 m, 0.70 m) from the CAD raster's highest surfaces, and the
  // 12 branch pipes (1.66 in pipe: trunk, the L2 / L3 branches, the bend out and the vertical L4 part)
  for(const al of ['blue','red']){const R=D.reef[al],c=[fx(R.centre),fy(R.centre)],ns=R.faces.map(f=>[-f.normal[0],-f.normal[1],(f.trough.centre[0]-R.centre[0])*f.normal[0]+(f.trough.centre[1]-R.centre[1])*f.normal[1]]);
    const hex=(k,a,z1)=>prism(k,ns.map(n=>[n[0],n[1],n[0]*c[0]+n[1]*c[1]+(a==null?n[2]:a)]),0,z1);
    hex('reef base '+al,null,R.faces[0].trough.top);hex('reef top '+al,0.58,0.52);hex('reef centre '+al,0.32,0.70);
    const g={cx:c[0],cy:c[1],R:1.0,i0:C.length};
    g.br=[];for(const Lt in R.branches){const B=R.branches[Lt],px=fx(B.pipe),py=fy(B.pipe),seg=(a,b)=>C.push({a,b,r:REEF_MC_PIPE_R,k:'branch '+Lt+' '+al}),i0=C.length;
      for(const l of [2,3]){const t=B['L'+l],tp=[fx(t.tip),fy(t.tip),t.tip[2]],d=[-t.dir[0],-t.dir[1],t.dir[2]],dh=Math.sqrt(d[0]*d[0]+d[1]*d[1]),
          s=Math.sqrt((tp[0]-px)*(tp[0]-px)+(tp[1]-py)*(tp[1]-py))/(dh||1);seg([tp[0]-d[0]*s,tp[1]-d[1]*s,tp[2]-d[2]*s],tp);}
      // L4: vertical from its tip down 0.30 m, then a 35 deg bend in to the trunk [estimate: the JSON has the tips only]
      const t4=B.L4,q=[fx(t4.tip),fy(t4.tip),t4.tip[2]],zb=q[2]-0.30,hd=Math.sqrt((q[0]-px)*(q[0]-px)+(q[1]-py)*(q[1]-py)),zt=zb-hd*0.7002;
      seg([q[0],q[1],zb],q);seg([px,py,zt],[q[0],q[1],zb]);seg([px,py,R.faces[0].trough.top],[px,py,zt]);
      const bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let k=i0;k<C.length;k++)for(const e of [C[k].a,C[k].b])for(let d=0;d<3;d++){bb[d]=Math.min(bb[d],e[d]-REEF_MC_PIPE_R);bb[d+3]=Math.max(bb[d+3],e[d]+REEF_MC_PIPE_R);}
      g.br.push({i0,i1:C.length,bb,sx:px,sy:py,ex:q[0],ey:q[1],id:G.length*12+g.br.length});}   // s-e: trunk to L4 tip, level (the end-effector window, MC8)
    g.i1=C.length;G.push(g);}
  // BARGE (MC2): the truss and the net over it (|dx| <= 0.17 m from the centre line, z from the truss bottom to the top of the
  // net tubes), the net's sloping sides (to 0.34 m, from 1.95 m) and the centre posts (the raster's two legs, 0.32 x 0.26 m)
  const cx=L0/2,cy=W0/2,tb=D.barge.trussBottom,N=D.barge.nets,nt=Math.max(N.blue.max[2],N.red.max[2]),ny=Math.max(N.blue.max[1],N.red.max[1],-N.blue.min[1],-N.red.min[1]);
  box('barge truss',cx-0.17,cx+0.17,0,W0,tb,nt);box('barge net',cx-0.34,cx+0.34,cy-ny,cy+ny,1.95,nt);box('barge posts',cx-0.16,cx+0.16,cy-0.13,cy+0.13,0,tb);
  // the net's top rails (AS7): the two long tubes along the net's top edges (the CAD net box's x edges at the net tubes'
  // top, where a flying ALGAE meets the frame, REEF.vol.bargeF, AS5), 2 in square (the tube size is an estimate); only the
  // held ALGAE meets them (the links meet the truss and net above). Under them the net hangs inward to its pocket (MC16).
  {const fx0=cx-Math.max(N.blue.max[0],N.red.max[0]),fx1=cx-Math.min(N.blue.min[0],N.red.min[0]),fy0=cy-Math.max(N.blue.max[1],N.red.max[1]),fy1=cy-Math.min(N.blue.min[1],N.red.min[1]),fz=nt-REEF_MC_RAIL;
    box('barge rail near',fx0-REEF_MC_RAIL/2,fx0+REEF_MC_RAIL/2,fy0,fy1,fz,nt).alg=true;box('barge rail far',fx1-REEF_MC_RAIL/2,fx1+REEF_MC_RAIL/2,fy0,fy1,fz,nt).alg=true;}
  // coral stations (MC2): the slanted face 0.08 m in front of the chute opening from its 0.28 m ledge to 1.70 m (raster; the
  // bumpers fit under the ledge, the chassis map has that part), across the corner
  for(const s of D.stations){const ix=-s.inward[0],iy=-s.inward[1],ox=fx(s.opening),oy=fy(s.opening);prism('station '+s.alliance+' '+s.side,[[ix,iy,ix*ox+iy*oy+0.08]],0.28,1.70);}
  // alliance walls (top rail 1.99 m) and guardrails (0.51 m); the processor frame (0.86 m wide, 1.44 m tall) round its
  // opening, which stays open (the end effector reaches into it to score)
  prism('blue wall',[[1,0,0]],0,1.99);prism('red wall',[[-1,0,-L0]],0,1.99);
  for(const al of ['blue','red']){const Q=D.processor[al],px=fx(Q.opening),py=fy(Q.opening),lo=Q.normal[1]<0,hw=Q.width/2,z0=Q.bottom,z1=Q.bottom+Q.height,
      sy=lo?[0,1,py]:[0,-1,-py],wall=(k,x0,x1,za,zb)=>prism(k+' '+al,[sy,[1,0,x1],[-1,0,-x0]],za,zb);
    wall('guardrail',-1,px-0.43,0,0.51);wall('guardrail',px+0.43,L0+1,0,0.51);wall('processor',px-0.43,px-hw,0,1.44);wall('processor',px+hw,px+0.43,0,1.44);
    wall('processor sill',px-hw,px+hw,0,z0);wall('processor top',px-hw,px+hw,z1,1.44);}
  const n=P.length+C.length;
  // per-volume slots 0..n-1, n..2n-1 for the push links' own contacts when driving (MC7), and 2n.. for the held ALGAE
  // against each prism (AS7: it never stops a joint, so a joint sweep carries it where the profiles go; driving cannot add)
  const n2=2*n+P.length,BR=[];for(const g of G)for(const br of g.br)BR[br.id]=br;return REEF.mc={P,C,G,BR,n,n2,tgF:-1,tgWin:false,tgTouch:false,D:new Float64Array(n2),D0:new Float64Array(n2),D1:new Float64Array(n2),px:new Float64Array(n2),py:new Float64Array(n2),nx:new Float64Array(n2),ny:new Float64Array(n2),
    lk:new Int8Array(n2),vt:new Int8Array(n2),sx:new Float64Array(n2),sy:new Float64Array(n2),sn:new Int32Array(n2),pmax:0,F:{},near:new Int32Array(P.length),cost:{n:0,t:0}};}
// the driver's own alliance (the processor and station exclusions are for its own only)
function reefMCOwn(){return typeof S!=='undefined'&&S&&S.alliance==='red'?'red':'blue';}
// which exclusions (MC8) and hang (MC5) are on: when this changes, what becomes visible is kept like a placement (MC6)
function reefMCKey(ss){return (REEF_MC_EEPIPE[ss.pose]?1:0)|((ss.pose==='processor'||ss.pose==='processorF'||ss.pose==='processorB')?2:0)|(ss.pose==='stationCoral'?4:0)|(ss.climb&&ss.climb.ph==='climbed'?8:0)|((ss.climb&&ss.climb.lift)>0?16:0)|(ss.pose==='l1Trough'||ss.pose==='l1Vert'?32:0)|(ss.ha>=0?65536:0);}   // 65536: an ALGAE held (AS7)
// horizontal signed distance from a prism's sides (max over its half-planes; exact inside, a lower bound outside)
function reefMCSd(h,x,y){let m=-1e9;for(let i=0;i<h.length;i+=3){const d=h[i]*x+h[i+1]*y-h[i+2];if(d>m)m=d;}return m;}

/* ---------------- mechanism pose ---------------- */
// each frame's origin (robot frame x, z) and angle (cos, sin) for joints arm, wrist (deg), extension (m) and fold (deg)
function reefMCFrames(pr,arm,wrist,ext,fold,F){const K=pr.kin,R=Math.PI/180,a=arm*R,ca=Math.cos(a),sa=Math.sin(a),set=(k,x,z,c,s)=>{const o=F[k]||(F[k]=[0,0,1,0]);o[0]=x;o[1]=z;o[2]=c;o[3]=s;};
  if(K.kind==='elevator'){const D=K.bar.D,f=fold*R;set('st1',0,ext/2,1,0);set('car',0,ext,1,0);set('arm',K.pivot[0],K.pivot[1]+ext,ca,sa);set('fold',D[0],D[1],Math.cos(f),Math.sin(f));return F;}
  const P=K.pivot,W=K.wrist,vx=W[0]-P[0]+ext,vz=W[1]-P[1],w=(arm-wrist)*R;
  set('arm',P[0],P[1],ca,sa);set('st1',P[0]+ca*ext/2,P[1]+sa*ext/2,ca,sa);set('st2',P[0]+ca*ext,P[1]+sa*ext,ca,sa);set('wrist',P[0]+vx*ca-vz*sa,P[1]+vx*sa+vz*ca,Math.cos(w),Math.sin(w));return F;}
/* depth of the mechanism in each field volume for the given joints (D, zeroed first); returns how many volumes it touches.
   mode 0 (joints): depth min(horizontal, vertical) for every link but the push ones; mode 1 (driving): the horizontal
   depth of contacts a sideways push can clear (horizontal no deeper than vertical, or a push link), with the deepest one's
   point and normal in M.px/py/nx/ny; the push links' contacts go in the slots n + volume. */
function reefMCEval(b,ss,pr,arm,wrist,ext,fold,mode,D){const M=REEF.mc,Lk=reefMCLinks(pr.key),F=reefMCFrames(pr,arm,wrist,ext,fold,M.F);D.fill(0);
  const c=Math.cos(b.th),s=Math.sin(b.th),lift=ss.climb&&ss.climb.lift||0,eePipe=!!REEF_MC_EEPIPE[ss.pose],own=reefMCOwn(),eeProc=(ss.pose==='processor'||ss.pose==='processorF'||ss.pose==='processorB')?own:'',eeSta=ss.pose==='stationCoral'?own:'',eeL1=ss.pose==='l1Trough'||ss.pose==='l1Vert',P=M.P,C=M.C;let hits=0;
  // link spheres (world) and the robot's reach
  let reach=0;const S=M.S||(M.S=[]),Wp=M.Wp||(M.Wp=[]),Wk=M.Wk||(M.Wk=[]),tag=M.tag=(M.tag|0)+1;
  for(let i=0;i<Lk.length;i++){const l=Lk[i],f=F[l.f],X=f[0]+l.cx*f[2]-l.cz*f[3],Z=f[1]+l.cx*f[3]+l.cz*f[2],Y=l.cy,o=S[i]||(S[i]=[0,0,0,0,0,0]);
    o[0]=b.x+X*c-Y*s;o[1]=b.y+X*s+Y*c;o[2]=Z+lift;const h=Math.sqrt(X*X+Y*Y)+l.r;if(h>reach)reach=h;
    // the box's reach along a level direction (times |its component along the link's level heading|) and up
    const B=l.b,hx=(B[1]-B[0])/2,hz=(B[3]-B[2])/2,ac=f[2]<0?-f[2]:f[2],as=f[3]<0?-f[3]:f[3];o[3]=hx*ac+hz*as;o[4]=(B[5]-B[4])/2;o[5]=hx*as+hz*ac;}
  // the held ALGAE (AS7): a sphere at the gripper's algae point (the hold's kinematics at these joints) meets the BARGE
  const ha=ss.ha>=0&&pr.kin?reefKinFK(pr.kin,arm,wrist,ext,true,_rma,ss.ao):null,hax=ha?b.x+ha.x*c:0,hay=ha?b.y+ha.x*s:0,haz=ha?ha.z+lift:0;
  if(ha){const h=(ha.x<0?-ha.x:ha.x)+ALGAE_R;if(h>reach)reach=h;}
  // prisms near the robot
  let nn=0;for(let v=0;v<P.length;v++)if(reefMCSd(P[v].h,b.x,b.y)<=reach)M.near[nn++]=v;
  for(let q=0;q<nn;q++){const v=M.near[q],V=P[v],h=V.h,z0=V.z0,z1=V.z1;
    if(ha&&V.bar){const w=2*M.n+v,d=reefMCBall(b,V,hax,hay,haz,mode,M,w,D);if(d>D[w]){if(D[w]===0)hits++;D[w]=d;M.lk[w]=-1;}}
    if(V.alg)continue;   // the net's top rails: the held algae only
    // MC17: the L1 exclusion (MC15) covers the own alliance's REEF base through the face the robot is at only (the side of
    // the hexagon whose plane it is furthest outside of): an end-effector point inside the base counts unless that face is
    // its nearest side, and the other alliance's REEF counts in full
    let l1f=-1;if(eeL1&&V.reef&&V.al===own){let m=-1e9;for(let e=0;e<h.length;e+=3){const d=h[e]*b.x+h[e+1]*b.y-h[e+2];if(d>m){m=d;l1f=e;}}}
    for(let i=0;i<Lk.length;i++){const l=Lk[i];if((mode===0&&l.push)||(l.ee&&((V.proc&&V.al===eeProc)||(V.sta&&V.al===eeSta))))continue;const o=S[i],sl=l.push?v+M.n:v,l1=l.ee?l1f:-1;
      if(o[2]+o[5]<=z0||o[2]-o[5]>=z1)continue;
      let sep=false;for(let e=0;e<h.length;e+=3){const nx=h[e],ny=h[e+1],pp=nx*c+ny*s,qq=-nx*s+ny*c;   // the box wholly outside one side: no contact
        if(nx*o[0]+ny*o[1]-h[e+2]>o[3]*(pp<0?-pp:pp)+o[4]*(qq<0?-qq:qq)){sep=true;break;}}
      if(sep)continue;
      let w=Wp[i];if(!w||w.length!==l.p.length)w=Wp[i]=new Float64Array(l.p.length);
      if(Wk[i]!==tag){Wk[i]=tag;const f=F[l.f],ox=f[0],oz=f[1],fc=f[2],fs=f[3],p=l.p;   // the link's points in field coordinates, once a check
        for(let k=0;k<p.length;k+=3){const X=ox+p[k]*fc-p[k+1]*fs,Y=p[k+2];w[k]=b.x+X*c-Y*s;w[k+1]=b.y+X*s+Y*c;w[k+2]=oz+p[k]*fs+p[k+1]*fc+lift;}}
      for(let k=0;k<w.length;k+=3){const Z=w[k+2];if(Z<=z0||Z>=z1)continue;const x=w[k],y=w[k+1];
        let m=-1e9,mi=0;for(let e=0;e<h.length;e+=3){const d=h[e]*x+h[e+1]*y-h[e+2];if(d>m){m=d;mi=e;}}if(m>=0||mi===l1)continue;
        if(mode===1){let me=-1e9,ei=-1;for(let e=0;e<h.length;e+=3){if(h[e]*b.x+h[e+1]*b.y-h[e+2]<=0)continue;const d=h[e]*x+h[e+1]*y-h[e+2];if(d>me){me=d;ei=e;}}
          if(ei>=0){m=me;mi=ei;}}   // driving: out through the side the robot is on (it came in there), not the nearest (MC6)
        const hd=-m,vd=Z-z0<z1-Z?Z-z0:z1-Z;let d;
        if(mode===0)d=hd<vd?hd:vd;else{if(!(l.push||hd<=vd))continue;d=hd;}
        if(mode===1&&D[sl]>0&&d>=D[sl]-0.001&&d<=D[sl]+0.001){M.sx[sl]+=x;M.sy[sl]+=y;M.sn[sl]++;if(d>D[sl])D[sl]=d;continue;}   // a face flat on a face: the contact is the middle of the
        if(d>D[sl]){if(D[sl]===0)hits++;D[sl]=d;M.lk[sl]=i;M.vt[sl]=hd<=vd?0:1;if(mode===1){M.px[sl]=x;M.py[sl]=y;M.nx[sl]=h[mi];M.ny[sl]=h[mi+1];M.sx[sl]=x;M.sy[sl]=y;M.sn[sl]=1;}}}}}   // deepest points (within 1 mm), not one corner (no spin from a square hit, MC16)
  // the held coral (its hollow tube, 0.1143 m across) and the branch it is being scored on (MC13): the gripper's coral seat
  // in a REEF scoring / algae / L1 pose, if a branch's line (trunk to L4 tip, level) passes within 0.10 m of it sideways
  const lm=ss.mc,lt=lm&&lm.tg>=0?lm.tg:-1,K=pr.kin,cor=ss.hc>=0,hp=(cor||eePipe||lt>=0)?reefKinFK(K,arm,wrist,ext,false,_rmh):null;let tgt=-1;M.tgF=-1;M.tgWin=false;M.tgTouch=false;
  if(hp){const hx=b.x+hp.x*c,hy=b.y+hp.x*s;
    // the seat's window: a branch's line (trunk to L4 tip, level) within 0.10 m sideways, up to 0.35 m past its tip; the
    // nearest is the fresh pick (tgF); the latched one (lt, MC13 / MC14) stays the target while it is still touched or the
    // seat is still in its window (reefMechDrive lets it go otherwise)
    // the window is taken at the pose's own setpoint seat (where the joints are going), so the branch the pose is aimed at
    // is the target from the start of the raise, not only once the seat arrives (MC16: raising flush in front of it)
    const sp=pr.sp&&pr.sp[ss.pose],hs=sp?reefKinFK(K,sp[0],sp[1],sp[2]*REEF_IN,false,_rmh2):hp,sx=b.x+hs.x*c,sy=b.y+hs.x*s;
    if(eePipe){let bd=REEF_MC_EEWIN;for(const g of M.G)for(const br of g.br){const dx=br.ex-br.sx,dy=br.ey-br.sy,L=Math.sqrt(dx*dx+dy*dy)||1,ux=dx/L,uy=dy/L,ax=sx-br.sx,ay=sy-br.sy,t=ax*ux+ay*uy;
      if(t<-0.1||t>L+0.35)continue;const d=ax*uy-ay*ux,dd=d<0?-d:d;if(dd<REEF_MC_EEWIN&&br.id===lt)M.tgWin=true;if(dd<bd){bd=dd;M.tgF=br.id;}}
}
    tgt=lt>=0?lt:M.tgF;
    if(cor){const H=REEF_MC_CORAL_H,ca=hp.ax*c,sa=hp.ax*s,cz=hp.z+lift;_rmc0[0]=hx-ca*H;_rmc0[1]=hy-sa*H;_rmc0[2]=cz-hp.az*H;_rmc1[0]=hx+ca*H;_rmc1[1]=hy+sa*H;_rmc1[2]=cz+hp.az*H;}}
  M.tgt=tgt;
  // branch pipes, by REEF (a link sphere within reach of a pipe, then the box's signed distance minimised along the pipe)
  for(const g of M.G){const gx=b.x-g.cx,gy=b.y-g.cy;if(gx*gx+gy*gy>(g.R+reach)*(g.R+reach))continue;
    if(hp&&cor)for(const br of g.br){const q=br.bb,mx=_rmc0[0]<_rmc1[0]?_rmc0[0]:_rmc1[0],Mx=_rmc0[0]<_rmc1[0]?_rmc1[0]:_rmc0[0],my=_rmc0[1]<_rmc1[1]?_rmc0[1]:_rmc1[1],My=_rmc0[1]<_rmc1[1]?_rmc1[1]:_rmc0[1],
        mz=_rmc0[2]<_rmc1[2]?_rmc0[2]:_rmc1[2],Mz=_rmc0[2]<_rmc1[2]?_rmc1[2]:_rmc0[2],rr=REEF_MC_CORAL_R;
      if(Mx+rr<q[0]||mx-rr>q[3]||My+rr<q[1]||my-rr>q[4]||Mz+rr<q[2]||mz-rr>q[5])continue;
      for(let k=br.i0;k<br.i1;k++){const Cp=C[k],d=rr+Cp.r-reefMCSegSeg(_rmc0,_rmc1,Cp.a,Cp.b),sl=P.length+k;if(d<=0)continue;
        if(br.id===tgt){M.tgTouch=true;continue;}   // the target branch: going over / into its bore, only noted
        if(d>D[sl]){if(D[sl]===0)hits++;D[sl]=d;M.lk[sl]=-1;M.vt[sl]=0;
          if(mode===1){let nx=_rmq[0]-_rmq2[0],ny=_rmq[1]-_rmq2[1],n=Math.sqrt(nx*nx+ny*ny);if(n<1e-6){nx=b.x-_rmq2[0];ny=b.y-_rmq2[1];n=Math.sqrt(nx*nx+ny*ny)||1;}
            M.px[sl]=_rmq[0];M.py[sl]=_rmq[1];M.nx[sl]=nx/n;M.ny[sl]=ny/n;}}}}
    for(let i=0;i<Lk.length;i++){const l=Lk[i];if(mode===0&&l.push)continue;const o=S[i],lr=l.r+REEF_MC_PIPE_R,win=l.ee&&tgt>=0;
      const ox2=o[0]-g.cx,oy2=o[1]-g.cy;if(ox2*ox2+oy2*oy2>(g.R+lr)*(g.R+lr))continue;
      for(const br of g.br){const q=br.bb,ex=o[0]<q[0]?q[0]-o[0]:o[0]>q[3]?o[0]-q[3]:0,ey=o[1]<q[1]?q[1]-o[1]:o[1]>q[4]?o[1]-q[4]:0,ez=o[2]<q[2]?q[2]-o[2]:o[2]>q[5]?o[2]-q[5]:0;   // the branch's box first
      if(ex*ex+ey*ey+ez*ez>l.r*l.r)continue;
      if(win&&br.id===tgt){if(mode===1&&!M.tgTouch)for(let k=br.i0;k<br.i1;k++){const Cp=C[k];if(reefMCSegD2(o,Cp.a,Cp.b)<=lr*lr&&reefMCPipe(b,c,s,lift,F[l.f],l,Cp,null,0)>0){M.tgTouch=true;break;}}
        continue;}   // scoring: the end effector is on this branch (only this one, MC13); whether it touches it is noted
      for(let k=br.i0;k<br.i1;k++){const Cp=C[k];if(reefMCSegD2(o,Cp.a,Cp.b)>lr*lr)continue;
        const sl=P.length+k+(l.push?M.n:0),d=reefMCPipe(b,c,s,lift,F[l.f],l,Cp,mode===1?M:null,sl);if(d>0&&d>D[sl]){if(D[sl]===0)hits++;D[sl]=d;M.lk[sl]=i;M.vt[sl]=0;}}}}}
  return hits;}
/* the held ALGAE (radius ALGAE_R, centre x, y, z) against a BARGE box (V.bb, V.z0..z1; AS7): mode 0 the depth a joint
   step adds, min(horizontal, vertical) clearance; mode 1 (driving) the horizontal clearance when no deeper than the
   vertical one (a ball resting on or under a top is left to the joints, MC5), with the contact point and the level
   normal (out of the box toward the ball; the ball's centre over the box: out through the side the robot is on, MC6) */
const _rma={};
function reefMCBall(b,V,x,y,z,mode,M,v,D){const B=V.bb,z0=V.z0,z1=V.z1,R=ALGAE_R;
  const qx=x<B[0]?B[0]:x>B[1]?B[1]:x,qy=y<B[2]?B[2]:y>B[3]?B[3]:y,qz=z<z0?z0:z>z1?z1:z,ex=x-qx,ey=y-qy,dz=z-qz,dh2=ex*ex+ey*ey,dz2=dz*dz;
  if(dh2+dz2>=R*R)return 0;
  let dh,nx=0,ny=0;
  if(dh2>1e-12){dh=Math.sqrt(dh2);nx=ex/dh;ny=ey/dh;}
  else{const g=[x-B[0],B[1]-x,y-B[2],B[3]-y];let k=0;   // inside the box's outline: the nearest side (joints), the robot's side (driving)
    if(mode===1){const r=[B[0]-b.x,b.x-B[1],B[2]-b.y,b.y-B[3]];for(let i=1;i<4;i++)if(r[i]>r[k])k=i;}else{for(let i=1;i<4;i++)if(g[i]<g[k])k=i;}
    dh=-g[k];nx=k===0?-1:k===1?1:0;ny=k===2?-1:k===3?1:0;}
  const adz=dz<0?-dz:dz,inz=z>z0&&z<z1?(z-z0<z1-z?z-z0:z1-z):0,hd=Math.sqrt(R*R-dz2)-dh,vd=(dh>0?Math.sqrt(R*R-dh*dh):R)-adz+inz;
  if(mode===0)return hd<vd?hd:vd;
  if(hd>vd)return 0;
  if(hd>D[v]){M.vt[v]=0;M.px[v]=qx;M.py[v]=qy;M.nx[v]=nx;M.ny[v]=ny;M.sx[v]=qx;M.sy[v]=qy;M.sn[v]=1;}
  return hd;}
// squared distance from point o to segment a-b (3D)
function reefMCSegD2(o,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L2=dx*dx+dy*dy+dz*dz;let t=L2>0?((o[0]-a[0])*dx+(o[1]-a[1])*dy+(o[2]-a[2])*dz)/L2:0;t=t<0?0:t>1?1:t;
  const ex=a[0]+dx*t-o[0],ey=a[1]+dy*t-o[1],ez=a[2]+dz*t-o[2];return ex*ex+ey*ey+ez*ez;}
// a pipe (capsule) against one link box: the depth (pipe radius minus the box's smallest signed distance along the pipe
// axis, a convex function: golden-section search); for driving also the contact point and the sideways normal (M, slot v)
const _rmq=[0,0,0],_rmA=[0,0,0],_rmE=[0,0,0],_rmq2=[0,0,0],_rmc0=[0,0,0],_rmc1=[0,0,0],_rmh={},_rmh2={};
// the distance between segments p0-p1 and q0-q1 (3D); the closest points left in _rmq (on p) and _rmq2 (on q)
function reefMCSegSeg(p0,p1,q0,q1){const ux=p1[0]-p0[0],uy=p1[1]-p0[1],uz=p1[2]-p0[2],vx=q1[0]-q0[0],vy=q1[1]-q0[1],vz=q1[2]-q0[2],wx=p0[0]-q0[0],wy=p0[1]-q0[1],wz=p0[2]-q0[2];
  const a=ux*ux+uy*uy+uz*uz,bb=ux*vx+uy*vy+uz*vz,cc=vx*vx+vy*vy+vz*vz,d=ux*wx+uy*wy+uz*wz,e=vx*wx+vy*wy+vz*wz,den=a*cc-bb*bb;
  let sN=den>1e-12?(bb*e-cc*d)/den:0;sN=sN<0?0:sN>1?1:sN;let tN=cc>1e-12?(bb*sN+e)/cc:0;
  if(tN<0){tN=0;sN=a>1e-12?-d/a:0;}else if(tN>1){tN=1;sN=a>1e-12?(bb-d)/a:0;}sN=sN<0?0:sN>1?1:sN;
  _rmq[0]=p0[0]+ux*sN;_rmq[1]=p0[1]+uy*sN;_rmq[2]=p0[2]+uz*sN;_rmq2[0]=q0[0]+vx*tN;_rmq2[1]=q0[1]+vy*tN;_rmq2[2]=q0[2]+vz*tN;
  const dx=_rmq[0]-_rmq2[0],dy=_rmq[1]-_rmq2[1],dz=_rmq[2]-_rmq2[2];return Math.sqrt(dx*dx+dy*dy+dz*dz);}
function reefMCLoc(b,c,s,lift,f,l,p,o){const dx=p[0]-b.x,dy=p[1]-b.y,X=dx*c+dy*s,Y=-dx*s+dy*c,rx=X-f[0],rz=p[2]-lift-f[1];o[0]=rx*f[2]+rz*f[3]-l.cx;o[1]=-rx*f[3]+rz*f[2]-l.cz;o[2]=Y-l.cy;}
// signed distance from the box (half sizes hx, hz, hy, centred) to the point A + (E - A) t
function reefMCBoxSd(A,E,hx,hz,hy,t){const qx=Math.abs(A[0]+(E[0]-A[0])*t)-hx,qz=Math.abs(A[1]+(E[1]-A[1])*t)-hz,qy=Math.abs(A[2]+(E[2]-A[2])*t)-hy,ax=qx>0?qx:0,az=qz>0?qz:0,ay=qy>0?qy:0,out=ax*ax+az*az+ay*ay;
  return out>0?Math.sqrt(out):qx>qz?(qx>qy?qx:qy):(qz>qy?qz:qy);}
function reefMCPipe(b,c,s,lift,f,l,Cp,M,v){const B=l.b,hx=(B[1]-B[0])/2,hz=(B[3]-B[2])/2,hy=(B[5]-B[4])/2,ox=f[0],oz=f[1],fc=f[2],fs=f[3],A=_rmA,E=_rmE;
  reefMCLoc(b,c,s,lift,f,l,Cp.a,A);reefMCLoc(b,c,s,lift,f,l,Cp.b,E);
  let lo=0,hi=1;const g=0.381966;let t1=lo+g*(hi-lo),t2=hi-g*(hi-lo),f1=reefMCBoxSd(A,E,hx,hz,hy,t1),f2=reefMCBoxSd(A,E,hx,hz,hy,t2);
  for(let it=0;it<22;it++){if(f1<f2){hi=t2;t2=t1;f2=f1;t1=lo+g*(hi-lo);f1=reefMCBoxSd(A,E,hx,hz,hy,t1);}else{lo=t1;t1=t2;f1=f2;t2=hi-g*(hi-lo);f2=reefMCBoxSd(A,E,hx,hz,hy,t2);}}
  const t=(lo+hi)/2,fm=reefMCBoxSd(A,E,hx,hz,hy,t),d=Cp.r-fm;if(d<=0)return 0;
  if(M&&d>M.D[v]){// contact point: the box point nearest the pipe axis; normal: from the pipe to it, level, else to the robot
    const q=_rmq;q[0]=A[0]+(E[0]-A[0])*t;q[1]=A[1]+(E[1]-A[1])*t;q[2]=A[2]+(E[2]-A[2])*t;
    const kx=q[0]>hx?hx:q[0]<-hx?-hx:q[0],kz=q[1]>hz?hz:q[1]<-hz?-hz:q[1],ky=q[2]>hy?hy:q[2]<-hy?-hy:q[2];
    const lx=kx+l.cx,lz=kz+l.cz,X=ox+lx*fc-lz*fs,Y=ky+l.cy,wx=b.x+X*c-Y*s,wy=b.y+X*s+Y*c,ax=Cp.a[0]+(Cp.b[0]-Cp.a[0])*t,ay=Cp.a[1]+(Cp.b[1]-Cp.a[1])*t;
    let nx=wx-ax,ny=wy-ay,n=Math.sqrt(nx*nx+ny*ny);if(n<1e-6){nx=b.x-ax;ny=b.y-ay;n=Math.sqrt(nx*nx+ny*ny)||1;}
    M.px[v]=wx;M.py[v]=wy;M.nx[v]=nx/n;M.ny[v]=ny/n;}
  return d;}

/* ---------------- responses ---------------- */
// per-driver state: the depth each field volume may keep (al: what a reset or a test placement started with, shrinking as
// the robot leaves; driving can never add to it) and the robot pose at the last check (a jump of more than 5 cm is a
// placement, not driving: MC6)
function reefMCState(M){return {x:0,y:0,th:0,na:0,npl:0,key:0,tp:'',tg:-1,ok:false,al:new Array(M.n2).fill(0),pl:new Array(M.n2).fill(0)};}
// driving (250 Hz: collideBot runs at 1000 Hz, this every 4th call, just before the joints step; MC11): push the robot out of
// what driving added, along the contact normal, velocity into it stopped
function reefMechDrive(b){if(b!==player||tick%16!==0||!REEF||!REEF.ready)return;const ss=RS.ss,pr=RP.ss;if(!ss||!pr||!pr.kin||!reefMCLinks(pr.key))return;
  const t0=window.__mcCost?performance.now():0,M=reefMCField(),m=ss.mc&&ss.mc.al&&ss.mc.al.length===M.n2&&ss.mc.pl?ss.mc:(ss.mc=reefMCState(M));
  let dth=b.th-m.th;if(dth>Math.PI||dth<-Math.PI)dth-=2*Math.PI*Math.round(dth/(2*Math.PI));
  const jump=!m.ok||Math.abs(b.x-m.x)>REEF_MC_JUMP||Math.abs(b.y-m.y)>REEF_MC_JUMP||Math.abs(dth)>0.2;
  if(!window.__mcOff&&ss.climb.ph!=='climbed'){   // climbed: the hang holds the robot (superstructure.js)
    const j=ss.j,D=M.D,hits=reefMCEval(b,ss,pr,j.arm,j.wrist,j.e1+j.e2,j.fold,1,D),x0=b.x,y0=b.y;
    // the branch being scored on: latched once the seat reaches its window, kept while the gripper or the held coral still
    // touches it or the seat is still in its window, else let go and picked again (MC14): strafing to the next branch never
    // makes it the target (it is touched before the seat gets there), and coming in at a slant picks the branch reached
    const tg0=m.tg;if(m.tg>=0&&!M.tgTouch&&!(M.tgWin&&m.tp===ss.pose))m.tg=-1;m.tp=ss.pose;if(m.tg<0&&M.tgF>=0)m.tg=M.tgF;   // kept across a pose change while touched (the gripper lets go of the branch)
    const kb=reefMCKey(ss),key=kb+64*(m.tg+1),seen=key!==m.key,ko=m.key&63,own=reefMCOwn(),nP=M.P.length;
    // what an ending exclusion uncovers is kept, only for the parts it covered (MC14): the branch it was on, the own
    // processor / station, everything when the hang starts or ends
    const sAll=seen&&((ko^kb)&24)!==0,sHa=seen&&((m.key^kb)&65536)!==0,sBr=seen&&tg0>=0&&tg0!==m.tg?M.BR[tg0]:null,sB0=sBr?nP+sBr.i0:0,sB1=sBr?nP+sBr.i1:0,sPr=seen&&(ko&2)&&!(kb&2),sSt=seen&&(ko&4)&&!(kb&4),sRf=seen&&(ko&32)&&!(kb&32);
    if(hits||m.na||m.npl){let na=0,npl=0;   // na: how many volumes keep a depth (nothing to do while none is touched or kept)
      for(let v=0;v<M.n2;v++){const d=D[v],a=m.al[v];
        if(jump){m.al[v]=d;m.pl[v]=d;}
        else if(d>a&&(sAll||(sHa&&v>=2*M.n)||(v>=sB0&&v<sB1)||((sPr||sSt)&&v<nP&&M.P[v].al===own&&((sPr&&M.P[v].proc)||(sSt&&M.P[v].sta)))||(sRf&&v<nP&&M.P[v].reef&&M.P[v].al===own))){m.al[v]=d;if(d>m.pl[v])m.pl[v]=d;}   // uncovered: kept (MC6, MC14)
        else if(d>a+REEF_MC_SLOP){const e=d-a,nx=M.nx[v],ny=M.ny[v],sn=v<M.P.length||(v>=M.n&&v<M.n+M.P.length)?M.sn[v]:0;impulseStatic(b,sn>1?M.sx[v]/sn:M.px[v],sn>1?M.sy[v]/sn:M.py[v],nx,ny,e>REEF_MC_PUSH?REEF_MC_PUSH:e,0,0.2);   // at most 1 cm a check, the rest on the next (MC5)
          if(e>REEF_MC_PUSH){const vn=b.vx*nx+b.vy*ny;if(vn<0){b.vx-=vn*nx;b.vy-=vn*ny;}}}   // and while some is left, no speed into it at all (a spin cannot outrun the cap, MC14)
        else if(d<a)m.al[v]=d;
        if(m.pl[v]>d)m.pl[v]=d;if(m.pl[v]>0)npl++;   // pl: what a placement / ended exclusion left (the joints may move within it)
        if(m.al[v]>0)na++;}
      m.na=na;m.npl=npl;const dx=b.x-x0,dy=b.y-y0,pd=Math.sqrt(dx*dx+dy*dy);if(pd>M.pmax)M.pmax=pd;}
    m.key=key;}
  m.x=b.x;m.y=b.y;m.th=b.th;m.ok=true;
  if(t0){M.cost.n++;M.cost.t+=performance.now()-t0;}}
// joint motion (250 Hz, in place of reefJoints): a joint step that would push a link deeper into a field volume is taken
// back (that joint stops, its velocity zeroed) and the others go on; the fold is never stopped (it pushes the robot, MC7)
function reefMechStep(b,ss,pr,dt){const j=ss.j,v=ss.v,a0=j.arm,w0=j.wrist,e10=j.e1,e20=j.e2,f0=j.fold;reefJoints(ss,pr,dt);ss.mcStop=0;
  if(typeof REEF==='undefined'||window.__mcOff||!REEF||!REEF.ready||!pr.kin||!reefMCLinks(pr.key))return;
  if(ss.climb&&ss.climb.ph==='climbed')return;   // hanging: the climb sequence owns the joints (MC5)
  const moved=!(j.arm===a0&&j.wrist===w0&&j.e1===e10&&j.e2===e20),up=j.fold>f0;if(!moved&&!up)return;
  const t0=window.__mcCost?performance.now():0,M=reefMCField(),D0=M.D0,D1=M.D1,fo=j.fold;
  let near=up;
  if(moved){
  const pl=ss.mc&&ss.mc.pl,worse=(D)=>{let w=0;for(let k=0;k<M.n;k++){const lim=pl&&pl[k]>REEF_MC_SKIN?pl[k]:REEF_MC_SKIN,d=D[k]-(D0[k]>lim?D0[k]:lim);if(d>w)w=d;
      if(D[k]>lim+0.005&&D[k]-D0[k]>1e-6&&w<1)w=1;}return w;};   // more than 5 mm past it no step deeper at all (no creep in small steps, MC16)   // a joint may graze 2 cm into a part (the boxes' accuracy, MC9)
  if(reefMCEval(b,ss,pr,j.arm,j.wrist,j.e1+j.e2,fo,0,D1)){near=true;reefMCEval(b,ss,pr,a0,w0,e10+e20,fo,0,D0);
    if(worse(D1)>REEF_MC_EPS){const back={arm:false,wrist:false,ext:false},cfg=k=>[k==='arm'||back.arm?a0:j.arm,k==='wrist'||back.wrist?w0:j.wrist,k==='ext'||back.ext?e10+e20:j.e1+j.e2];
      for(let it=0;it<3;it++){let bk=null,bw=1e9;
        for(const k of ['arm','wrist','ext']){if(back[k]||(k==='arm'?j.arm===a0:k==='wrist'?j.wrist===w0:j.e1===e10&&j.e2===e20))continue;const q=cfg(k);
          if(q[0]===a0&&q[1]===w0&&q[2]===e10+e20){bw=0;bk=k;break;}   // every moved joint back: the old pose, no evaluation needed (MC11)
          reefMCEval(b,ss,pr,q[0],q[1],q[2],fo,0,D1);const w=worse(D1);if(w<bw){bw=w;bk=k;}}
        if(!bk)break;back[bk]=true;if(bw<=REEF_MC_EPS)break;}
      if(back.arm){j.arm=a0;v.arm=0;}if(back.wrist){j.wrist=w0;v.wrist=0;}if(back.ext){j.e1=e10;j.e2=e20;v.e1=v.e2=0;}
      ss.mcStop=(back.arm?1:0)|(back.wrist?2:0)|(back.ext?4:0);
      // progress toward the pose again (as reefJoints works it out), with the joints where they stopped
      let u=1;const J=pr.joints,ea=Math.abs(ss.tg.arm-j.arm),ew=J.wrist?Math.abs(reefWristErr(j.wrist,ss.tg.wrist,J.wrist.noWrap)):0,ee=Math.abs(ss.tg.ext-j.e1-j.e2);
      if(ss.e0.arm>1e-3)u=Math.min(u,1-ea/ss.e0.arm);if(ss.e0.wrist>1e-3)u=Math.min(u,1-ew/ss.e0.wrist);if(ss.e0.ext>1e-4)u=Math.min(u,1-ee/ss.e0.ext);
      ss.u=u<0?0:u>1?1:u;}
    }}
  // what the joints add (at this robot pose) is theirs, not driving's: the drive check keeps it (the 9128 intake only while
  // it folds up: deploying into a part pushes the robot, MC7)
  if(j.arm===a0&&j.wrist===w0&&j.e1===e10&&j.e2===e20&&!up)near=false;   // all taken back: nothing new to keep
  const m=ss.mc;if(near&&m&&m.al&&m.al.length===M.n2&&reefMCEval(b,ss,pr,j.arm,j.wrist,j.e1+j.e2,j.fold,1,D1)){reefMCEval(b,ss,pr,a0,w0,e10+e20,f0,1,D0);
    for(let k=0;k<M.n2;k++){if(k>=M.n&&k<2*M.n&&!up)continue;const inc=D1[k]-D0[k];if(inc>0){if(!(m.al[k]>0))m.na++;m.al[k]+=inc;}}}
  if(t0){M.cost.n++;M.cost.t+=performance.now()-t0;}}
// test / debug view: every field volume the mechanism touches now, deepest first (name, depth in mm)
function reefMCView(mode){const ss=RS.ss,pr=RP.ss;if(!ss||!pr||!REEF||!reefMCLinks(pr.key))return [];const M=reefMCField(),j=ss.j,D=M.D;
  reefMCEval(player,ss,pr,j.arm,j.wrist,j.e1+j.e2,j.fold,mode|0,D);const o=[];for(let w=0;w<D.length;w++)if(D[w]>0){const v=w%M.n;o.push([w>=2*M.n?M.P[w-2*M.n].k+' (held algae)':v<M.P.length?M.P[v].k:M.C[v-M.P.length].k,+(D[w]*1000).toFixed(1),M.lk[w],M.vt[w]?'v':'h']);}
  return o.sort((a,b)=>b[1]-a[1]);}
