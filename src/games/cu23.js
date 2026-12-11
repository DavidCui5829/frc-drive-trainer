/* =========================================================================
   2023 CHARGED UP: a singleplayer practice game. A game mode (docs/GAME_MODES.md): build.py puts this file into the sim
   and registerGame() at the bottom hands the core its hooks. On when the saved field is 'cu23' (the Practice screen's
   Game switch reloads the page). Online rooms, ranked runs, drills and replays stay with 2026 REBUILT.
   Names: cu* functions, CU_* constants, CU the live state. Test: tests/cu23.mjs.
   Field coords as everywhere in the sim: x from the blue alliance wall, y to the blue drivers' left, metres. FIRST's
   2023 field is mirrored across x = L/2: a point (x, y) of blue's is (L - x, y) for red.
   Sizes: 2023 game manual section 5 (grids, charge station, substations, barrier) and the field drawings.
   ========================================================================= */
const CU_ON=S.field==='cu23';
// the five generic 2023 robots: an MK5n base (the kitbot: the kit chassis) and a superstructure drawn and moved here
const CU_BASE={team:null,noNet:true,model:'mk5n_base',cgH:0.28,belly:0.038,bumperBottom:0.03,kind:'none',height:0.95,mass:56,moi:6.4};
const CU_ROBOTS={
  cuElev:Object.assign({},CU_BASE,{key:'cuElev',name:'Elevator',cu:{type:'elev',cone:true,cube:true}}),
  cuTele:Object.assign({},CU_BASE,{key:'cuTele',name:'Telescoping arm',cu:{type:'tele',cone:true,cube:true}}),
  cuDJ:Object.assign({},CU_BASE,{key:'cuDJ',name:'Double-jointed arm',cu:{type:'dj',cone:true,cube:true}}),
  cuShoot:Object.assign({},CU_BASE,{key:'cuShoot',name:'Cube shooter',height:0.55,cgH:0.2,cu:{type:'shoot',cone:false,cube:true}}),
  cuKit:Object.assign({},CU_BASE,{key:'cuKit',name:'Kitbot',height:0.5,cgH:0.18,mass:48,moi:5.2,
    drive:{type:'tank',mod:'kitbot',ratio:'8.45 (included)',dm:'krakenX60',tread:'grip',ctl:'duty',n:2,wheel:6},cu:{type:'kit',cone:true,cube:true,low:true}})};
const CU_INFO={
  cuElev:{generic:true,num:'Elev',name:'Elevator',loc:'Generic 2023 robot · angled elevator',tags:['Generic','2023','Elevator','Cones + cubes'],about:'An angled two-stage elevator with a claw that slides out: cones on the poles and cubes on the shelves, high row included.'},
  cuTele:{generic:true,num:'Tele',name:'Telescoping arm',loc:'Generic 2023 robot · pivoting arm',tags:['Generic','2023','Arm','Cones + cubes'],about:'A pivoting arm that telescopes out to the high row and folds down to the floor.'},
  cuDJ:{generic:true,num:'2-Jnt',name:'Double-jointed arm',loc:'Generic 2023 robot · shoulder and elbow',tags:['Generic','2023','Arm','Cones + cubes'],about:'A shoulder and an elbow: it reaches every node and the substation shelf, and folds inside the frame.'},
  cuShoot:{generic:true,num:'Shoot',name:'Cube shooter',loc:'Generic 2023 robot · low and quick',tags:['Generic','2023','Cubes only','Shooter'],about:'A low intake that grabs cubes and shoots them onto the shelves: about 2 m back for the middle row, 2.6 m for the top. It cannot carry cones.'},
  cuKit:{generic:true,num:'Kit',name:'Kitbot',loc:'Generic 2023 robot · kit chassis',tags:['Generic','2023','Tank drive','Bottom row'],about:'The kit chassis with a small claw: it scores in the bottom row and balances on the charge station.'}};
// ---- field (blue's; cux(al,x) mirrors for red) ----
const CU_G={face:1.378,hyb0:0.972,len:5.499,col:i=>0.5128+0.5588*i,   // grid: the hybrid nodes' front edge, their back, its length; node centres across it
  cone:[null,{x:0.800,top:0.864},{x:0.368,top:1.168}],cube:[null,{x:0.800,top:0.521},{x:0.359,top:0.826}]};   // mid and high: pole tops, shelf tops
const CU_CS={cx:3.90,cy:2.745,hw:1.2325,hd:0.9665,pd:0.6095,top:0.232,max:15*Math.PI/180};   // charge station: centre, half width (y), half depth (x), platform half depth, level height, tilt limit
const CU_COMM=[[0,0],[4.909,0],[4.909,4.03],[3.362,4.03],[3.362,5.486],[0,5.486]];   // blue's community
const CU_DSUB={y0:5.53,y1:7.97,d:0.356,top:0.949,slots:[6.15,7.35]};   // double substation: on the OTHER alliance's wall
const CU_SSUB={x:2.4,w:0.58};   // single substation chute in the guardrail (y = W), from the other alliance's wall
const CU_PTS={auto:[3,4,6],tele:[2,3,5],link:5,mob:3,autoDock:8,autoEng:12,dock:6,eng:10,park:2};
const cux=(al,x)=>al==='red'?L-x:x;
const CU={R:{q:[0,0],tq:[0,0],held:null,level:1,req:'cone',pose:'stow',shootHeld:false,spin:0},pieces:[],nodes:{blue:null,red:null},cs:[{al:'blue',th:0,w:0},{al:'red',th:0,w:0}],
  mob:false,autoCS:0,endCS:0,lastScoreT:-9,hp:{shelfT:[0,0],ssubT:-9},meshes:null,res:null};
function cuCSx(c){return cux(c.al,CU_CS.cx);}
// height of the floor (charge stations, cable protectors): the terrain solver and the pieces stand on it
function cuH(x,y){let h=0;for(const c of CU.cs){const dx=x-cuCSx(c),dy=y-CU_CS.cy;
    if(Math.abs(dy)<=CU_CS.hw&&Math.abs(dx)<=CU_CS.hd){const t=Math.tan(c.th);
      if(Math.abs(dx)<=CU_CS.pd)h=Math.max(h,CU_CS.top+dx*t);
      else{const e=CU_CS.top+Math.sign(dx)*CU_CS.pd*t,f=(CU_CS.hd-Math.abs(dx))/(CU_CS.hd-CU_CS.pd);h=Math.max(h,e*f);}}
    // the cable protector: from the charge station's guardrail side to the guardrail, 2.2 cm high, 17.8 cm wide
    if(Math.abs(dx)<0.089&&y<CU_CS.cy-CU_CS.hw&&y>0)h=Math.max(h,0.022*Math.cos(dx/0.089*Math.PI/2));}
  return Math.max(0,h);}
