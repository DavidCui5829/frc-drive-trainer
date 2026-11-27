/* =========================================================================
   REEFSCAPE robot drawing. A robot with its CAD model (robots.js model: r2910_25 / r9128_25, built by
   pipeline/build_reef_robot.mjs) is drawn from that model: its joint nodes (2910: arm > st1 > st2 > wrist; 9128: st1 >
   car > arm, and the four-bar intake, bicep and forearm) are posed from the joints with the CAD's own pivots, so the
   drawn gripper is where the profile's kinematics (kin) put the held piece. Without the model (it did not load), the
   placeholder below: boxes on the MK5n base.
   Placeholder (M3): a placeholder arm on the MK5n base for a robot with a superstructure. Boxes only, posed
   from the joints (forward kinematics, drawing only: scoring uses the hold poses in superstructure.js). Each part has a
   role (elevator-stage x2, arm-pivot, wrist, end-effector, climber) so CAD parts with the same roles can replace the boxes.
   Built lazily on the robot mesh (again after rebuildRobots makes a new mesh). The climb lift raises the whole robot.
   Two layouts: 2910's arm with stages telescoping along it, and (draw.kind 'elevator', 9128) a vertical cascade elevator
   with the arm on its carriage and a four-bar ground intake at the front, posed with the CAD's kinematics.
   ========================================================================= */
function reefBuildArm(mesh,pr){if(pr.draw.kind==='elevator')return reefBuildElev(mesh,pr);const D=pr.draw,G=new THREE.Group(),
    mA=new THREE.MeshStandardMaterial({color:0x8b96a3,roughness:0.55,metalness:0.35}),mS=new THREE.MeshStandardMaterial({color:0xb7c0ca,roughness:0.5,metalness:0.4}),
    mE=new THREE.MeshStandardMaterial({color:0xe1b041,roughness:0.6,metalness:0.1}),mC=new THREE.MeshStandardMaterial({color:0x3a4048,roughness:0.7,metalness:0.3});
  const box=(sx,sy,sz,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x||0,y||0,z||0);o.castShadow=true;return o;};
  G.userData.role='reef-superstructure';
  const piv=new THREE.Group();piv.userData.role='arm-pivot';piv.position.set(D.pivot[0],D.pivot[1],0);G.add(piv);
  piv.add(box(0.12,0.12,0.16,mC,0,0,0));                                          // pivot block
  piv.add(box(D.armBase,0.09,0.12,mA,D.armBase/2,0,0));                           // fixed arm section
  const st=[];for(let i=0;i<2;i++){const s=new THREE.Group();s.userData.role='elevator-stage';const L0=D.armBase*0.85-i*0.04;
    s.add(box(L0,0.075-i*0.012,0.10-i*0.014,mS,L0/2+D.armBase*0.15,0,0));piv.add(s);st.push(s);}
  const wr=new THREE.Group();wr.userData.role='wrist';piv.add(wr);wr.add(box(0.07,0.07,0.14,mC,0,0,0));
  const ee=new THREE.Group();ee.userData.role='end-effector';ee.position.set(D.wrist,0,0);wr.add(ee);ee.add(box(D.wrist+0.06,0.10,0.26,mE,-D.wrist/2+0.03,0,0));
  const cl=new THREE.Group();cl.userData.role='climber';G.add(cl);cl.add(box(0.06,0.06,0.30,mC,0,0,0));
  mesh.add(G);return mesh.userData.reefSS={G,piv,st,wr,ee,cl};}
