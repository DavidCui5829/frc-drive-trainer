/* =========================================================================
   REEFSCAPE robot profiles (M3). Data only (JSON-safe, no functions), so a later robot-import path can emit the same
   shape; 9128 (M4) is the second entry. Units as in the source tables: degrees and inches,
   converted where used (superstructure.js).

   2910 Jack in the Bot: arm on a 2-stage cascade elevator with a wrist, deep climber. Setpoints: where the team's own
   Onshape configurations have been measured (cad/robots/2910/poses.json: Stowed, L4 Scoring Forwards, Climb Lock), the
   measured value is used; every other setpoint and all tuning come from MoSimulator's 2910 (docs/REEFSCAPE_MOSIM_NOTES.md).
   The drawn robot stays the MK5n base with a placeholder arm (the CAD is all rights reserved by Team 2910).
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
  l2F:[38,11.5,11.4],l2B:[115,20,0],l3F:[51.8,28.5,22.9],l3B:[98,10,16],
  l4F:[68,80,39.76],                     // measured from 2910_L4_Scoring_Forwards.glb: arm 68 deg, wrist 80 deg, carriage 1.0098 m (MoSim 63.5 / 78.5 / 43.9)
  l4B:[104.5,-25,42.5],l4BPlace:[100,-20,42],
  lowAlgaeF:[57.6,-165,12.25],lowAlgaeB:[105,23.5,8.5],highAlgaeF:[62.5,194,25.25],highAlgaeB:[105,20,26],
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
 draw:{pivot:[-0.20,0.30],armBase:0.62,wrist:0.12}},   // placeholder drawing only (scoring uses the hold poses, superstructure.js)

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
   intakeUp:{stow:1,coralStow:1,l1High:1,algaeStow:1,l2F:1,l3F:1,l4F:1}}}};
const REEF_ROSTER=['2910r','9128r','mk5n'];
const REEF_RINFO={'2910r':{num:'2910',name:'Jack in the Bot (2025)',loc:'Arm on a 2-stage elevator · placeholder arm on the MK5n base',tags:['Arm on 2-stage elevator','Wrist','Deep climb','Coral station mode']},
  '9128r':{num:'9128',name:'4414 HighTide clone (2025)',loc:'Elevator with an arm, scores over the back · placeholder arm on the MK5n base',tags:['2-stage elevator','Arm, no wrist','Ground intake','Scores front or back','No climber']}};
// called once on a REEFSCAPE page (sim_src.html, before RP is chosen): the drivetrain is the MK5n's
function reefRobots(){return {'2910r':Object.assign({},ROBOTS.mk5n,{key:'2910r',team:'2910',name:'2910 · Jack in the Bot (placeholder arm)',game:'reefscape',ss:REEF_SS['2910r']}),
  '9128r':Object.assign({},ROBOTS.mk5n,{key:'9128r',team:'9128',name:'9128 · HighTide clone (placeholder arm)',game:'reefscape',ss:REEF_SS['9128r']})};}