function cuNearCS(b){const r=Math.hypot(b.hx||0.45,b.hy||0.45)+0.05;for(const c of CU.cs){if(Math.abs(b.x-cuCSx(c))<CU_CS.hd+r&&Math.abs(b.y-CU_CS.cy)<CU_CS.hw+r+0.1)return true;if(Math.abs(b.x-cuCSx(c))<0.089+r&&b.y<CU_CS.cy)return true;}return false;}
function cuInPoly(P,x,y){let in_=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)in_=!in_;}return in_;}
function cuInComm(al,x,y){return cuInPoly(CU_COMM,al==='red'?L-x:x,y);}
// solid parts the robots meet (grids, the double substations, the barrier, the charge station's guards)
function cuStatics(){const out=[];for(const al of ['blue','red']){const bx=(x0,x1,y0,y1)=>{const a=cux(al,x0),b=cux(al,x1);out.push(boxPts((a+b)/2,(y0+y1)/2,Math.abs(b-a),y1-y0,0));};
    bx(0,CU_G.face,0,CU_G.len);bx(CU_G.face,3.362,5.486-0.015,5.486+0.015);   // grid; barrier
    bx(L-CU_DSUB.d,L,CU_DSUB.y0,CU_DSUB.y1);   // this alliance's double substation, on the other alliance's wall (blue's at x = L)
    for(const s of [-1,1])bx(CU_CS.cx-CU_CS.hd,CU_CS.cx+CU_CS.hd,CU_CS.cy+s*CU_CS.hw-0.02,CU_CS.cy+s*CU_CS.hw+0.02);}
  return out;}
// ---- robot kinematics: effector (where a piece is held) in the robot's frame: u forward from the centre, z up ----
const CU_K={
  elev:{rate:[1.7,1.2],lo:[0,0],hi:[1.6,0.55],a:Math.PI*50/180,u0:-0.12,z0:0.15,fk(q){return [this.u0+q[0]*Math.cos(this.a)+0.12+q[1],this.z0+q[0]*Math.sin(this.a)];},
    ik(u,z){const d=clamp((z-this.z0)/Math.sin(this.a),this.lo[0],this.hi[0]);return [d,clamp(u-this.u0-d*Math.cos(this.a)-0.12,this.lo[1],this.hi[1])];}},
  tele:{rate:[2.6,1.4],lo:[-0.75,0.62],hi:[1.35,1.75],u0:-0.06,z0:0.58,fk(q){return [this.u0+q[1]*Math.cos(q[0]),this.z0+q[1]*Math.sin(q[0])];},
    ik(u,z){const du=u-this.u0,dz=z-this.z0;return [clamp(Math.atan2(dz,du),this.lo[0],this.hi[0]),clamp(Math.hypot(du,dz),this.lo[1],this.hi[1])];}},
  dj:{rate:[2.4,3.2],lo:[-0.6,-2.9],hi:[2.2,0.2],u0:-0.24,z0:0.36,l1:0.98,l2:0.96,
    fk(q){const a=q[0],b=q[0]+q[1];return [this.u0+this.l1*Math.cos(a)+this.l2*Math.cos(b),this.z0+this.l1*Math.sin(a)+this.l2*Math.sin(b)];},
    elbow(q){return [this.u0+this.l1*Math.cos(q[0]),this.z0+this.l1*Math.sin(q[0])];},
    ik(u,z){const du=u-this.u0,dz=z-this.z0,l1=this.l1,l2=this.l2,r=clamp(Math.hypot(du,dz),Math.abs(l1-l2)+0.02,l1+l2-0.001);
      const c2=clamp((r*r-l1*l1-l2*l2)/(2*l1*l2),-1,1),q1=-Math.acos(c2),k1=l1+l2*Math.cos(q1),k2=l2*Math.sin(q1),q0=Math.atan2(dz,du)-Math.atan2(k2,k1);   // elbow up
      return [clamp(q0,this.lo[0],this.hi[0]),clamp(q1,this.lo[1],this.hi[1])];}},
  shoot:{rate:[3,3],lo:[0,0],hi:[1,1],fk(q){return [0.42+0.12*(1-q[0]),0.14+0.24*q[0]];},ik(u,z){return [z>0.25?1:0,0];}},
  kit:{rate:[2.2,2],lo:[-0.9,0],hi:[1.1,0],u0:0.10,z0:0.34,l:0.44,fk(q){return [this.u0+this.l*Math.cos(q[0]),this.z0+this.l*Math.sin(q[0])];},
    ik(u,z){return [clamp(Math.asin(clamp((z-this.z0)/this.l,-1,1)),this.lo[0],this.hi[0]),0];}}};
const cuK=()=>CU_K[(RP.cu||{}).type||'elev'];
// targets for each pose (u from the robot centre, z): the nodes as seen with the bumpers against the grid (bumper at its face)
function cuTarget(pose){const hx=player.hx||0.44,P=RP.cu||{},cone=CU.R.held?CU.R.held.t==='cone':CU.R.req==='cone';
  if(pose==='floor')return [hx+0.20,0.13];
  if(pose==='shelf')return [hx+0.32,CU_DSUB.top+0.17];
  if(pose==='stow')return P.type==='shoot'?[0.4,0.38]:P.type==='kit'?[0.5,0.42]:[0.25,0.42];
  if(pose==='score'){const lv=P.low?0:CU.R.level;if(lv===0)return [hx+0.22,0.2];
    const n=(cone?CU_G.cone:CU_G.cube)[lv];return [hx+(CU_G.face-n.x),n.top+(cone?0.2:0.17)];}
  return [0.3,0.4];}
// the effector in field coords
function cuEff(){const K=cuK(),[u,z]=K.fk(CU.R.q),c=Math.cos(player.th),s=Math.sin(player.th);return [player.x+u*c,player.y+u*s,(player.tz||0)+z];}
// ---- pieces ----
function cuPiece(t,x,y,z){const p={t,x,y,z:z??(t==='cone'?0.165:0.12),vx:0,vy:0,vz:0,st:'free',rot:Math.random()*TAU,mesh:null};CU.pieces.push(p);return p;}
const cuHalf=p=>p.t==='cone'?0.165:0.12;
function cuReset(){CU.pieces.length=0;CU.nodes={blue:[0,1,2].map(()=>Array(9).fill(null)),red:[0,1,2].map(()=>Array(9).fill(null))};
  for(const c of CU.cs){c.th=0;c.w=0;}
  for(const al of ['blue','red'])[0.914,2.134,3.353,4.572].forEach((y,i)=>cuPiece(i===0||i===3?'cone':'cube',cux(al,7.119),y));   // staging marks
  const P=RP.cu||{};CU.R.held=null;CU.R.q=cuK().ik(...cuTarget('stow'));CU.R.tq=CU.R.q.slice();CU.R.pose='stow';CU.R.spin=0;
  CU.R.held=cuPiece(P.cone?'cone':'cube',player.x,player.y,0.4);CU.R.held.st='held';   // preload
  CU.mob=false;CU.autoCS=0;CU.endCS=0;CU.hp={shelfT:[-9,-9],ssubT:-9};CU.shelf=[null,null];CU.res=null;cuScore();cuSyncMeshes();}