// 9128: robot frame (x forward, y left, z up) -> mesh (x, z up as y, -y as z). Stage 0 is fixed, stage 1 rises half the
// carriage travel, the carriage the whole of it; the arm pivots on the carriage; the intake turns about its pin D.
function reefBuildElev(mesh,pr){const D=pr.draw,G=new THREE.Group(),
    mA=new THREE.MeshStandardMaterial({color:0x8b96a3,roughness:0.55,metalness:0.35}),mS=new THREE.MeshStandardMaterial({color:0xb7c0ca,roughness:0.5,metalness:0.4}),
    mE=new THREE.MeshStandardMaterial({color:0xe1b041,roughness:0.6,metalness:0.1}),mC=new THREE.MeshStandardMaterial({color:0x3a4048,roughness:0.7,metalness:0.3});
  const box=(sx,sy,sz,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x||0,y||0,z||0);o.castShadow=true;return o;};
  G.userData.role='reef-superstructure';const zL=-D.postY,h0=D.stage0[1]-D.stage0[0];
  const s0=new THREE.Group();s0.userData.role='elevator-stage-0';G.add(s0);s0.add(box(0.05,h0,0.05,mS,0.06,D.stage0[0]+h0/2,zL),box(0.05,h0,0.05,mS,-0.06,D.stage0[0]+h0/2,zL));
  const st=[];for(let i=0;i<2;i++){const s=new THREE.Group();s.userData.role=i?'carriage':'elevator-stage';G.add(s);st.push(s);}
  st[0].add(box(0.04,h0-0.04,0.04,mA,0.035,D.stage0[0]+0.02+(h0-0.04)/2,zL+0.04),box(0.04,h0-0.04,0.04,mA,-0.035,D.stage0[0]+0.02+(h0-0.04)/2,zL+0.04));
  st[1].add(box(0.10,0.16,0.04,mC,0,D.pivotZ,zL+0.08),box(0.06,0.06,D.postY+0.04,mC,0,D.pivotZ,zL/2+0.04));   // carriage plate and the cross shaft to the arm
  const piv=new THREE.Group();piv.userData.role='arm-pivot';piv.position.set(0,D.pivotZ,0);st[1].add(piv);
  piv.add(box(0.10,0.10,0.12,mC,0,0,0),box(D.arm,0.06,0.08,mA,D.arm/2,0,0));
  const ee=new THREE.Group();ee.userData.role='end-effector';ee.position.set(D.seat,0,0);piv.add(ee);ee.add(box(0.16,0.10,0.22,mE,0.01,0,0));
  const ik=new THREE.Group();ik.userData.role='intake';ik.position.set(D.intakeD[0],D.intakeD[1],0);G.add(ik);
  ik.add(box(D.intakeLen,0.05,0.62,mE,D.intakeLen/2-0.02,-0.04,0),box(0.05,0.05,0.62,mC,D.intakeLen-0.04,-0.06,0));
  mesh.add(G);return mesh.userData.reefSS={G,piv,st,ee,ik,wr:null,cl:null,elev:true};}
/* ---------------- the CAD model ---------------- */
// 9128's white SRPP plates (pipeline material 'srpp'): luq's twill texture (assets/srpp_30in.webp, the full image = 30 in =
// 0.762 m), repeat-wrapped and mipmapped, one shared material; UVs are box-projected from the mesh's own frame (metres /
// 0.762 on the two axes across each face's main normal). Without the asset the plates are drawn dark grey.
const REEF_SRPP_TILE=0.762;let REEF_SRPP=null;
function reefSrppMat(o){const g=o.geometry,pa=g.attributes.position,na=g.attributes.normal;
  if(pa&&!g.attributes.uv){const dp=deqOf(pa),dn=na?deqOf(na):1,uv=new Float32Array(pa.count*2),k=1/REEF_SRPP_TILE,v=new THREE.Vector3(),n=new THREE.Vector3(),N3=new THREE.Matrix3();
    o.updateMatrix();N3.getNormalMatrix(o.matrix);   // the node's own transform holds the quantization scale: metres in the part's frame
    for(let i=0;i<pa.count;i++){v.set(pa.getX(i)/dp,pa.getY(i)/dp,pa.getZ(i)/dp).applyMatrix4(o.matrix);if(na)n.set(na.getX(i)/dn,na.getY(i)/dn,na.getZ(i)/dn).applyMatrix3(N3);else n.set(0,1,0);
      const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      if(ax>=ay&&ax>=az){uv[2*i]=v.z*k;uv[2*i+1]=v.y*k;}else if(ay>=az){uv[2*i]=v.x*k;uv[2*i+1]=v.z*k;}else{uv[2*i]=v.x*k;uv[2*i+1]=v.y*k;}}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));}
  if(!REEF_SRPP){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.42,metalness:0.05});m.name='srpp';const u=assetURL('srpp_30in');
    if(u){const t=new THREE.TextureLoader().load(u,()=>{m.needsUpdate=true;});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;m.map=t;}else m.color.setHex(0x2b2b2b);
    REEF_SRPP=m;}
  o.material=REEF_SRPP;}
