/* Generic robot models for the robot types the sim had no team CAD for (docs/FRC_GAME_HISTORY.md). Runs in a page with
   three.js r128: makeArchetype(spec) returns a THREE.Group in the robot editor's frame (x forward = intake side, y up,
   z right, metres, wheels on the floor at y 0), built like a team's CAD export so the editor reads it the same way:
   four wheels touching the floor (module positions), bumpers low around the frame (bumper box, colour), a flywheel with
   a roller beside it (the shot exit), hopper walls and floor (the storage box), and each moving part as one named
   sub-assembly the editor recognises by name: "Hood", "Turret 1", "Slapdown", "Intake", "Hopper", "Elevator".
   pipeline/build_archetypes.mjs feeds the models through the editor and writes robots/<key>/. */
(function(){
const T=THREE,TAU=Math.PI*2;
const mat=(c,o={})=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:0.55,metalness:0.2},o));
const MAT={alu:mat(0xa9adb3,{metalness:0.6,roughness:0.4}),dark:mat(0x2b2e33),black:mat(0x141516,{roughness:0.8}),
  wheel:mat(0x26282a,{roughness:0.9}),poly:mat(0xcfd8e3,{transparent:true,opacity:0.35,roughness:0.15,metalness:0}),
  roller:mat(0x3a7bd5),green:mat(0x2f9e44),orange:mat(0xf08c00),ply:mat(0xc8a46a,{roughness:0.85,metalness:0}),
  grip:mat(0x1d1f21,{roughness:0.95})};
// a box from its min/max corners (robot frame)
function box(g,m,x0,x1,y0,y1,z0,z1,name){const b=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0,2,2,2),m);b.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);if(name)b.name=name;g.add(b);return b;}
// a cylinder along z (rollers, wheels, flywheels) centred at x,y between z0 and z1
function cylZ(g,m,x,y,r,z0,z1,seg,name){const c=new T.Mesh(new T.CylinderGeometry(r,r,z1-z0,seg||32,1),m);c.rotation.x=Math.PI/2;c.position.set(x,y,(z0+z1)/2);if(name)c.name=name;g.add(c);return c;}
function cylY(g,m,x,z,r,y0,y1,seg,name){const c=new T.Mesh(new T.CylinderGeometry(r,r,y1-y0,seg||32,1),m);c.position.set(x,(y0+y1)/2,z);if(name)c.name=name;g.add(c);return c;}
function group(parent,name,px,py,pz){const g=new T.Group();g.name=name;g.position.set(px||0,py||0,pz||0);parent.add(g);return g;}

/* the drive base: 2x1 frame on a belly pan, four swerve modules (or a kit chassis' wheels), bumpers on the frame */
function chassis(root,S){const [fx,fz]=S.frame,top=0.10,bz=S.bumper||0.097,bc=S.bumperColor||0xd6323c;
  const base=group(root,'Drive base');
  box(base,MAT.ply,-fx+0.03,fx-0.03,0.040,0.048,-fz+0.03,fz-0.03,'Belly pan');
  for(const s of [-1,1]){box(base,MAT.alu,-fx,fx,0.05,top,s*fz-(s>0?0.0254:0),s*fz+(s<0?0.0254:0),'Frame rail');box(base,MAT.alu,s*fx-(s>0?0.0254:0),s*fx+(s<0?0.0254:0),0.05,top,-fz,fz,'Frame rail');}
  // wheels: centred 4.45 cm in from the frame corner (a swerve module's wheel), 2 in radius, touching the floor
  const r=0.0508,mx=fx-0.0445,mz=fz-0.0445,tank=S.drive==='tank';
  const spots=tank?[[mx,mz],[-mx,mz],[mx,-mz],[-mx,-mz]]:[[mx,mz],[-mx,mz],[mx,-mz],[-mx,-mz]];
  for(const [x,z] of spots){const w=cylZ(base,MAT.wheel,x,r,r,z-0.019,z+0.019,36,'Wheel');
    if(!tank){box(base,MAT.black,x-0.06,x+0.06,0.09,0.15,z-0.065,z+0.065,'Module housing');cylY(base,MAT.black,x+0.03,z,0.03,0.15,0.21,20,'Drive motor');cylY(base,MAT.black,x-0.035,z,0.025,0.15,0.20,20,'Steer motor');}}
  if(tank)for(const s of [-1,1])cylZ(base,MAT.wheel,0,r+0.004,r,s*mz-0.019,s*mz+0.019,36,'Wheel');   // the kit chassis' dropped centre wheels
  // bumpers: 5 in tall from 3.8 cm up, 3.8 in deep (pool noodle + plywood + fabric), round the whole frame
  const b=group(root,'Bumpers'),bm=mat(bc,{roughness:0.85,metalness:0}),y0=0.038,y1=0.165;
  box(b,bm,fx,fx+bz,y0,y1,-fz-bz,fz+bz);box(b,bm,-fx-bz,-fx,y0,y1,-fz-bz,fz+bz);box(b,bm,-fx,fx,y0,y1,fz,fz+bz);box(b,bm,-fx,fx,y0,y1,-fz-bz,-fz);
  // electronics on the pan
  box(base,MAT.dark,-0.10,0.02,0.048,0.09,-0.08,0.08,'Battery');box(base,MAT.green,0.05,0.18,0.048,0.07,-0.12,0.12,'Electronics board');
  return {fx,fz,top};}