// nodes: row 0 hybrid (any piece), 1 mid, 2 high; columns 0..8 (cone, cube, cone, ...)
const cuColType=i=>i%3===1?'cube':'cone';
function cuNodeXYZ(al,row,col){const y=CU_G.col(col);if(row===0)return [cux(al,(CU_G.hyb0+CU_G.face)/2),y,0];const t=cuColType(col),n=(t==='cone'?CU_G.cone:CU_G.cube)[row];return [cux(al,n.x),y,n.top];}
function cuPlace(p,al,row,col){CU.nodes[al][row][col]=p;p.st='node';p.node=[al,row,col];p.auto=match.on&&match.phase==='auto';p.vx=p.vy=p.vz=0;
  const [x,y,z]=cuNodeXYZ(al,row,col);p.x=x;p.y=y;p.z=row===0?cuHalf(p):z+(p.t==='cone'?0.06:cuHalf(p));CU.lastScoreT=simTime;cuScore();}
/* a piece let go (or falling): onto a pole, a shelf or into a bottom-row node of either grid. Cones go on poles, cubes on
   shelves; the bottom row takes either. tol: how far off the node it may be (a placed piece: 10 cm; one falling: 6 cm) */
function cuTryNode(p,tol){for(const al of ['blue','red']){const N=CU.nodes[al];
    for(let col=0;col<9;col++){const y=CU_G.col(col);if(Math.abs(p.y-y)>0.28)continue;
      for(const row of [2,1]){if(N[row][col])continue;const t=cuColType(col);if(t!==p.t)continue;const n=(t==='cone'?CU_G.cone:CU_G.cube)[row],dx=Math.abs(p.x-cux(al,n.x)),dy=Math.abs(p.y-y);
        if(t==='cone'?Math.hypot(dx,dy)<tol&&p.z>n.top-0.04&&p.z<n.top+0.42:dx<0.2+tol-0.1&&dy<0.22+tol-0.1&&p.z>n.top+0.02&&p.z<n.top+0.4){cuPlace(p,al,row,col);return true;}}
      if(!N[0][col]&&Math.abs(p.y-y)<0.25){const x=al==='red'?L-p.x:p.x;if(x>CU_G.hyb0-0.05&&x<CU_G.face+0.03&&p.z<0.5){cuPlace(p,al,0,col);return true;}}}}
  return false;}
function cuRelease(eject){const p=CU.R.held;if(!p)return;CU.R.held=null;const [x,y,z]=cuEff(),c=Math.cos(player.th),s=Math.sin(player.th);
  Object.assign(p,{x,y,z,vx:player.vx+(eject?1.2*c:0),vy:player.vy+(eject?1.2*s:0),vz:0,st:'free'});
  if(!eject&&cuTryNode(p,0.10))return;}
// the cube shooter: a fixed arc for each row (40 degrees up, from the robot's front, low); hit the shelf from the right distance
function cuShoot(){const p=CU.R.held;if(!p)return;CU.R.held=null;const c=Math.cos(player.th),s=Math.sin(player.th),lv=Math.max(1,CU.R.level),v=lv===2?5.56:4.38,a=0.698;
  const [x,y,z]=cuEff();Object.assign(p,{x,y,z:z+0.05,vx:player.vx+v*Math.cos(a)*c,vy:player.vy+v*Math.cos(a)*s,vz:v*Math.sin(a),st:'free'});}
// pieces: gravity, the floor and charge stations, walls, the grids, robots' bumpers, each other; landing on nodes
function cuStepPieces(dt){const bots=[player];if(typeof defOn!=='undefined'&&defOn)bots.push(defender);const ST=CU.statP||(CU.statP=cuPieceStatics());
  for(const p of CU.pieces){if(p.st!=='free')continue;const r=0.12,hh=cuHalf(p);
    p.vz-=GRAV*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const z0=p.z;p.z+=p.vz*dt;
    if(p.vz<0&&p.z<1.5&&cuTryNode(p,0.07))continue;
    const g=cuH(p.x,p.y)+hh;if(p.z<=g){p.z=g;if(p.vz<-1.2)p.vz*=-0.15;else p.vz=0;const sp=Math.hypot(p.vx,p.vy),dv=4.0*dt;if(sp<=dv){p.vx=p.vy=0;}else{p.vx-=p.vx/sp*dv;p.vy-=p.vy/sp*dv;}
      if(z0>g+0.002||sp>0.05)cuTryNode(p,0.07);}
    // walls
    if(p.x<r){p.x=r;p.vx=Math.abs(p.vx)*0.3;}if(p.x>L-r){p.x=L-r;p.vx=-Math.abs(p.vx)*0.3;}if(p.y<r){p.y=r;p.vy=Math.abs(p.vy)*0.3;}if(p.y>W-r){p.y=W-r;p.vy=-Math.abs(p.vy)*0.3;}
    for(const B of ST){if(p.z-hh>B.h)continue;const cx=clamp(p.x,B.x0,B.x1),cy=clamp(p.y,B.y0,B.y1),dx=p.x-cx,dy=p.y-cy,d=Math.hypot(dx,dy);
      if(d<r){if(d>1e-6){p.x=cx+dx/d*r;p.y=cy+dy/d*r;const vn=p.vx*dx/d+p.vy*dy/d;if(vn<0){p.vx-=1.3*vn*dx/d;p.vy-=1.3*vn*dy/d;}}else{const ex=[p.x-B.x0,B.x1-p.x,p.y-B.y0,B.y1-p.y],m=Math.min(...ex),k=ex.indexOf(m);if(k===0)p.x=B.x0-r;else if(k===1)p.x=B.x1+r;else if(k===2)p.y=B.y0-r;else p.y=B.y1+r;}}}
    // robots: bumpers (up to 0.2 m) push pieces out
    for(const b of bots){if(p.z-hh>(b.tz||0)+0.2)continue;const c=Math.cos(b.th),s=Math.sin(b.th),dx=p.x-b.x,dy=p.y-b.y,lx=dx*c+dy*s,ly=-dx*s+dy*c,ox=b.hx+r-Math.abs(lx),oy=b.hy+r-Math.abs(ly);
      if(ox>0&&oy>0){let nx,ny,pen;if(ox<oy){nx=Math.sign(lx)*c;ny=Math.sign(lx)*s;pen=ox;}else{nx=-Math.sign(ly)*s;ny=Math.sign(ly)*c;pen=oy;}
        p.x+=nx*pen;p.y+=ny*pen;const bvx=b.vx-(b.w||0)*dy,bvy=b.vy+(b.w||0)*dx,rel=(p.vx-bvx)*nx+(p.vy-bvy)*ny;if(rel<0){p.vx-=rel*nx*1.1;p.vy-=rel*ny*1.1;}}}}
  // pieces against each other (on the floor)
  const F=CU.pieces.filter(p=>p.st==='free');for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],q=F[j],dx=a.x-q.x,dy=a.y-q.y,d=Math.hypot(dx,dy);
    if(d<0.22&&d>1e-6&&Math.abs(a.z-q.z)<0.25){const k=(0.22-d)/2/d;a.x+=dx*k;a.y+=dy*k;q.x-=dx*k;q.y-=dy*k;}}}