// the model's joint nodes (with their rest place), a marker at the coral seat and one at the algae centre; null for a
// robot drawn without its CAD (placeholder or drive base). Cached on the mesh (a rebuilt robot is a new mesh).
function reefCadNodes(mesh,pr){if(mesh.userData.reefCad!==undefined)return mesh.userData.reefCad;const N={};
  mesh.traverse(o=>{if(/^(arm|st1|st2|wrist|car|intake|bicep|forearm|roller)$/.test(o.name)&&!N[o.name])N[o.name]={o,p:o.position.clone()};});
  const K=pr&&pr.kin,need=K&&(K.kind==='elevator'?['arm','st1','car']:['arm','st1','st2','wrist']);if(!K||!need.every(k=>N[k]))return mesh.userData.reefCad=null;
  const mark=(node,x,z,name)=>{const m=new THREE.Object3D();m.name=name;m.position.set(x,z,0);node.add(m);return m;},R=Math.PI/180;
  if(K.kind==='elevator'){const a=K.armRest*R,o=K.coralOff||0;   // the export's arm sits at armRest; markers down the arm from its pivot (the coral centre coralOff along its axis)
    N.seat=mark(N.arm.o,K.seat*Math.cos(a)-o*Math.sin(a),K.seat*Math.sin(a)+o*Math.cos(a),'reef_seat');N.alg=mark(N.arm.o,K.algae*Math.cos(a),K.algae*Math.sin(a),'reef_algae');N.fold=0;}
  else{N.seat=mark(N.wrist.o,K.coral[0]-K.wrist[0],K.coral[1]-K.wrist[1],'reef_seat');N.alg=mark(N.wrist.o,K.algae[0]-K.wrist[0],K.algae[1]-K.wrist[1],'reef_algae');}
  // the shape the tests and the placeholder share (roles of the posed parts)
  mesh.userData.reefSS={cad:true,G:null,piv:N.arm.o,st:[N.st1.o,(N.st2||N.car).o],wr:N.wrist?N.wrist.o:null,ee:N.seat,alg:N.alg,ik:N.intake?N.intake.o:null,cl:null,elev:K.kind==='elevator'};
  return mesh.userData.reefCad=N;}
// the four-bar intake (9128): the intake turns about D by fold (deg, + = up); its pin C pulls the forearm C-B, whose pin B
// rides the bicep's circle about A. B: the circle-circle crossing on the same side of A-C as in the export.
function reefFourBar(N,K,deg){const b=K.bar,A=b.A,B0=b.B,C0=b.C,D=b.D,a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const cx=D[0]+(C0[0]-D[0])*c-(C0[1]-D[1])*s,cz=D[1]+(C0[0]-D[0])*s+(C0[1]-D[1])*c,r1=Math.hypot(B0[0]-A[0],B0[1]-A[1]),r2=Math.hypot(B0[0]-C0[0],B0[1]-C0[1]);
  const dx=cx-A[0],dz=cz-A[1],d=Math.hypot(dx,dz)||1e-9,l=(r1*r1-r2*r2+d*d)/(2*d),h=Math.sqrt(Math.max(0,r1*r1-l*l)),mx=A[0]+dx*l/d,mz=A[1]+dz*l/d;
  const side=Math.sign((C0[0]-A[0])*(B0[1]-A[1])-(C0[1]-A[1])*(B0[0]-A[0]))||1;let bx=mx-h*dz/d,bz=mz+h*dx/d;
  if(Math.sign(dx*(bz-A[1])-dz*(bx-A[0]))!==side){bx=mx+h*dz/d;bz=mz-h*dx/d;}
  N.intake.o.rotation.z=a;
  if(N.bicep)N.bicep.o.rotation.z=Math.atan2(bz-A[1],bx-A[0])-Math.atan2(B0[1]-A[1],B0[0]-A[0]);
  if(N.forearm){N.forearm.o.position.set(N.forearm.p.x+bx-B0[0],N.forearm.p.y+bz-B0[1],N.forearm.p.z);N.forearm.o.rotation.z=Math.atan2(cz-bz,cx-bx)-Math.atan2(C0[1]-B0[1],C0[0]-B0[0]);}
  return [bx,bz];}
