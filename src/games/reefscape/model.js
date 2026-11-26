/* =========================================================================
   REEFSCAPE robot drawing (M3): a placeholder arm on the MK5n base for a robot with a superstructure. Boxes only, posed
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
function reefDrawBot(mesh,ss,pr,b){if(!mesh)return;let A=mesh.userData.reefSS;
  if(!ss||!pr){if(A)A.G.visible=false;return;}
  if(!A)A=reefBuildArm(mesh,pr);A.G.visible=true;
  const v=reefSSView(ss),D=pr.draw,R=Math.PI/180;
  if(A.elev){A.st[0].position.y=v.j.ext/2;A.st[1].position.y=v.j.ext;A.piv.rotation.z=v.j.arm*R;
    // the intake folds up (137.7 deg) in stow and for the forward poses, else it lies flat (drawing only, eased per frame)
    const up=D.intakeUp[ss.pose]?137.75*R:0,cur=A.ik.rotation.z;A.ik.rotation.z=cur+(up-cur)*0.25;
    if(v.lift)mesh.position.y+=v.lift;return;}
  A.piv.rotation.z=v.j.arm*R;
  const half=v.j.ext/2;A.st[0].position.x=half;A.st[1].position.x=v.j.ext;
  A.wr.position.x=D.armBase+v.j.ext;A.wr.rotation.z=-v.j.wrist*R;               // wrist angle is relative to the arm, measured the other way (CAD)
  A.cl.position.set(-b.hx+0.05,0.22+v.j.cl,0);
  if(v.lift)mesh.position.y+=v.lift;}
function reefDrawRobots(){if(SPLIT){for(const c of SPLIT.c)reefDrawBot(c.mesh,c.RS&&c.RS.ss,c.RP&&c.RP.ss,c.player);}
  else reefDrawBot(playerMesh,RS.ss,RP.ss,player);}