// where pieces meet the field (grid structure behind the bottom row, the substations' fronts, the barrier): boxes with a height
function cuPieceStatics(){const out=[];for(const al of ['blue','red']){const bx=(x0,x1,y0,y1,h)=>{const a=cux(al,x0),b=cux(al,x1);out.push({x0:Math.min(a,b),x1:Math.max(a,b),y0,y1,h});};
    bx(0,0.25,0,CU_G.len,1.25);bx(0.25,CU_G.hyb0,0,CU_G.len,0.18);bx(CU_G.face,3.362,5.47,5.5,0.311);bx(L-CU_DSUB.d,L,CU_DSUB.y0,CU_DSUB.y1,CU_DSUB.top);   // the grid's back wall (tall), its low base (open above, under the shelves), the barrier, the double substation
    for(let i=0;i<=9;i++){const y=i===0?0:i===9?CU_G.len:(CU_G.col(i-1)+CU_G.col(i))/2;bx(CU_G.hyb0,CU_G.face,y-0.01,y+0.01,0.127);}   // the bottom row's dividers
    for(const s of [-1,1])bx(CU_CS.cx-CU_CS.hd,CU_CS.cx+CU_CS.hd,CU_CS.cy+s*CU_CS.hw-0.02,CU_CS.cy+s*CU_CS.hw+0.02,0.4);}
  return out;}
// ---- the robot's mechanism, 50 Hz: poses from the controls, joints toward them at their rates, intake and placing ----
function cuStep(dt){const P=RP.cu;if(!P)return;const R=CU.R,K=cuK(),on=robotsEnabled();
  let pose='stow';if(on){if(RS.want&&!R.held)pose=cuNearShelf()&&P.type!=='shoot'&&!P.low?'shelf':'floor';/* the low robots take pieces off the floor (the chute drops them there) */else if(RS.shoot&&R.held&&P.type!=='shoot')pose='score';}
  if(RS.retract)pose='stow';R.pose=pose;R.tq=K.ik(...cuTarget(pose));
  for(let i=0;i<2;i++){const d=R.tq[i]-R.q[i],m=K.rate[i]*dt;R.q[i]+=clamp(d,-m,m);}
  const [ex,ey,ez]=cuEff();
  // intake: a piece within reach of the claw (on the floor, or on the substation shelf) is taken
  if(on&&RS.want&&!R.held){const reach=pose==='floor'?0.26:0.3;let best=null,bd=reach;
    for(const p of CU.pieces){if(p.st!=='free'&&p.st!=='shelf')continue;if(p.t==='cone'&&!P.cone)continue;const d=Math.hypot(p.x-ex,p.y-ey,(p.z-ez)*0.6);if(d<bd){bd=d;best=p;}}
    if(best&&Math.hypot(R.tq[0]-R.q[0],R.tq[1]-R.q[1])<0.25){if(best.st==='shelf')CU.hp.shelfT[best.slot]=simTime;best.st='held';R.held=best;}}
  // placing: let go of Shoot (or Eject drops it where it is)
  if(R.held&&on){if(P.type==='shoot'){if(RS.shoot){R.spin=Math.min(1,R.spin+dt/0.5);}else{if(R.shootHeld&&R.spin>0.95)cuShoot();R.spin=Math.max(0,R.spin-dt);}}
    else if(R.shootHeld&&!RS.shoot)cuRelease(false);
    if(RS.eject&&R.held)cuRelease(true);}
  R.shootHeld=RS.shoot;
  // mobility: in auto, the whole robot out of the community
  if(match.on&&match.phase==='auto'&&!CU.mob){const al=ownAl(),c=Math.cos(player.th),s=Math.sin(player.th);let out=true;
    for(const [u,v] of [[player.hx,player.hy],[player.hx,-player.hy],[-player.hx,player.hy],[-player.hx,-player.hy]])if(cuInComm(al,player.x+u*c-v*s,player.y+u*s+v*c))out=false;if(out){CU.mob=true;cuScore();}}
  cuCSStep(dt);cuHP();if(simTime-(CU.scoreT||0)>0.25){CU.scoreT=simTime;cuScore();}}
// human players: a piece of the kind asked for on each double substation shelf slot (back 1.5 s after it is taken), and one
// down the single substation chute when this robot is near it and the chute is clear
function cuHP(){const al=ownAl(),wx=al==='blue'?L-0.2:0.2;CU.shelf=CU.shelf||[null,null];
  for(let k=0;k<2;k++){let p=CU.shelf[k];if(p&&p.st!=='shelf')p=CU.shelf[k]=null;
    if(p&&p.t!==CU.R.req){CU.pieces.splice(CU.pieces.indexOf(p),1);p=CU.shelf[k]=null;}
    if(!p&&simTime-CU.hp.shelfT[k]>1.5){p=cuPiece(CU.R.req,wx,CU_DSUB.slots[k],CU_DSUB.top+(CU.R.req==='cone'?0.165:0.12));p.st='shelf';p.slot=k;CU.shelf[k]=p;}}
  const sx=cux(al==='blue'?'red':'blue',CU_SSUB.x);
  if(Math.hypot(player.x-sx,player.y-W)<2.2&&simTime-CU.hp.ssubT>2.5&&!CU.pieces.some(p=>p.st==='free'&&Math.hypot(p.x-sx,p.y-(W-0.5))<0.8)){
    if(CU.R.req==='cone'&&!(RP.cu||{}).cone)return;const p=cuPiece(CU.R.req,sx,W-0.18,0.75);p.vy=-1.3;CU.hp.ssubT=simTime;}}