/* a hopper: polycarbonate walls on aluminium posts around [x0,x1] x [-w,w] from floor y to top y, plywood floor sloping
   to the shooter. walls: which sides to close ('l','r','f','b'); the side where the intake comes in stays open */
function hopper(parent,H,name){const g=group(parent,name||'Storage bin');const {x0,x1,w,y0,y1}=H,t=0.004,walls=H.walls||'lrb';
  box(g,MAT.ply,x0,x1,y0-0.008,y0,-w,w,'Storage floor');
  if(walls.includes('l'))box(g,MAT.poly,x0,x1,y0,y1,-w-t,-w,'Storage wall');
  if(walls.includes('r'))box(g,MAT.poly,x0,x1,y0,y1,w,w+t,'Storage wall');
  if(walls.includes('b'))box(g,MAT.poly,x0-t,x0,y0,y1,-w,w,'Storage wall');
  else if(H.backFrom!=null)box(g,MAT.poly,x0-t,x0,H.backFrom,y1,-w,w,'Storage wall');   // a back wall above the shooter's feed: the heap stays off the shooter
  if(walls.includes('f'))box(g,MAT.poly,x1,x1+t,y0,y1,-w,w,'Storage wall');
  for(const x of [x0,x1])for(const z of [-w,w])box(g,MAT.alu,x-0.0127,x+0.0127,y0,y1,z-0.0127,z+0.0127,'Storage post');
  /* funnel: {lane, h} sloped plates from each wall (h above the floor) down to the shooter lane's edge, so a narrow
     shooter gets the fuel from the sides (the kitbot's one lane left the fuel along its walls unshot) */
  if(H.funnel){const {lane,h}=H.funnel,L=Math.hypot(w-lane,h),a=Math.atan2(h,w-lane);
    for(const s of [-1,1]){const r=group(g,'Storage ramp',0,y0+h/2,s*(lane+w)/2);r.rotation.x=-s*a;box(r,MAT.ply,x0,x1,-0.003,0.003,-L/2,L/2,'Storage ramp');}}
  return g;}

/* a fixed-shooter row facing back (-x): per lane a 4 in flywheel and a 2 in roller above it (the ball goes between them),
   on side plates. The hood is the curved plate + roller over the flywheel: it pivots about the flywheel axle. Returns the
   hood group so the caller can name it */
