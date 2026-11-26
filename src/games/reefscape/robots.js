/* =========================================================================
   REEFSCAPE robot profiles (M3). Data only (JSON-safe, no functions), so a later robot-import path can emit the same
   shape; 9128 (M4) is the second entry. Units as in the source tables: degrees and inches,
   converted where used (superstructure.js).

   2910 Jack in the Bot: arm on a 2-stage cascade elevator with a wrist, deep climber. Setpoints: where the team's own
   Onshape configurations have been measured (cad/robots/2910/poses.json: Stowed, L4 Scoring Forwards, Climb Lock), the
   measured value is used; every other setpoint and all tuning come from MoSimulator's 2910 (docs/REEFSCAPE_MOSIM_NOTES.md).
   Drawn from Team 2910's own CAD (assets/r2910_25.glb, pipeline/build_reef_robot.mjs, credited in THIRD-PARTY-NOTICES):
   its own chassis, MK4i modules and bumpers, the arm, both cascade stages and the wrist posed from the joints. The scoring
   poses L2-L4 and the reef algae poses are solved through the CAD kinematics (kin) so the drawn gripper holds the piece
   where the scoring hold pose is (bumper flush on a REEF face); the other holds come from the CAD gripper (kin).
   ========================================================================= */
const REEF_SS={'2910r':{kind:'superstructure',key:'2910r',team:'2910',dual:false,   // dual:false: holding either piece blocks the other's capture
 // Onshape configuration names (poses.json), for the later CAD measurement of the remaining poses
 onshape:{stow:'Stowed',coralStow:'Coral Transit',algaeStow:'Algae Transit',groundCoral:'Coral Ground Intake',
   stationCoral:'Coral Station Intake',l1Trough:'L1 Scoring',l2F:'L2 Scoring Forwards',l2B:'L2 Scoring Backwards',
   l3F:'L3 Scoring Forwards',l3B:'L3 Scoring Backwards',l4F:'L4 Scoring Forwards',l4B:'L4 Scoring Backwards',
   lowAlgaeF:'L2 Reef Algae Intake Forwards',lowAlgaeB:'L2 Reef Algae Intake Backwards',highAlgaeF:'L3 Reef Algae Intake Forwards',
   highAlgaeB:'L3 Reef Algae Intake Backwards',groundAlgae:'Ground Algae Intake',stackAlgae:'Mark Algae Intake',barge:'Net Algae Scoring',
   processor:'Processor Algae Scoring',climb:'Climb Start',climbed:'Climb Lock'},
 // PID: angular error in degrees -> rad/s, linear error in metres -> m/s, then clamped to max
 joints:{arm:{kP:0.5,kI:0,kD:1e-5,max:3.9,slowMax:3.1,slowBand:15,slowStep:3.1},
         wrist:{kP:1.5,kI:1e-5,kD:0.002,iSat:1,max:12,noWrap:-30},
         ext:{kP:10,kD:0.1,max:1.98,stages:2,cascade:true},
         climber:{kP:10,max:0.5,stroke:7}},
 // [arm deg, wrist deg (relative to the arm), extension in]; arm 0 = forward and level, positive up and over the top
 sp:{stow:[0,0,0],                       // measured: Stowed is the reference pose (0, 0, 0)
  coralStow:[70.5,42.5,0],algaeStow:[90,145,0],groundCoral:[0,125,1.5],groundAlgae:[32,200,0],
  stationCoral:[68,155,6],stackAlgae:[49,200,0],l1Trough:[42.5,135,0],l1Vert:[38,130,0],l1High:[48,157,0],
  // L2-L4 and reef algae: the CAD kinematics (kin) solved for the scoring hold with the bumper flush (coral seat on the
  // hold point, coral axis along the branch; algae centre on the algae, wrist kept). The CAD's own L4 Scoring Forwards
  // (68 / 80 / 39.76, measured) puts the coral 0.12 m past the L4 tip with the bumper flush (the real robot stands off).
  // Before: l2F 38/11.5/11.4, l2B 115/20/0, l3F 51.8/28.5/22.9, l3B 98/10/16, l4B 104.5/-25/42.5, l4BPlace 100/-20/42,
  // lowAlgaeF 57.6/-165/12.25, lowAlgaeB 105/23.5/8.5, highAlgaeF 62.5/194/25.25, highAlgaeB 105/20/26 (MoSim)
  l2F:[25.16,5.55,8.88],l2B:[145.9,-123.7,0.32],l3F:[45.15,25.54,16.4],l3B:[104.57,14.96,6.91],
  l4F:[70.12,105.51,31.74],l4B:[97.72,-46.89,37.48],l4BPlace:[93.22,-41.89,36.98],
  lowAlgaeF:[69.6,-165,1.73],lowAlgaeB:[87,23.5,1.5],highAlgaeF:[76.2,194,14.01],highAlgaeB:[88.65,20,18.92],
  barge:[90,155,38],bargePlace:[90,155,43],processor:[2,100,0],climb:[110,190,0],
  climbed:[0,125,2.87]},                 // measured from 2910_climb_lock.glb: arm 0, wrist 125 deg, carriage 0.073 m (MoSim 0 / 124 / 4)
 climberSp:{climb:7,climbed:0},          // in
 intake:{coral:{speed:84.6,acc:0.53,lost:2.76,zone:[0.30,0.30,0.20]},   // in/s, in, in; zone: full box size in m (robot heading frame) [placeholder]
         algae:{speed:39.4,box:[5,3,3],lostMul:3,zone:[0.40,0.40,0.40]}},
 stateSpeed:{coral:25,coralL1:10,algae:30},                             // in/s inside the end effector
 eState:{stow_front:0.10,stow_back:0.10,front_back:0.20,stow_L1:0.05},  // m of travel inside the effector [placeholder]
 release:{coralReef:3.333,coralL1Vert:1.333,coralTrough:0.667,algae:2.667},   // m/s exit speeds (MoSim's 5 / 2 / 1 / 4 N*s on its 1.5 kg pieces)
 placeTiming:{bargeWait:0.075,l4BackAfter:0.05,rollerMax:0.5},          // s
 driveMul:{climb:0.5,climbed:0.5,barge:0.8},                            // translation only
 station:{dropDist:1.35,interval:2.0,strength:3.333,var:0.667,rotVar:0.1,vertical:true,maxXOff:0.8},   // strength/var: m/s down the chute
 climb:{latch:0.1,wingTol:3,extFollow:0.65,hook:[-0.05,0,0.45],hookR:[0.12,0.15],lift:0.12,liftT:0.4},  // hook x behind the back bumper [placeholder]
 // CAD kinematics (cad/robots/2910/model.json, work/reefscape/robots/2910/NOTES.md): robot frame (x, z) metres at Stowed.
 // Arm pivot P; the wrist pivot W rides the carriage along the arm; the coral seat (centre, axis) and algae centre ride
 // the wrist. Seat = P + R(arm)(W - P + ext x) + R(arm - wrist)(seat - W). table: poses whose hold stays the field table.
 kin:{kind:'arm',pivot:[-0.2604,0.3239],wrist:[0.3683,0.1969],coral:[0.3945,0.3855],coralAx:[0.579,-0.815],algae:[0.088,0.593],
   table:{l2F:1,l3F:1,l4F:1,l2B:1,l3B:1,l4B:1,l4BPlace:1,lowAlgaeF:1,lowAlgaeB:1,highAlgaeF:1,highAlgaeB:1}},
 draw:{pivot:[-0.20,0.30],armBase:0.62,wrist:0.12}},   // placeholder drawing (fallback when the CAD model cannot load)

/* 9128 (2025; a clone of 4414 HighTide's robot): a 2-stage cascade elevator (the carriage moves twice stage 1) with an arm
   on the carriage and a rigid gripper (no wrist), a four-bar ground intake at the front, NO climber (luq, 2026-11-24).
   It scores over its REAR. Setpoints from the team's block-CAD assembly (cad/robots/9128-reefscape/setpoints.json and
   NOTES.md sections 4 and 7), converted to this profile's convention:
     arm = 270 - block ArmRevolute (block 0 = arm straight down, 90 = level toward the rear, 180 = up), so arm 0 is
     forward and level and positive goes up and over the top, as for 2910; extension = carriage rise in inches.
   Rear (B) poses are the CAD's L2-L4; the front (F) poses are NOTES section 7's forward poses (the rear arm angle
   mirrored, intake retracted). Poses the block CAD does not have are marked: CAD-derived ones from its kinematics, the
   rest from MoSimulator's 4414 (same arm zero and sign as the CAD, work/reefscape/ROBOT_CHECKS.json). */
 '9128r':{kind:'superstructure',key:'9128r',team:'9128',dual:false,noStation:true,   // no station pose in its CAD
 onshape:{stow:'Stow',groundCoral:'Coral Ground Intake',l1Trough:'L1',l1Vert:'L1',l2B:'L2',l3B:'L3',l4B:'L4',l2F:'L2 Forward',
   l3F:'L3 Forward',l4F:'L4 Forward',groundAlgae:'Algae Ground Intake',barge:'Net Scoring'},
 // MoSim 4414 V2: arm kP 0.2 and 5.25 rad/s, elevator kP 10 and 2.85 m/s a stage (its kD 1 rings in this velocity
 // model at 250 Hz, so the 2910 elevator's kD 0.1 is kept). No wrist joint, no climber joint.
 joints:{arm:{kP:0.2,kI:0,kD:0,max:5.25,slowMax:5.25,slowBand:0,slowStep:0},
         ext:{kP:10,kD:0.1,max:2.85,stages:2,cascade:true}},
 // [arm deg, wrist deg (always 0: the gripper is rigid on the arm), extension in]
 sp:{stow:[110,0,0],coralStow:[110,0,0],l1High:[110,0,0],     // CAD Stow (block 160): the stowed gripper holds a coral
  groundCoral:[270,0,7.85],                                     // CAD Coral Ground Intake (block 0, carriage 0.199 m)
  stationCoral:[270,0,7.85],                                    // no station pose in the CAD: the ground intake takes the feed
  l1Trough:[169.75,0,0],l1Vert:[169.75,0,0],                    // CAD L1 (block 100.25)
  l2B:[142.5,0,3.25],l3B:[149.25,0,21],l4B:[165,0,50.25],l4BPlace:[165,0,50.25],   // CAD L2 / L3 / L4 (block 127.5 / 120.75 / 105)
  l2F:[37.5,0,3.25],l3F:[30.75,0,21],l4F:[15,0,50.25],          // CAD forward poses (block 232.5 / 239.25 / 255)
  groundAlgae:[207.15,0,0],                                     // CAD Algae Ground Intake (block 62.85)
  barge:[124.25,0,53.25],bargePlace:[124.25,0,53.25],           // CAD Net Scoring (block 145.75, carriage 1.353 m)
  lowAlgaeB:[180,0,14.8],highAlgaeB:[180,0,30.7],               // derived: arm level to the rear, the held algae (0.709 m down the arm) at the reef algae height
  algaeStow:[90,0,1.6],stackAlgae:[195,0,7],processor:[195,0,2]},   // MoSim 4414 (arm 180 / 75 / 75 deg, 1.6 / 7 / 2 in)
 // poses reached over the rear: their hold point (and release direction) is the front one mirrored. Reef algae and the
 // net exist only over the rear (no forward pose in the CAD), so those keep the rear side whichever way the robot faces.
 rear:{l1Trough:1,l1Vert:1,groundAlgae:1,processor:1,stackAlgae:1,barge:1,bargePlace:1},
 bargeSide:-1,
 // L3 forward (NOTES section 7): swinging the arm through the front at carriage rise 0.45-0.58 m hits the e-chain mount
 // on stage 0, and with the arm forward the carriage must not pass 0.46-0.49 m. So the arm swings forward only above
 // 0.58 m (raise first with the arm held, swing, then lower) and comes back the same way. fwd: arm angles below this
 // are "forward"; safe: where the arm waits while the carriage passes the band; heights in metres of carriage rise.
 guard:{fwd:75,safe:110,swing:[0.45,0.58],hold:[0.46,0.49],over:0.60,tol:2},
 placeGate:'pose',                         // MoSim 4414: a piece is released only once the joints are at the place pose
 intake:{coral:{speed:80,acc:0.53,lost:2.76,zone:[0.30,0.30,0.20]},   // MoSim 4414 speeds (80 / 40 in/s); capture and zones as 2910
         algae:{speed:40,box:[5,3,3],lostMul:3,zone:[0.40,0.40,0.40]}},
 stateSpeed:{coral:25,coralL1:10,algae:30},
 eState:{stow_front:0,stow_back:0,front_back:0,stow_L1:0},            // the gripper holds the coral where it scores it
 release:{coralReef:3.333,coralL1Vert:1.333,coralTrough:0.667,algae:2.667},  // m/s, as 2910 (the scoring was tuned on these)
 placeTiming:{bargeWait:0.075,l4BackAfter:0.05,rollerMax:0.5},
 driveMul:{barge:0.6},                                                 // MoSim 4414: x 0.6 at the net
 station:{dropDist:1.35,interval:2.0,strength:3.333,var:0.667,rotVar:0.1,vertical:true,maxXOff:0.8},   // strength/var: m/s down the chute
 // placeholder drawing (model.js 'elevator'): CAD kinematics, robot frame metres. Stage 0 on the left (y 0.235), the
 // arm pivot on the carriage (z 0.533 stowed), the coral seat 0.475 m and the tip 0.545 m down the arm; the four-bar
 // intake turns about D (x 0.300, z 0.314), deployed flat to x 0.643, stowed 137.7 deg up.
 draw:{kind:'elevator',pivotZ:0.5334,postY:0.235,stage0:[0.10,1.066],arm:0.545,seat:0.475,intakeD:[0.2996,0.3141],intakeLen:0.36,
   intakeUp:{stow:1,coralStow:1,l1High:1,algaeStow:1,l2F:1,l3F:1,l4F:1}},
 // CAD kinematics (NOTES sections 3-4): arm pivot on the carriage at z 0.5334 + carriage rise, the coral seat 0.475 m and
 // the algae 0.709 m down the arm (axis perpendicular to the arm in the swing plane); the four-bar intake joints A-D.
 // The holds come from the CAD gripper (its block-CAD poses put the coral on the branch tips with the bumper flush),
 // except the ground / station pickup: the four-bar intake at the front takes the coral (the gripper then picks it from
 // the indexer cradle in the robot's middle), so the capture point stays in front of the bumper (table). At the reef
 // the coral is where the gripper holds it (0.1-0.2 m short of the branch: the gripper cannot reach the scoring hold with
 // the bumper flush), its axis along the branch (axis); placing slides it onto the branch: it leaves from the scoring hold.
 kin:{kind:'elevator',pivot:[0,0.5334],seat:0.475,algae:0.709,armRest:110,fold:137.75,
   bar:{A:[0.189,0.148],B:[0.197,0.294],C:[0.319,0.330],D:[0.2996,0.3141]},table:{groundCoral:1,stationCoral:1},
   axis:{l2F:1,l3F:1,l4F:1,l2B:1,l3B:1,l4B:1,l4BPlace:1}}}};