function cuNearShelf(){const al=ownAl(),wx=al==='blue'?L:0;return Math.abs(player.x-wx)<1.6&&player.y>CU_DSUB.y0-0.3;}
// ---- charge station: a seesaw on a damped hinge. It turns (at up to 26 deg/s) toward the angle the robots' weight sets:
// level with them centred over the pivot, the full 15 degrees with their centre 20 cm or more off it. Engaging takes a
// driver centring the robot within about 3 cm (2.5 degrees), as balancing did in 2023 ----
function cuOnPlatform(c,b){return Math.abs(b.y-CU_CS.cy)<CU_CS.hw&&Math.abs(b.x-cuCSx(c))<CU_CS.hd&&(b.tz||0)>0.04;}
function cuCSStep(dt){const bots=[player];if(typeof defOn!=='undefined'&&defOn)bots.push(defender);
  for(const c of CU.cs){let m=0,mo=0;for(const b of bots)if(cuOnPlatform(c,b)){const mm=b.m||RP.mass||56;m+=mm;mo+=mm*clamp(b.x-cuCSx(c),-CU_CS.pd,CU_CS.pd);}
    const teq=m?-CU_CS.max*clamp(mo/m/0.2,-1,1):c.th;   // empty, it stays where it is
    c.w=clamp((teq-c.th)*4,-0.45,0.45);c.th=clamp(c.th+c.w*dt,-CU_CS.max,CU_CS.max);}}
// docked: the robot on its own charge station and off the carpet; engaged: docked with the platform level (within 2.5 deg)
function cuDock(){const al=ownAl(),c=CU.cs.find(q=>q.al===al),b=player;if(!cuOnPlatform(c,b)&&!(Math.abs(b.x-cuCSx(c))<CU_CS.hd&&Math.abs(b.y-CU_CS.cy)<CU_CS.hw))return 0;
  const co=Math.cos(b.th),si=Math.sin(b.th),fx=(b.frameHX||b.hx-0.08)-0.05,fy=(b.frameHY||b.hy-0.08)-0.05;
  for(const [u,v] of [[fx,fy],[fx,-fy],[-fx,fy],[-fx,-fy]])if(cuH(b.x+u*co-v*si,b.y+u*si+v*co)<0.01)return 0;
  return Math.abs(c.th)<2.5*Math.PI/180?2:1;}
function cuScore(){const al=ownAl(),N=CU.nodes[al];if(!N)return;let pts=0,links=0;const B={auto:0,tele:0,links:0,mob:0,cs:0,park:0};
  for(let row=0;row<3;row++){for(let col=0;col<9;col++){const p=N[row][col];if(!p)continue;const v=p.auto?CU_PTS.auto[row]:CU_PTS.tele[row];pts+=v;if(p.auto)B.auto+=v;else B.tele+=v;}
    for(let col=0;col<=6;){if(N[row][col]&&N[row][col+1]&&N[row][col+2]){links++;col+=3;}else col++;}}
  B.links=links*CU_PTS.link;B.mob=CU.mob?CU_PTS.mob:0;B.cs=CU.autoCS+CU.endCS;B.park=0;
  const tot=pts+B.links+B.mob+B.cs;CU.B=B;GAME.score[al]=tot;GAME.score[al==='blue'?'red':'blue']=0;return tot;}
// match: 15 s auto, 2 s pause, 2:15 teleop (endgame the last 30 s); the charge station is scored as auto ends and as the match ends
function cuMatchTick(dt){if(match.phase==='auto'){if(match.t<=0){const d=cuDock();CU.autoCS=d===2?CU_PTS.autoEng:d===1?CU_PTS.autoDock:0;cuScore();
      match.phase='delay';match.t=2;matchSnd(['a_end']);if(d)toast(d===2?'Engaged in auto: 12 points':'Docked in auto: 8 points');}}
  else if(match.phase==='delay'){if(match.t<=0){match.phase='teleop';match.t=135;matchSnd(['a_resume']);}}
  else if(match.phase==='teleop'){if(match.t<=30&&!CU.endWarn){CU.endWarn=true;matchSnd(['a_warning']);}
    if(match.t<=0){match.t=0;const d=cuDock(),al=ownAl();CU.endCS=d===2?CU_PTS.eng:d===1?CU_PTS.dock:cuInComm(al,player.x,player.y)?CU_PTS.park:0;cuScore();
      match.phase='post';match.post=3;matchSnd(['a_end']);}}
  else if(match.phase==='post'){match.post-=dt;if(match.post<=0){match.over=true;match.phase='over';matchSnd(['a_result']);cuResults();}}}
function cuMatchStart(){match.t=15;match.phase='auto';CU.endWarn=false;cuReset();}
function cuPhaseLabel(){if(!match.on)return '';if(match.over)return 'Match over';return match.phase==='auto'?'Auto':match.phase==='delay'?'Auto over':match.phase==='post'?'Match over':match.t<=30?'Endgame':'Teleop';}
function cuResults(){const B=CU.B||{},al=ownAl(),tot=GAME.score[al];const pieces=CU.nodes[al].flat().filter(Boolean).length;
  const el=document.getElementById('cuRes')||Object.assign(document.createElement('div'),{id:'cuRes'});document.body.appendChild(el);
  el.innerHTML=`<h3>Match over · ${tot} points</h3><table><tr><td>Auto pieces</td><td>${B.auto||0}</td></tr><tr><td>Teleop pieces</td><td>${B.tele||0}</td></tr><tr><td>Links</td><td>${B.links||0}</td></tr><tr><td>Mobility</td><td>${B.mob||0}</td></tr><tr><td>Charge station</td><td>${B.cs||0}</td></tr></table><p>${pieces} pieces scored.</p><button class="mbtn" id="cuResX">Close</button>`;
  el.hidden=false;document.getElementById('cuResX').onclick=()=>{el.hidden=true;};}
