/* =========================================================================
   REEFSCAPE robot profiles (M3). Data only (JSON-safe, no functions), so a later robot-import path can emit the same
   shape; a second robot (4414 / 9128, M4) is one more REEF_SS entry. Units as in the source tables: degrees and inches,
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
 release:{coralReef:5,coralL1Vert:2,coralTrough:1,algae:4,mass:1.5},    // N*s, kg
 placeTiming:{bargeWait:0.075,l4BackAfter:0.05,rollerMax:0.5},          // s
 driveMul:{climb:0.5,climbed:0.5,barge:0.8},                            // translation only
 station:{dropDist:1.35,interval:2.0,strength:5,var:1,rotVar:0.1,vertical:true,maxXOff:0.8},
 climb:{latch:0.1,wingTol:3,extFollow:0.65,hook:[-0.05,0,0.45],hookR:[0.12,0.15],lift:0.12,liftT:0.4},  // hook x behind the back bumper [placeholder]
 draw:{pivot:[-0.20,0.30],armBase:0.62,wrist:0.12}}};   // placeholder drawing only (scoring uses the hold poses, superstructure.js)
const REEF_ROSTER=['2910r','mk5n'];
const REEF_RINFO={'2910r':{num:'2910',name:'Jack in the Bot (2025)',loc:'Arm on a 2-stage elevator · placeholder arm on the MK5n base',tags:['Arm on 2-stage elevator','Wrist','Deep climb','Coral station mode']}};
// called once on a REEFSCAPE page (sim_src.html, before RP is chosen): the drivetrain is the MK5n's
function reefRobots(){return {'2910r':Object.assign({},ROBOTS.mk5n,{key:'2910r',team:'2910',name:'2910 · Jack in the Bot (placeholder arm)',game:'reefscape',ss:REEF_SS['2910r']})};}