const REEF_ROSTER=['2910r','9128r','mk5n'];
const REEF_RINFO={'2910r':{num:'2910',name:'Jack in the Bot (2025)',loc:'Arm on a 2-stage elevator · Team 2910 CAD · SDS MK4i',tags:['Arm on 2-stage elevator','Wrist','Deep climb','Coral station mode']},
  '9128r':{num:'9128',name:'4414 HighTide clone (2025)',loc:'Elevator with an arm, scores over the back · own CAD · SDS MK5n',tags:['2-stage elevator','Arm, no wrist','Ground intake','Scores front or back','No climber']}};
/* Each robot's own chassis (measured from its CAD export: model.json and the build log): bumper box hx/hy, frame, wheel
   centres (modX/modY), bumper bottom; height: the chassis body the pieces and the field collide with (the narrow
   elevator tower above it does not push pieces), heightCAD: the whole robot at stow (name tag, menu preview). Drive physics as for every robot, with the robot's own modules and
   gearing (drive spec: the Settings' module table). Mass and inertia are estimates (the exports carry no mass
   properties): a full 2025 robot (~52 kg robot plus bumpers and battery), and the inertia of a uniform frame-sized slab
   times the ratio of 5829's measured inertia to its own slab (1.49). model: its CAD GLB (lazy, REEFSCAPE pages only);
   ownMods: the model's own swerve modules (nodes mod_k / steer_k / wheel_k) instead of the sim's MK5n modules. If the
   GLB cannot load, reefModelFail puts the robot back on the MK5n base with the placeholder arm. */