function backShooter(root,S){const {x,y,width}=S,z0=-width/2+(S.lat||0),z1=width/2+(S.lat||0),rf=0.0508,rr=0.0254;
  const g=group(root,'Shooter');
  for(const z of [z0-0.006,z1])box(g,MAT.alu,x-0.12,x+0.10,y-0.10,y+0.16,z,z+0.006,'Shooter plate');
  cylZ(g,MAT.grip,x,y,rf,z0,z1,40,'Flywheel');cylZ(g,MAT.alu,x,y,0.008,z0-0.02,z1+0.02,12,'Flywheel shaft');
  // feeder roller ahead of the flywheel, low: it pushes the ball up into the gap
  cylZ(g,MAT.roller,x+0.11,y-0.02,0.025,z0,z1,24,'Feeder roller');
  const hood=group(root,S.hoodName||'Hood',x,y,0);   // pivot on the flywheel axle
  // the hood: a curved plate over the flywheel 1 fuel diameter (minus squeeze) out, from the top round to the back
  const R=rf+0.13,seg=14,a0=Math.PI*0.25,a1=Math.PI*0.95;
  for(let i=0;i<seg;i++){const a=a0+(a1-a0)*(i+0.5)/seg,da=(a1-a0)/seg,cx=Math.cos(a)*R,cy=Math.sin(a)*R;
    const p=new T.Mesh(new T.BoxGeometry(R*da*1.05,0.006,z1-z0,1,1,4),MAT.poly);p.position.set(cx,cy,(z0+z1)/2);p.rotation.z=a-Math.PI/2;p.name='Hood plate';hood.add(p);}
  // the hood roller where the ball leaves (back, above the axle): a roller gap with the flywheel
  const ax=Math.cos(Math.PI*0.80)*(rf+rr+0.115),ay=Math.sin(Math.PI*0.80)*(rf+rr+0.115);
  cylZ(hood,MAT.roller,ax,ay,rr,z0,z1,28,'Hood roller');
  for(const z of [z0-0.006,z1])box(hood,MAT.alu,-0.19,0.05,-0.01,0.20,z,z+0.006,'Hood side');
  return {g,hood};}

/* a turret: a round base plate turning on a vertical axis at (x,z), with a hooded shooter on it facing +x of the turret */
function turret(root,S,i){const t=group(root,'Turret '+(i+1),S.x,S.y,S.z);
  cylY(t,MAT.dark,0,0,0.13,0,0.012,40,'Turret ring');
  for(const z of [-0.085,0.079])box(t,MAT.alu,-0.10,0.12,0.012,0.24,z,z+0.006,'Turret plate');
  cylZ(t,MAT.grip,0.0,0.13,0.0508,-0.079,0.079,40,'Flywheel');cylZ(t,MAT.roller,-0.10,0.07,0.025,-0.079,0.079,24,'Feeder roller');
  const hood=group(t,'Hood '+(i+1),0.0,0.13,0);
  const R=0.0508+0.13,seg=12,a0=Math.PI*0.05,a1=Math.PI*0.75;
  for(let k=0;k<seg;k++){const a=a0+(a1-a0)*(k+0.5)/seg,da=(a1-a0)/seg;const p=new T.Mesh(new T.BoxGeometry(R*da*1.05,0.006,0.158,1,1,4),MAT.poly);p.position.set(Math.cos(a)*R,Math.sin(a)*R,0);p.rotation.z=a-Math.PI/2;p.name='Hood plate';hood.add(p);}
  cylZ(hood,MAT.roller,Math.cos(Math.PI*0.2)*0.19,Math.sin(Math.PI*0.2)*0.19,0.0254,-0.079,0.079,28,'Hood roller');
  for(const z of [-0.085,0.079])box(hood,MAT.alu,-0.05,0.21,-0.01,0.20,z,z+0.006,'Hood side');
  return t;}

/* intakes. slapdown: an arm pivoting at the frame front (hinge at the top front corner), a roller bar beyond the bumper
   when it is down (here drawn up, stowed: the editor's travel swings it down). slide: a box intake sliding out the front */
function slapdown(root,S){const {fx,width,hingeY}=S,g=group(root,'Slapdown',fx-0.02,hingeY,0),L=S.len||0.34;
  // stowed: pointing up and slightly back over the bumper
  for(const z of [-width/2,width/2-0.006])box(g,MAT.alu,-0.02,0.02,0,L,z,z+0.006,'Slapdown side');
  for(let k=0;k<3;k++)cylZ(g,MAT.roller,0,0.08+k*(L-0.08)/2.5,0.024,-width/2,width/2,24,'Slapdown roller');
  return g;}