// ---- controls: 1 / 2 / 3 pick the row, T asks the human player for a cone or a cube; D-pad up/down, left (cone), right (cube) ----
function cuLevel(d,abs){const P=RP.cu||{};if(P.low){CU.R.level=0;return;}CU.R.level=abs!=null?abs:clamp(CU.R.level+d,P.type==='shoot'?1:0,2);cuHud();}
function cuReq(t){if(t==='cone'&&!(RP.cu||{}).cone){toast('This robot takes cubes only');t='cube';}CU.R.req=t;cuHud();}
if(CU_ON)addEventListener('keydown',e=>{if(typeof menuOpen!=='undefined'&&menuOpen||e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(e.code==='Digit1')cuLevel(0,0);else if(e.code==='Digit2')cuLevel(0,1);else if(e.code==='Digit3')cuLevel(0,2);else if(e.code==='KeyT')cuReq(CU.R.req==='cone'?'cube':'cone');});
function cuPad(pe){if(pe('view'))cuLevel(1);if(pe('seed'))cuLevel(-1);if(pe('stationL'))cuReq('cone');if(pe('stationR'))cuReq('cube');}
const CU_ROW=['Bottom','Middle','Top'];
function cuHud(){const el=document.getElementById('cuHud');if(!el)return;const R=CU.R,P=RP.cu||{};
  const k=`${R.level}|${R.req}|${R.held?R.held.t:''}|${R.pose}|${(R.spin*10)|0}`;if(el.dataset.k===k)return;el.dataset.k=k;
  el.innerHTML=`<b>${P.low?'Bottom row only':CU_ROW[R.level]+' row'}</b><span>${R.held?'Holding a '+R.held.t:'Empty'}${P.type==='shoot'&&R.held?' · '+(R.spin>0.95?'ready':'spinning up'):''}</span><span>Human player: ${R.req}</span><small>1 2 3 row · T cone/cube · Space place · Shift intake</small>`;}
function cuInfoHTML(){const B=CU.B||{},R=CU.R;return `<h2>Free drive · CHARGED UP</h2><p>${esc(RP.name||'')}</p><div class="rows"><span>Holding</span><span>${R.held?R.held.t:'nothing'}</span><span>Row</span><span>${(RP.cu||{}).low?'Bottom':CU_ROW[R.level]}</span><span>Score</span><span>${GAME.score[ownAl()]} (links ${B.links||0})</span><span>Charge station</span><span>${['off','docked','engaged'][cuDock()]}</span></div>`;}
// ---- drawing ----
function cuMat(c,o){const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:0.6},o||{}));return m;}
function cuBuildField(){const g=new THREE.Group();g.name='cu23Field';scene.add(g);const MG=cuMat(0x8a9198,{metalness:0.5,roughness:0.45}),MD=cuMat(0x3a3f44,{metalness:0.4}),MP=cuMat(0x2b2f33),MT=cuMat(0xe8e8e8);
  const box=(x0,x1,y0,y1,z0,z1,m,par)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1-x0),z1-z0,Math.abs(y1-y0)),m);b.position.copy(fp((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));b.castShadow=b.receiveShadow=true;(par||g).add(b);return b;};
  const tp=(x0,y0,x1,y1,c)=>addMesh(new THREE.PlaneGeometry(Math.hypot(x1-x0,y1-y0),0.05).rotateX(-Math.PI/2),cuMat(c),fp((x0+x1)/2,(y0+y1)/2,0.003),Math.atan2(y1-y0,x1-x0),g,false,true);
  const gm=new THREE.Group();gm.name='cu23Moving';scene.add(gm);   // the charge station platforms and ramps move; the rest is merged below
  for(const al of ['blue','red']){const X=x=>cux(al,x),AM=al==='blue'?M.blue:M.red,AC=al==='blue'?0x2a5bd7:0xd6323c;
    // community and loading zone tape
    for(let i=0;i<CU_COMM.length;i++){const a=CU_COMM[i],b=CU_COMM[(i+1)%CU_COMM.length];if(a[0]===0&&b[0]===0)continue;tp(X(a[0]),a[1]+(a[1]===0?0.03:0),X(b[0]),b[1]+(b[1]===0?0.03:0),AC);}
    tp(X(L-3.36),W-2.515,X(L-3.36),W-1.283,AC);tp(X(L-3.36),W-1.283,X(L-6.71),W-1.283,AC);tp(X(L-6.71),W-1.283,X(L-6.71),W-0.03,AC);tp(X(L-3.36),W-2.515,X(L),W-2.515,AC);
    // grid: the bottom row's floor and dividers, the structure, shelves and poles
    box(X(CU_G.hyb0),X(CU_G.face),0,CU_G.len,0,0.02,MD);
    for(let i=0;i<=9;i++){const y=i===0?0.01:i===9?CU_G.len-0.01:(CU_G.col(i-1)+CU_G.col(i))/2;box(X(CU_G.hyb0),X(CU_G.face),y-0.01,y+0.01,0,0.127,MG);}
    box(X(0),X(0.25),0,CU_G.len,0,1.25,MD);box(X(0.25),X(CU_G.hyb0),0,CU_G.len,0,0.18,MD);box(X(CU_G.face-0.02),X(CU_G.face),0,CU_G.len,0.02,0.07,AM);
    for(let i=0;i<9;i++){const y=CU_G.col(i);
      if(cuColType(i)==='cube'){for(const row of [1,2]){const n=CU_G.cube[row];box(X(n.x-0.215),X(n.x+0.215),y-0.232,y+0.232,n.top-0.03,n.top,MG);box(X(n.x-0.215),X(n.x+0.215),y-0.232,y-0.22,n.top,n.top+0.076,MG);box(X(n.x-0.215),X(n.x+0.215),y+0.22,y+0.232,n.top,n.top+0.076,MG);
          box(X(n.x-0.215),X(n.x-0.2),y-0.232,y+0.232,0,n.top,MD);}}
      else for(const row of [1,2]){const n=CU_G.cone[row],m=new THREE.Mesh(new THREE.CylinderGeometry(0.021,0.021,n.top,12),MG);m.position.copy(fp(X(n.x),y,n.top/2));m.castShadow=true;g.add(m);
        const k=new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.026,0.05,12),AM);k.position.copy(fp(X(n.x),y,n.top-0.025));g.add(k);}}
    for(const [k,i] of [[0,1],[1,4],[2,7]]){const id=al==='blue'?6+k:3-k,t=new THREE.Mesh(new THREE.PlaneGeometry(0.2,0.2),new THREE.MeshBasicMaterial({map:tagTex(id)}));t.position.copy(fp(X(CU_G.face+0.001),CU_G.col(i),0.46));t.rotation.y=al==='blue'?Math.PI/2:-Math.PI/2;g.add(t);}
    // barrier and cable protector
    box(X(CU_G.face),X(3.362),5.486-0.006,5.486+0.006,0,0.311,M.poly);box(X(CU_G.face),X(3.362),5.486-0.02,5.486+0.02,0.29,0.311,AM);
    box(X(CU_CS.cx-0.089),X(CU_CS.cx+0.089),0,CU_CS.cy-CU_CS.hw,0,0.022,MP);
    // the other alliance's double substation on this wall, and its single substation chute
    const ox=al==='blue'?'red':'blue',OX=x=>cux(ox,L-x),OM=ox==='blue'?M.blue:M.red;
    box(OX(0),OX(CU_DSUB.d),CU_DSUB.y0,CU_DSUB.y1,0,CU_DSUB.top,M.diamond);box(OX(CU_DSUB.d-0.03),OX(CU_DSUB.d),CU_DSUB.y0,CU_DSUB.y1,CU_DSUB.top-0.06,CU_DSUB.top,OM);
    {const id=ox==='blue'?4:5,t=new THREE.Mesh(new THREE.PlaneGeometry(0.2,0.2),new THREE.MeshBasicMaterial({map:tagTex(id)}));t.position.copy(fp(OX(CU_DSUB.d+0.001),(CU_DSUB.y0+CU_DSUB.y1)/2,0.6));t.rotation.y=ox==='blue'?-Math.PI/2:Math.PI/2;g.add(t);}
    {const sx=cux(al,CU_SSUB.x);box(sx-CU_SSUB.w/2,sx+CU_SSUB.w/2,W-0.04,W+0.1,0.69,0.75,MG);box(sx-CU_SSUB.w/2,sx+CU_SSUB.w/2,W,W+0.25,0.75,1.15,OM);}}
  // charge stations: base, the platform and its ramps (they tip with it), the guards on the short sides
  CU.csMesh=CU.cs.map(c=>{const cx=cuCSx(c),AM=c.al==='blue'?M.blue:M.red;box(cx-CU_CS.hd,cx+CU_CS.hd,CU_CS.cy-CU_CS.hw,CU_CS.cy+CU_CS.hw,0,0.01,MP);
    for(const s of [-1,1]){box(cx-CU_CS.hd,cx+CU_CS.hd,CU_CS.cy+s*CU_CS.hw-0.02,CU_CS.cy+s*CU_CS.hw+0.02,0,0.18,MG);box(cx-0.08,cx+0.08,CU_CS.cy+s*CU_CS.hw-0.04,CU_CS.cy+s*CU_CS.hw+0.04,0,CU_CS.top+0.15,AM);}
    const plat=new THREE.Group();plat.position.copy(fp(cx,CU_CS.cy,CU_CS.top));gm.add(plat);
    const top=new THREE.Mesh(new THREE.BoxGeometry(2*CU_CS.pd,0.03,2*CU_CS.hw-0.06),M.diamond);top.position.y=-0.015;top.castShadow=top.receiveShadow=true;plat.add(top);
    const edge=new THREE.Mesh(new THREE.BoxGeometry(2*CU_CS.pd,0.02,0.05),AM);for(const s of [-1,1]){const e=edge.clone();e.position.set(0,0.0,s*(CU_CS.hw-0.05));plat.add(e);}
    const ramps=[-1,1].map(s=>{const r=new THREE.Mesh(new THREE.BoxGeometry(CU_CS.hd-CU_CS.pd+0.02,0.025,2*CU_CS.hw-0.06),MP);r.castShadow=r.receiveShadow=true;gm.add(r);return r;});
    return {plat,ramps};});
  mergeStatic(g);cuSyncCS();return g;}   // one draw per material for the fixed field parts