// pose the model from the joints j {arm, wrist (deg), ext (m)}; ease: the intake fold follows its target over frames
function reefPoseCad(N,pr,j,pose,ease){const R=Math.PI/180,K=pr.kin;
  if(K.kind==='elevator'){N.st1.o.position.y=N.st1.p.y+j.ext/2;N.car.o.position.y=N.car.p.y+j.ext/2;N.arm.o.rotation.z=(j.arm-K.armRest)*R;
    // the intake fold is a joint of the superstructure (j.fold: up only for the forward poses); a menu preview (no joints) is deployed
    N.fold=j.fold!==undefined?j.fold:pr.draw.intakeUp[pose]?K.fold:0;if(N.intake)reefFourBar(N,K,N.fold);
    if(N.roller)N.roller.o.rotation.z=(j.roller||0)*R;return;}   // the floating roller (on the intake): lifted by a coral under it
  N.arm.o.rotation.z=j.arm*R;N.st1.o.position.x=N.st1.p.x+j.ext/2;N.st2.o.position.x=N.st2.p.x+j.ext/2;N.wrist.o.rotation.z=-j.wrist*R;}   // wrist: relative to the arm, measured the other way
// a menu preview (not in the sim): the robot at its stow pose
function reefPoseRest(g,P){const N=reefCadNodes(g,P.ss);if(!N)return;const st=P.ss.sp.stow;reefPoseCad(N,P.ss,{arm:st[0],wrist:st[1],ext:st[2]*REEF_IN,fold:P.ss.fold?P.ss.kin.fold:undefined},'stow',false);}   // the starting configuration (9128: intake folded)
// a robot's CAD model did not load: its profile goes back to the MK5n base with the placeholder arm, and the page loads
// that base (loadCad) or rebuilds with it
function reefModelLost(model){return ()=>{if(!reefModelFail(model))return;console.warn('REEFSCAPE robot model',model,'did not load: drawing the placeholder');
  if(typeof pvClear==='function')pvClear();if(robotUsesCad(RP)){if(CAD)rebuildRobots();else loadCad();}};}
function reefDrawBot(mesh,ss,pr,b){if(!mesh)return;
  const N=ss&&pr?reefCadNodes(mesh,pr):null;
  if(N){const v=reefSSView(ss);reefPoseCad(N,pr,v.j,ss.pose,true);if(v.lift)mesh.position.y+=v.lift;return;}
  let A=mesh.userData.reefSS;
  if(!ss||!pr){if(A&&A.G)A.G.visible=false;return;}
  if(!A)A=reefBuildArm(mesh,pr);A.G.visible=true;
  const v=reefSSView(ss),D=pr.draw,R=Math.PI/180;
  if(A.elev){A.st[0].position.y=v.j.ext/2;A.st[1].position.y=v.j.ext;A.piv.rotation.z=v.j.arm*R;
    // the intake fold joint (up 137.7 deg only for the forward poses, else flat)
    A.ik.rotation.z=(v.j.fold||0)*R;
    if(v.lift)mesh.position.y+=v.lift;return;}
  A.piv.rotation.z=v.j.arm*R;
  const half=v.j.ext/2;A.st[0].position.x=half;A.st[1].position.x=v.j.ext;
  A.wr.position.x=D.armBase+v.j.ext;A.wr.rotation.z=-v.j.wrist*R;               // wrist angle is relative to the arm, measured the other way (CAD)
  A.cl.position.set(-b.hx+0.05,0.22+v.j.cl,0);
  if(v.lift)mesh.position.y+=v.lift;}
function reefDrawRobots(){if(SPLIT){for(const c of SPLIT.c)reefDrawBot(c.mesh,c.RS&&c.RS.ss,c.RP&&c.RP.ss,c.player);}
  else reefDrawBot(playerMesh,RS.ss,RP.ss,player);}