function slideIntake(root,S){const {fx,width,y0,y1}=S,g=group(root,'Intake'),x0=fx-0.25,x1=fx+0.06;
  for(const z of [-width/2,width/2-0.006])box(g,MAT.alu,x0,x1,y0,y1,z,z+0.006,'Intake side');
  cylZ(g,MAT.roller,x1-0.02,y0+0.05,0.03,-width/2,width/2,28,'Intake roller');cylZ(g,MAT.roller,x1-0.10,y1-0.03,0.024,-width/2,width/2,24,'Intake roller');
  if(!S.open)box(g,MAT.poly,x0,x1,y1,y1+0.006,-width/2,width/2,'Intake top');   // open: no top plate (fuel heaped on it stayed there unshot)
  /* floor: level with the hopper floor, so fuel in the slid-out intake is carried back over the frame rail (on the carpet
     it caught on the rail: the double turret left 5 there unshot) */
  if(S.floor!=null)box(g,MAT.poly,x0,x1-0.07,S.floor-0.006,S.floor,-width/2,width/2,'Intake floor');
  return g;}

window.makeArchetype=function(S){const root=new T.Group();root.name=S.name||'Robot';
  const C=chassis(root,S),fx=C.fx,fz=C.fz;
  // hopper: from just behind the intake to the shooter, floor above the frame
  const H=S.hopper;if(H){const hg=hopper(H.slide?group(root,'Hopper'):root,{x0:H.x0,x1:H.x1,w:H.w||fz-0.01,y0:H.y0,y1:H.y1,walls:H.walls});
    if(H.slide){// a hopper that slides out with the intake: its front section is the moving part
      hg.name='Storage bin';}}
  if(S.hopperSlide){const E=S.hopperSlide,g=group(root,'Hopper');hopper(g,{x0:E.x0,x1:E.x1,w:(H&&H.w)||fz-0.01,y0:E.y0,y1:E.y1,walls:'lrf'},'Storage extension');}
  if(S.backShooter)backShooter(root,Object.assign({hoodName:S.backShooter.fixedHood?'Shooter top':'Hood'},S.backShooter));
  (S.turrets||[]).forEach((t,i)=>turret(root,t,i));
  if(S.slap)slapdown(root,Object.assign({fx},S.slap));
  if(S.slide)slideIntake(root,Object.assign({fx},S.slide));
  if(S.blocker){/* a blocker: a polycarbonate panel on a two-stage lift at the back, stowed at the robot's top. The fixed tubes,
       the middle stage (rises half the travel: 'Lift stage') and the top stage with the panel ('Elevator', the full travel)
       overlap at every height, as a telescoping lift does (one stage left the raised panel floating 45 cm over the tubes) */
    const B=S.blocker,seg=(g,m,x0,x1,y0,y1,z0,z1,n,name)=>{const b=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0,2,8,n||2),m);b.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);b.name=name;g.add(b);};
    for(const z of [-B.w/2,B.w/2-0.025])box(root,MAT.alu,B.x-0.0127,B.x+0.0127,0.10,B.y0,z,z+0.025,'Blocker tube');
    const s1=group(root,'Lift stage');for(const z of [-B.w/2+0.027,B.w/2-0.047])seg(s1,MAT.alu,B.x-0.011,B.x+0.011,0.12,B.y0,z,z+0.02,2,'Blocker stage');
    const e=group(root,'Elevator');for(const z of [-B.w/2+0.05,B.w/2-0.068])seg(e,MAT.alu,B.x-0.009,B.x+0.009,0.14,B.y0,z,z+0.018,2,'Blocker stage');
    seg(e,MAT.poly,B.x-0.003,B.x+0.003,B.y0-0.14,B.y0-0.012,-B.w/2+0.05,B.w/2-0.05,12,'Blocker panel');box(e,MAT.orange,B.x-0.012,B.x+0.012,B.y0-0.012,B.y0,-B.w/2+0.05,B.w/2-0.05,'Blocker edge');}
  return root;};
})();