function cuSyncCS(){if(!CU.csMesh)return;CU.cs.forEach((c,i)=>{const m=CU.csMesh[i],cx=cuCSx(c),t=Math.tan(c.th);m.plat.rotation.z=c.th;
  m.ramps.forEach((r,k)=>{const s=k?1:-1,e=CU_CS.top+s*CU_CS.pd*t,x0=cx+s*CU_CS.pd,x1=cx+s*CU_CS.hd;r.position.copy(fp((x0+x1)/2,CU_CS.cy,e/2));r.rotation.z=Math.atan2(s>0?-e:e,CU_CS.hd-CU_CS.pd);});});}
// pieces: cones (orange-yellow, 33 cm) and cubes (purple, 24 cm)
const CU_PG={cone:null,cube:null};
function cuPieceMesh(t){if(!CU_PG.cone){CU_PG.cone=new THREE.ConeGeometry(0.105,0.33,20);CU_PG.cube=new THREE.BoxGeometry(0.24,0.24,0.24);CU_PG.cm=cuMat(0xf7d21b,{roughness:0.5});CU_PG.bm=cuMat(0x7a3fd6,{roughness:0.85});linearize({traverse:f=>{f({material:CU_PG.cm});f({material:CU_PG.bm});}});}
  const m=new THREE.Mesh(t==='cone'?CU_PG.cone:CU_PG.cube,t==='cone'?CU_PG.cm:CU_PG.bm);m.castShadow=true;scene.add(m);return m;}
function cuSyncMeshes(){for(const p of CU.pieces)if(!p.mesh)p.mesh=cuPieceMesh(p.t);
  for(const o of CU.dead||[])scene.remove(o);CU.dead=[];
  const live=new Set(CU.pieces.map(p=>p.mesh));for(const m of CU.allMeshes||[])if(!live.has(m))scene.remove(m);CU.allMeshes=CU.pieces.map(p=>p.mesh);}