const REEF_CHASSIS={
  // 2910: bumper 0.851 x 0.800 m, frame 28 x 26 in, MK4i wheel centres (+-0.2889, +-0.2635); L3 (6.12:1) with Kraken
  // X60 drive and steer: 17.1 ft/s free, as MoSim's 17 ft/s for 2910
  '2910r':{model:'r2910_25',finish:'real',ownMods:true,mass:62,moi:7.26,cgH:0.20,height:0.476,heightCAD:0.476,belly:0.04,bumperBottom:0.0127,
    modX:0.2889,modY:0.2635,hx:0.4254,hy:0.4001,frameHX:0.356,frameHY:0.330,drive:{type:'swerve',mod:'mk4i',ratio:'L3',dm:'krakenX60',sm:'krakenX60',tread:'grip',ctl:'auto'}},
  // 9128: bumper 34.5 in square, frame 28 in, SDS MK5n (Kraken X60 drive, X44 steer) at (+-0.2889, +-0.2889), R2; its
  // CAD bumpers with the "9128" lettering (nativeBumpers: the fabric is blue 0x1f3fbf, or the red alliance colour).
  // Body 0.40 m: frame, indexer and the static intake mount; the elevator tower (1.067 m) does not push pieces (a coral
  // released at the reef from the gripper above the frame must not be shoved by a 1 m box)
  '9128r':{model:'r9128_25',finish:'real',ownMods:true,nativeBumpers:true,mass:60,moi:7.53,cgH:0.25,height:0.40,heightCAD:1.067,belly:0.04,bumperBottom:0.022,
    modX:0.2889,modY:0.2889,hx:0.438,hy:0.438,frameHX:0.3556,frameHY:0.3556,drive:{type:'swerve',mod:'mk5n',ratio:'R2',dm:'krakenX60',sm:'krakenX44',tread:'grip',ctl:'auto'}}};
// called once on a REEFSCAPE page (sim_src.html, before RP is chosen)
function reefRobots(){const mk=(k,team,name)=>Object.assign({},ROBOTS.mk5n,REEF_CHASSIS[k],{key:k,team,name,game:'reefscape',ss:REEF_SS[k]});
  return {'2910r':mk('2910r','2910','2910 · Jack in the Bot'),'9128r':mk('9128r','9128','9128 · HighTide clone')};}
// the robot's CAD model did not load (missing file, network): draw it the old way, the MK5n base with the placeholder arm
// (the chassis numbers stay the robot's own); the caller then loads the MK5n base (loadCad). True when a profile changed.
function reefModelFail(model){let hit=false;for(const k in ROBOTS){const P=ROBOTS[k];if(P.game==='reefscape'&&P.model===model){P.model='mk5n_base';P.ownMods=false;P.nativeBumpers=false;delete P.finish;hit=true;}}return hit;}