// the robot's mechanism: built on the robot's mesh (x forward, y up, z right), posed every frame
function cuAttach(mesh){const P=RP.cu;if(!P||!mesh)return;const g=new THREE.Group();g.name='cu23Mech';mesh.add(g);const MA=cuMat(0xb9c0c6,{metalness:0.7,roughness:0.35}),MK=cuMat(0x24272a),MO=cuMat(0xff7a1a);
  const bx=(par,sx,sy,sz,x,y,z,m)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m||MA);b.position.set(x,y,z);b.castShadow=true;par.add(b);return b;};
  const claw=new THREE.Group();g.add(claw);bx(claw,0.16,0.03,0.26,0,-0.13,0,MK);bx(claw,0.16,0.03,0.26,0,0.13,0,MK);bx(claw,0.03,0.29,0.26,-0.08,0,0,MO);
  const U={g,claw,type:P.type};
  if(P.type==='elev'){const K=CU_K.elev,rail=new THREE.Group();rail.position.set(K.u0,K.z0,0);rail.rotation.z=K.a;g.add(rail);for(const z of [-0.17,0.17])bx(rail,0.95,0.05,0.04,0.475,0,z);   // two stages: the inner one rides half the carriage's travel
    U.stage=new THREE.Group();rail.add(U.stage);for(const z of [-0.13,0.13])bx(U.stage,0.95,0.04,0.035,0.475,0.03,z);
    U.car=new THREE.Group();rail.add(U.car);bx(U.car,0.18,0.08,0.3,0.09,0.06,0,MO);U.ext=bx(g,0.6,0.04,0.06,0,0,0,MA);}
  else if(P.type==='tele'){const K=CU_K.tele;bx(g,0.08,K.z0,0.3,K.u0,K.z0/2,0);U.arm=new THREE.Group();U.arm.position.set(K.u0,K.z0,0);g.add(U.arm);U.outer=bx(U.arm,0.7,0.08,0.08,0.35,0,0,MA);U.mid=bx(U.arm,0.7,0.065,0.065,0.35,0,0,MA);U.inner=bx(U.arm,0.7,0.05,0.05,0.35,0,0,MO);}   // three nested tubes
  else if(P.type==='dj'){const K=CU_K.dj;bx(g,0.1,K.z0,0.34,K.u0,K.z0/2,0);U.a1=new THREE.Group();U.a1.position.set(K.u0,K.z0,0);g.add(U.a1);bx(U.a1,K.l1,0.07,0.07,K.l1/2,0,0.1,MA);bx(U.a1,K.l1,0.07,0.07,K.l1/2,0,-0.1,MA);
    U.a2=new THREE.Group();U.a1.add(U.a2);U.a2.position.set(K.l1,0,0);bx(U.a2,K.l2,0.07,0.07,K.l2/2,0,0,MO);}
  else if(P.type==='shoot'){bx(g,0.32,0.3,0.5,0.05,0.27,0,MK);for(const y of [0.12,0.26]){const r=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.6,16),MO);r.rotation.x=Math.PI/2;r.position.set(0.42,y,0);g.add(r);}}
  else if(P.type==='kit'){const K=CU_K.kit;bx(g,0.06,K.z0,0.06,K.u0,K.z0/2,0);U.arm=new THREE.Group();U.arm.position.set(K.u0,K.z0,0);g.add(U.arm);bx(U.arm,K.l,0.05,0.05,K.l/2,0,0,MO);}
  linearize(g);mesh.userData.cu=U;}
function cuDraw(){if(!CU_ON)return;cuSyncCS();cuSyncMeshes();const R=CU.R,K=cuK(),U=playerMesh&&playerMesh.userData.cu,q=R.q;
  if(U){const [u,z]=K.fk(q);U.claw.position.set(u,z,0);
    if(U.type==='elev'){U.stage.position.x=q[0]/2;U.car.position.x=q[0];const cz=K.z0+q[0]*Math.sin(K.a),cu=K.u0+q[0]*Math.cos(K.a);U.ext.position.set((cu+u)/2,cz,0);U.ext.scale.x=Math.max(0.1,(u-cu)/0.6);}
    else if(U.type==='tele'){U.arm.rotation.z=q[0];U.inner.position.x=q[1]-0.35;U.mid.position.x=Math.max(0.35,(q[1]-0.35+0.35)/2);}
    else if(U.type==='dj'){U.a1.rotation.z=q[0];U.a2.rotation.z=q[1];}
    else if(U.type==='kit')U.arm.rotation.z=q[0];}
  for(const p of CU.pieces){const m=p.mesh;if(!m)continue;let x=p.x,y=p.y,z=p.z;if(p===R.held){[x,y,z]=cuEff();}m.position.copy(fp(x,y,z));m.rotation.set(0,p.rot,0);}
  cuHud();}
const CU23={on:CU_ON,h:cuH,nearCS:cuNearCS,statics:cuStatics,reset:cuReset,step:cuStep,stepPieces:cuStepPieces,matchTick:cuMatchTick,matchStart:cuMatchStart,phaseLabel:cuPhaseLabel,
  buildField:cuBuildField,attach:cuAttach,draw:cuDraw,pad:cuPad,level:cuLevel,req:cuReq,dock:cuDock,score:cuScore,infoHTML:cuInfoHTML,results:cuResults,eff:cuEff,target:cuTarget,
  tryNode:cuTryNode,nodeXYZ:cuNodeXYZ,state:CU,K:CU_K,G:CU_G,CS:CU_CS,info:CU_INFO,robots:CU_ROBOTS};
window.CU23=CU23;
/* the start pose: in front of the grid at the driver station picked (station 1 by the loading zone), facing it */
function cuSpawn(b,red){b.x=cux(S.alliance,CU_G.face+(b.hx||0.44)+0.25);b.y=CU_G.col([7,4,1][(S.station||2)-1]);b.th=red?0:Math.PI;}
/* the page pieces this game adds: its HUD panel (cuHud) and the results card (cuResults) */
function cuMenuSetup(){const h=document.createElement('div');h.id='cuHud';document.body.appendChild(h);
  const st=document.createElement('style');st.textContent='#cuHud{position:fixed;left:16px;bottom:96px;z-index:5;background:rgba(14,18,22,.82);color:#eef;border-radius:10px;padding:8px 12px;font:13px/1.35 system-ui,sans-serif;display:flex;flex-direction:column;gap:2px;pointer-events:none;max-width:260px}#cuHud b{font-size:15px;color:#f7d21b}#cuHud small{opacity:.7}body.menu-on #cuHud{display:none}#cuRes{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;background:#151a1f;color:#eef;border-radius:14px;padding:18px 22px;font:15px/1.5 system-ui,sans-serif;min-width:260px;box-shadow:0 10px 40px rgba(0,0,0,.5)}#cuRes table{width:100%}#cuRes td:last-child{text-align:right;font-weight:600}';
  document.head.appendChild(st);}
registerGame({id:'cu23',title:'2023 CHARGED UP',short:'2023 Charged Up',robots:CU_ROBOTS,info:CU_INFO,defaultRobot:'cuElev',
  blockedScreens:['online','multi','multiplayer','drills','autos','replays','rimport'],
  blockedMsg:'2023 CHARGED UP is singleplayer practice. Switch the Game to 2026 REBUILT for this.',
  matchLabel:'Practice match · 2:30',
  startNote:'<b>2023 CHARGED UP.</b> You start in front of your grid, at the station you pick. Auto is 15 s, then 2:15 of teleop.<br><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick the row, <kbd>T</kbd> asks the human player for a cone or a cube, Space places, Shift takes a piece in.',
  padTakes:['seed','view','stationL','stationR','retract'],
  height:cuH,terrainNear:cuNearCS,statics:cuStatics,buildField:cuBuildField,
  spawn:cuSpawn,reset:cuReset,step:cuStep,stepFast:cuStepPieces,
  matchStart:cuMatchStart,matchTick:cuMatchTick,phaseLabel:cuPhaseLabel,boardLabel:()=>match.on?cuPhaseLabel().toUpperCase():'CHARGED UP',
  infoHTML:cuInfoHTML,pad:cuPad,menuSetup:cuMenuSetup,attach:cuAttach,draw:cuDraw});
