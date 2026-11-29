/* =========================================================================
   REEFSCAPE robot profiles (M3). Data only (JSON-safe, no functions), so a later robot-import path can emit the same
   shape; 9128 (M4) is the second entry. Units as in the source tables: degrees and inches,
   converted where used (superstructure.js).

   2910 Jack in the Bot: a shoulder pivot with a telescoping 2-stage (cascade) arm and a wrist on its end (no elevator), deep
   climber. Numbers from Team 2910's own 2025 robot code (FRCTeam2910/2025CompetitionRobot-Public, MIT, credited in
   THIRD-PARTY-NOTICES; only numbers taken, no code): drivetrain, motion profiles, interlocks, climb sequence and the
   setpoints that agree with the CAD geometry (robot accuracy RA4-RA10 in docs/REEFSCAPE_DECISIONS.md). Code to this
   profile: arm = shoulder, wrist = 125 - code wrist (the code's STOWED 0 / 125 / 0 is the CAD's Stowed 0 / 0 / 0; MoSim
   used the same mapping), extension = code inches. Drawn from Team 2910's own CAD (assets/r2910_25.glb,
   pipeline/build_reef_robot.mjs): its own chassis, MK4i modules and bumpers, the arm, both telescoping stages and the wrist
   posed from the joints. The scoring poses L2-L4 and the reef algae poses are solved through the CAD kinematics (kin) so
   the drawn gripper holds the piece where the scoring hold pose is (bumper flush on a REEF face); the other holds come
   from the CAD gripper (kin).
   ========================================================================= */
const REEF_SS={'2910r':{kind:'superstructure',key:'2910r',team:'2910',dual:false,   // dual:false: holding either piece blocks the other's capture
 // Onshape configuration names (poses.json), for the later CAD measurement of the remaining poses
 onshape:{stow:'Stowed',coralStow:'Coral Transit',algaeStow:'Algae Transit',groundCoral:'Coral Ground Intake',
   stationCoral:'Coral Station Intake',l1Trough:'L1 Scoring',l2F:'L2 Scoring Forwards',l2B:'L2 Scoring Backwards',
   l3F:'L3 Scoring Forwards',l3B:'L3 Scoring Backwards',l4F:'L4 Scoring Forwards',l4B:'L4 Scoring Backwards',
   lowAlgaeF:'L2 Reef Algae Intake Forwards',lowAlgaeB:'L2 Reef Algae Intake Backwards',highAlgaeF:'L3 Reef Algae Intake Forwards',
   highAlgaeB:'L3 Reef Algae Intake Backwards',groundAlgae:'Ground Algae Intake',stackAlgae:'Mark Algae Intake',barge:'Net Algae Scoring',
   processor:'Processor Algae Scoring',climb:'Climb Start',climbed:'Climb Lock'},
 // Motion Magic (trapezoidal) profiles from the code, [cruise, acceleration], capped where the cruise is more than the
 // motors can turn (Kraken X60, ~100 rotor rev/s, through the code's gearing): shoulder 1000 deg/s -> 298 deg/s (120.83:1),
 // 600 deg/s^2; extension 5.08 m/s -> 3.24 m/s (0.032381 m a rotor rev), 10.16 m/s^2 (the carriage; each of the 2
 // stages does half); wrist 2000 deg/s -> 646 deg/s (55.71:1), 4500 deg/s^2; climber carriage 10 in/s, 40 in/s^2.
 // Before (MoSim PID): arm kP 0.5, max 3.9 rad/s (3.1 within 15 deg), wrist kP 1.5, max 12 rad/s, extension kP 10, kD 0.1,
 // 1.98 m/s a stage, climber kP 10, max 0.5 m/s. noWrap: the wrist never turns through -30 deg (MoSim; code wrist 155).
 joints:{arm:{prof:[298,600]},
         wrist:{prof:[646,4500],noWrap:-30},
         ext:{prof:[3.24,10.16],stages:2,cascade:true},
         climber:{prof:[0.254,1.016],stroke:7.5}},
 // the code's arm interlocks (ArmSubsystem): the extension stays in until the shoulder is within 40 deg of its target;
 // coming down from L4 (extension >= 35 in, target > 5 in shorter) the shoulder first swings into the robot (to 91 deg
 // from >= 93 over the back, 75 from <= 73 over the front) and only then does the extension come in; while the extension
 // is <= 27 in the wrist target is capped at code 130 deg (wristMin -5 here)
 lock:{extTol:40,l4:35,drop:5,back:[93,91],front:[73,75],wristBelow:27,wristMin:-5},
 // [arm deg, wrist deg (relative to the arm), extension in]; arm 0 = forward and level, positive up and over the top.
 // Code poses (ArmPoseConstants) where they agree with the CAD kinematics: stow STOWED, coral stow HOLD_CORAL_TELEOP, algae
 // stow HOLD_ALGAE, ground coral GROUND_CORAL_STRAIGHT, station STATION_CORAL, mark algae MARK_ALGAE, L1 trough
 // L1_CORAL_FRONT, L1 vertical L1_CORAL_BASE, L1 high L1_CORAL_TOP, net NET_ALGAE_PREP then NET_ALGAE, processor
 // PROCESSOR_ALGAE, climb CLIMB_COLLECT, climbed CLIMB_LOCK. Ground algae: the code's shoulder and extension (32 deg, 0)
 // with the MoSim wrist 200 (the code's 210 holds the algae 4 cm into the carpet with this kin).
 // Before (MoSim; climbed the CAD Climb Lock): coralStow 70.5/42.5/0, groundCoral 0/125/1.5, stationCoral 68/155/6,
 // stackAlgae 49/200/0, l1Trough 42.5/135/0, l1Vert 38/130/0, l1High 48/157/0, barge 90/155/38, bargePlace 90/155/43,
 // processor 2/100/0, climb 110/190/0, climbed 0/125/2.87.
 sp:{stow:[0,0,0],
  coralStow:[70.5,45,0],algaeStow:[90,145,0],groundCoral:[0,127,0],groundAlgae:[32,200,0],
  stationCoral:[69,156,5.6],stackAlgae:[49.31,206.38,0],l1Vert:[35,133,0],
  // L1 intake mode (hotdog, RA36): the code's horizontal coral path. Intake: GROUND_CORAL_HORIZONTAL (4 / -10 / 0); holding a
  // horizontal coral: L1_CORAL_FRONT (37 / 0 / 0, holdingCoral); L1: L1_CORAL_BASE (35 / -8 / 0, its auto-aligned L1 base,
  // 21 in from the tag). Before: l1Trough 37/125/0 (L1_CORAL_FRONT), l1High 43/145/0 (L1_CORAL_TOP), no horizontal intake.
  groundCoralH:[4,135,0],l1High:[37,125,0],l1Trough:[35,133,0],
  // L2-L4: the CAD kinematics (kin) solved for the scoring hold with the bumper flush (coral seat on the hold point, coral
  // axis along the branch). The code's L2-L4 poses (e.g. L4 back 100 / 146 / 40.5 in) hold the coral 0.17-0.27 m above
  // the seat with a different reach at each level (with the bumper flush L4 back is 0.12 m past the seat, L2 front 0.13 m
  // short: the real robot stops 22 in from the tag and drops the coral), so they are not used; nor is the CAD's L4 Scoring
  // Forwards (68 / 80 / 39.76, 0.06 m past). Before: l2F 38/11.5/11.4, l2B 115/20/0, l3F 51.8/28.5/22.9, l3B 98/10/16,
  // l4B 104.5/-25/42.5 (MoSim). L4 back place = L4 back: the code releases at the pose (MoSim lowered the arm 4.5 deg:
  // 93.22 / -41.89 / 36.98 here).
  // L2 back and L4 back are Team 2910's own code poses (RA19): the solved ones (l2B 145.9/-123.7/0.32, l4B 97.72/-46.89/
  // 37.48) needed the wrist past its -30 deg stop (the code's wrist runs about -21..156 here), reached the long way round.
  // Like the real robot the coral is held above the branch and dropped: it slides down from the tip (RA14). L2 back scores
  // from flush to 18 cm off the REEF; L4 back from 8 to 18 cm off (the code's auto-align stops about 13 cm off the face).
  l2F:[25.16,5.55,8.88],l2B:[107,3,0],l3F:[45.15,25.54,16.4],l3B:[104.57,14.96,6.91],
  l4F:[70.12,105.51,31.74],l4B:[100,-21,40.5],l4BPlace:[100,-21,40.5],
  // reef algae: the code's wrist (L2 / L3 REEF_ALGAE FRONT / BACK) with the shoulder and extension solved through kin for
  // the algae centre on the reef algae, bumper flush (the code's own put it 0.18-0.25 m further in at its 18 in approach).
  // Before: lowAlgaeF 69.6/-165/1.73, lowAlgaeB 87/23.5/1.5, highAlgaeF 76.2/194/14.01, highAlgaeB 88.65/20/18.92
  lowAlgaeF:[68.48,190,0.63],lowAlgaeB:[86.77,25,0.95],highAlgaeF:[76.37,195,14.25],highAlgaeB:[89.77,13,21.38],
  barge:[90,145,35],bargePlace:[90,145,40.5],processor:[0,100,0],climb:[110,200,0],
  climbed:[-5,110,3.25]},                // CLIMB_LOCK (the CAD's Climb Lock configuration: 0 / 125 / 2.87)
 climberSp:{climb:7.5,climbed:0},        // in: the climber carriage out to take the cage, back in once it has it (code)
 intake:{coral:{speed:84.6,acc:0.53,lost:2.76,zone:[0.30,0.30,0.20]},   // in/s, in, in; zone: full box size in m (robot heading frame) [placeholder]
         algae:{speed:39.4,box:[5,3,3],lostMul:3,zone:[0.40,0.40,0.40]}},
 stateSpeed:{coral:25,coralL1:10,algae:30},                             // in/s inside the end effector
 eState:{stow_front:0.10,stow_back:0.10,front_back:0.20,stow_L1:0.05},  // m of travel inside the effector [placeholder]
 release:{coralReef:3.333,coralL1Vert:1.333,coralTrough:0.667,algae:2.667},   // m/s exit speeds (MoSim's 5 / 2 / 1 / 4 N*s on its 1.5 kg pieces)
 placeGate:'pose',                       // the code releases once the arm is at its setpoint (no timed delay)
 // net shot (AS4): the code runs the top roller at +12 V as soon as the score starts, while the extension goes from
 // NET_ALGAE_PREP 35 in to NET_ALGAE 40.5 in, so the ball leaves mid-stroke (u: at half the move, where the trapezoidal
 // profile is fastest, about 1.2 m/s up) with the roller's push v [estimate: the code has no roller gearing or diameter;
 // MoSim's 4 N*s on 1.5 kg], out of the effector along the line from the wrist pivot to the ball (70 deg up), toward the
 // side that faces the net (the code snaps the heading to 0 or 180 deg, whichever is nearer)
 netShot:{v:2.667,u:0.5},
 placeTiming:{bargeWait:0,l4BackAfter:0.05,rollerMax:0.5},              // s (MoSim waited 0.075 s at the net)
 driveMul:{barge:0.4},                   // translation: the code drives at 0.4x at the net and 0x once climbed (MoSim: net 0.8, climb 0.5)
 station:{dropDist:1.35,interval:2.0,strength:3.333,var:0.667,rotVar:0.1,vertical:true,maxXOff:0.8},   // strength/var: m/s down the chute
 // deep climb (code): CLIMB_COLLECT with the climber carriage out 7.5 in; the cage in its roller (the hook here, 0.1 s) ->
 // the arm to -5 deg (wrist 110) with the extension in and the carriage back to 0; once the shoulder is below 0 deg
 // (lockBelow) the extension goes to CLIMB_LOCK's 3.25 in and driving stops. Hook place and lift [placeholder].
 climb:{latch:0.1,wingTol:3,lockBelow:0,hook:[-0.05,0,0.45],hookR:[0.12,0.15],lift:0.12,liftT:0.4},
 // CAD kinematics (cad/robots/2910/model.json, work/reefscape/robots/2910/NOTES.md): robot frame (x, z) metres at Stowed.
 // Arm pivot P (the code's own is x -10.25 in, z 13.25 in = -0.2603, 0.3366, marked "TODO UPDATE"); the wrist pivot W
 // rides the telescoping stages along the arm; the coral seat (centre, axis) and algae centre ride the wrist.
 // Seat = P + R(arm)(W - P + ext x) + R(arm - wrist)(seat - W). table: poses whose hold stays the field table.
 // coralH (RA36): a coral lying across the mouth (axis along y), Stowed frame: the nearest spot in front of the straight
 // channel (0.11 m toward the mouth, the -coralAx end, 0.01 m off its axis) with no vertex of the CAD's Intake & Wrist
 // inside the coral (|y| < 0.15; it fits between the side plates at +-0.152), beside the code's three front CANranges
 kin:{kind:'arm',pivot:[-0.2604,0.3239],wrist:[0.3683,0.1969],coral:[0.3945,0.3855],coralAx:[0.579,-0.815],algae:[0.088,0.593],coralH:[0.339,0.481],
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
 // MoSim 4414 V2: arm kP 0.2 and 5.25 rad/s. No wrist joint, no climber joint.
 // arm (RA15): one Kraken X44 through 12:48, 10:84 = 33.6:1: free 1385 deg/s (24.2 rad/s), so MoSim's 5.25 rad/s stays; its
 // velocity command had no acceleration limit, now 109 rad/s^2 (the motor at 5.25 rad/s, 0.9 a stage, against gravity
 // 16.3 N m, end effector 4.5 kg at 0.30 m + a coral 0.65 kg at 0.475 m, I 0.65 kg m^2 about the pivot [estimates])
 joints:{arm:{kP:0.2,kI:0,kD:0,max:5.25,slowMax:5.25,slowBand:0,slowStep:0,acc:109},
         // elevator (RA35, ReCalc-style linear model): two Kraken X44 (CAD stage 0 gearbox) through 10:40, 18:36 = 8:1
         // (luq), 18T #25 sprocket 1.4397 in PD (luq), cascade (carriage 2x stage 1), 8 lb net of the constant-force
         // springs (luq), 0.9 a gear stage, 60 A a motor, X44 as DT_MOT: carriage 3.62 m/s loaded (stage 1 1.81), 74 m/s^2 from rest;
         // the trapezoid's 82 m/s^2 reproduces the model's stop-at-height times (L2 0.063, L3 0.192, L4 0.375 s)
         ext:{prof:[3.62,82],stages:2,cascade:true}},
 // [arm deg, wrist deg (always 0: the gripper is rigid on the arm), extension in]
 sp:{stow:[110,0,0],coralStow:[110,0,0],l1High:[110,0,0],     // CAD Stow (block 160): the stowed gripper holds a coral
  groundCoral:[270,0,7.85],                                     // CAD Coral Ground Intake (block 0, carriage 0.199 m)
  cradle:[270,0,7.85],                                          // the rest pose once play starts (luq): the arm down at the indexer cradle, the gripper wheels on a coral lying there (CAD Coral Ground Intake = the hand-off, NOTES section 5)
  stationCoral:[270,0,7.85],                                    // no station pose in the CAD: the ground intake takes the feed
  l1Trough:[169.75,0,0],l1Vert:[169.75,0,0],                    // CAD L1 (block 100.25)
  // L2 / L3: the CAD poses (block 127.5 / 120.75), whose coral has its lower end on the branch tip with the bumper flush.
  // With the coral gripped rigidly they cannot be lined up with the seat: the seat is 0.574 m out (0.584 with the bumper
  // 1 cm off), the gripper reaches 0.475 m (0.0985 m short even with the arm level, the coral then upright against a 35
  // deg branch): once let go the coral slides down the branch from its tip onto the seat (RA14, scoring.js).
  // L4 (RA39): the CAD pose again (block 105 / 255: the arm 15 deg above level, carriage 50.25 in), the coral 0.20 m above
  // its seat with its lower end just over the branch tip. All three are the pose just before placing (luq: "the cad
  // positions were it when it is right about to place"); Place then lowers the mechanism onto the branch (placeDrop).
  l2B:[142.5,0,3.25],l3B:[149.25,0,21],l4B:[165,0,50.25],
  l2F:[37.5,0,3.25],l3F:[30.75,0,21],l4F:[15,0,50.25],          // forward: the rear arm angle mirrored (NOTES section 7)
  // the drop poses (RA39, placeDrop): L2 / L3 the carriage 1.5 in lower, the arm as it is (L2 keeps 1.75 in, L3 forward
  // stays above the guard's 0.46-0.49 m hold band). At the CAD poses the coral's lower end is already at the tip (1.9 cm
  // short to 0.9 cm past it along its axis, bumper 1 cm off) and the coral is 17-24 deg off the 35 deg branch, so going
  // straight down presses its bore onto the pipe within 0.05-0.31 in: the rollers let it go there and it turns and slides
  // on by itself (SP2) while the carriage finishes the drop. L4: the seat pose
  // solved through kin with the bumper flush (RA1: arm level, block 90 / 270, the coral upright round the branch 1.5 cm
  // from its axis, 2.5 cm 1 cm off, carriage 1.198 / 1.192 m): the carriage 3.07 in lower and the arm 15 deg down.
  l2BDrop:[142.5,0,1.75],l3BDrop:[149.25,0,19.5],l4BDrop:[180,0,47.18],
  l2FDrop:[37.5,0,1.75],l3FDrop:[30.75,0,19.5],l4FDrop:[0,0,46.94],
  groundAlgae:[207.15,0,0],                                     // CAD Algae Ground Intake (block 62.85)
  barge:[124.25,0,53.25],bargePlace:[124.25,0,53.25],           // CAD Net Scoring (block 145.75, carriage 1.353 m)
  lowAlgaeB:[180,0,14.8],highAlgaeB:[180,0,30.7],               // derived: arm level to the rear, the held algae (0.709 m down the arm: at the algae poses it sits out on the wheels, RA29) at the reef algae height
  algaeStow:[90,0,1.6],stackAlgae:[195,0,7],processor:[195,0,2],   // MoSim 4414 (arm 180 / 75 / 75 deg, 1.6 / 7 / 2 in)
  // front algae poses (luq, AS1): the rear ones mirrored (arm 180 - a, same carriage), checked against the CAD meshes
  // (NOTES section 9). The net and reef algae mirror as they are (the intake folded up first, as for forward coral). The
  // mirrored processor (-15 deg, 2 in) puts the gripper into the folded intake's ramp, or the ball onto the deployed
  // intake's star wheels, so the front processor holds the arm level over the deployed intake (carriage 0: ball centre
  // 0.533 m, inside the opening's 0.583 m limit); the front mark pose mirrors with the intake deployed (folded, the gripper
  // hits it). No front ground algae: the arm meets the intake whether folded or deployed (the rear pose stays).
  lowAlgaeF:[0,0,14.8],highAlgaeF:[0,0,30.7],bargeF:[55.75,0,53.25],bargePlaceF:[55.75,0,53.25],
  processorF:[0,0,0],stackAlgaeF:[-15,0,7]},
 // poses reached over the rear: their hold point (and release direction) is the front one mirrored. The algae scoring
 // and reef algae poses come in both sides (front: the F names); the side follows the heading (ss.as, AS2).
 rear:{l1Trough:1,l1Vert:1,groundAlgae:1,processor:1,stackAlgae:1,barge:1,bargePlace:1},
 // L3 forward (NOTES section 7): swinging the arm through the front at carriage rise 0.45-0.58 m hits the e-chain mount
 // on stage 0, and with the arm forward the carriage must not pass 0.46-0.49 m. So the arm swings forward only above
 // 0.58 m (raise first with the arm held, swing, then lower) and comes back the same way. fwd: arm angles below this
 // are "forward"; safe: where the arm waits while the carriage passes the band; heights in metres of carriage rise.
 // low (AS1, CAD meshes, NOTES section 9): a forward arm below 36 deg needs the carriage at 0.254 m (10 in) or more with
 // the intake folded (level, it clears the folded intake's wheels from 9 in), below -8 deg 0.14 m with it deployed (the
 // ball at -15 deg clears the star wheels from 5 in)
 guard:{fwd:75,safe:110,swing:[0.45,0.58],hold:[0.46,0.49],over:0.60,tol:2,low:{fold:[36,0.254],down:[-8,0.14]}},
 placeGate:'pose',                         // MoSim 4414: a piece is released only once the joints are at the place pose
 // Place at L2-L4 (RA39, luq: "make 9128 go down when placing, not just outtake"): the mechanism moves from the level's pose
 // (the CAD pose just before placing) to its drop pose (sp <pose>Drop) at the joints' own speed, carrying the coral down
 // onto the branch; the rollers let it go just before its bore bears on the pipe, as it reaches the stop, meets a pipe or
 // coral outside the bore or (not threaded) has its end at the tip, once the drop is done, or after tmax s
 // (reefDropContact). The mechanism stays down (it does not go back up into the coral).
 placeDrop:{tmax:0.5,nearDeg:2,nearIn:0.5,wait:1.0},   // RA41: near = the level's pose reached for the drop; wait: a blocked pose's queued Place starts its drop after this (s, joints and robot still)
 // luq 2026-11-26: Stow is only the starting configuration (match start, reset, robot swap, with the intake folded up);
 // from the driver's first input on, every return to stow (Stow, letting go of Intake, after placing) goes to the cradle
 home:'cradle',
 // super cycling (luq): with an algae in the end effector the front intake still takes a coral into the indexer cradle
 // (cradle: where it lies, robot frame x 0.003 / z 0.206 m, along the robot: the 0.324 m slot, floor z 0.149 m, NOTES
 // section 5; the gripper seat at the cradle pose is 5.2 cm above it); once the algae is gone the gripper takes it
 superCycle:true,cradle:{x:0.003,z:0.206},
 // four-bar intake fold (RA15): one Kraken X44 (7758 rpm free, 4.11 N m stall, non-FOC: CTRE's dyno data, the sim's DT_MOT)
 // through 9:36, 16:40, 14:56 = 40:1 to the BICEP pivot A (the CAD's gearbox: its 56t gear is on A), so the intake (the
 // short rocker C-D) turns 137.75 deg for 18.335718 deg of bicep (luq, 2026-11-26; the CAD measured 18.56), 5.7-22x as fast (toggle at both ends). At full voltage, 0.9 a
 // gear stage, the intake 3.0 kg with its centre 0.17 m from D [estimate: no mass in the CAD]: up (stow) 0.27 s, down
 // (deploy) 0.30 s; the profiles below give those times, intake deg/s and deg/s^2. Before: 500 / 3000 both ways (0.44 s).
 // Redone 2026-11-26 (RA18) with luq's 18.335718 deg bicep travel and the intake's centre of mass pointing forward-down
 // when deployed (36 deg below level: the pivot D sits 0.31 m up, the deployed roller at the floor 0.34 m ahead), so
 // gravity helps the slapdown once the intake tips over the top: four-bar + X44 model -> 0.240 s up, 0.211 s down.
 // keepDown (AS1): forward poses that need the intake deployed (the arm reaches low over it); the arm waits back until it is
 fold:{up:[1563,9530],down:[2114,12025],keepDown:{processorF:1,stackAlgaeF:1}},
 // coral capture zone: 0.30 m deep from the bumper to past the floating roller, 0.60 m wide (its 5 in 30A star wheels span
 // y +-0.324 m): the soft 30A wheels (mu about 1.0-1.2 on PVC, an estimate; no published 30A-on-PVC figure was found) grip
 // a coral touching any of them, off-centre or at an angle (no angle check: the pull turns it to the gripper), and give a
 // few mm (roller sq 0.003 m) with no bounce (the deployed intake's contact has restitution 0)
 intake:{coral:{speed:80,acc:0.53,lost:2.76,zone:[0.30,0.60,0.20]},   // MoSim 4414 speeds (80 / 40 in/s); zone 0.30 x 0.30 x 0.20 before (as 2910)
         algae:{speed:40,box:[5,3,3],lostMul:3,zone:[0.40,0.40,0.40]}},
 /* the floating roller (luq: the first, front-most roller, swings up 20.950804 deg about its own shaft). CAD
    (9128_default_bumpers.glb, intake deployed): plates pivot on the hex shaft at x 0.4525, z 0.3125 (bearings x
    0.437-0.468, z 0.297-0.328); ten 5 in star flex wheels (30A) on a 1.25 in tube, centre x 0.5805, z 0.1745, radius
    0.0625 m (wheel box x 0.518-0.643, z 0.113-0.236), y +-0.324. Wheel bottom 0.113 m over the carpet at rest (a lying
    coral is 0.1143 m: the soft wheels squeeze it), 0.167 m at full lift (centre x 0.621, z 0.229). x1 / z0 / z1 / hw:
    the deployed intake's box past the bumper (to the wheels' front, from the low stub roller z 0.014 to the plates' top);
    floorZ: a coral centre below this lies on the carpet; fall: the roller drops back at 300 deg/s [estimate]; n: table steps */
 roller:{pivot:[0.4525,0.3125],c:[0.5805,0.1745],r:0.0625,max:20.950804,n:64,sq:0.003,hw:0.324,x1:0.643,z0:0.014,z1:0.34,floorZ:0.09,fall:300},
 stateSpeed:{coral:25,coralL1:10,algae:30},
 eState:{stow_front:0,stow_back:0,front_back:0,stow_L1:0},            // the gripper holds the coral where it scores it
 release:{coralReef:3.333,coralL1Vert:1.333,coralTrough:0.667,algae:2.667},  // m/s, as 2910 (the scoring was tuned on these)
 // net shot (AS4): at the net pose the gripper's two 3 in 30A flex wheels, which pinch the ball from both sides, drive it
 // off the end of the arm (along the arm, 55.75 deg up toward the net). CAD drive train: Kraken X44 (7758 rpm free) 12t ->
 // 18t belt, 14t -> 50t gears, 15t -> 30t and 15t -> 30t belts = 21.43:1, so the wheels' surface runs 1.44 m/s at free
 // speed (the ball's exit speed, an upper bound); u: released at the pose (MoSim waits 0.075 s, bargeWait)
 netShot:{v:1.44,u:0.98},
 placeTiming:{bargeWait:0.075,l4BackAfter:0.05,rollerMax:0.5},
 driveMul:{barge:0.6},                                                 // MoSim 4414: x 0.6 at the net
 station:{dropDist:1.35,interval:2.0,strength:3.333,var:0.667,rotVar:0.1,vertical:true,maxXOff:0.8},   // strength/var: m/s down the chute
 // placeholder drawing (model.js 'elevator'): CAD kinematics, robot frame metres. Stage 0 on the left (y 0.235), the
 // arm pivot on the carriage (z 0.533 stowed), the coral seat 0.475 m and the tip 0.545 m down the arm; the four-bar
 // intake turns about D (x 0.300, z 0.314), deployed flat to x 0.643, stowed 137.7 deg up.
 draw:{kind:'elevator',pivotZ:0.5334,postY:0.235,stage0:[0.10,1.066],arm:0.545,seat:0.475,intakeD:[0.2996,0.3141],intakeLen:0.36,
   intakeUp:{l2F:1,l3F:1,l4F:1,l2FDrop:1,l3FDrop:1,l4FDrop:1}},   // luq 2026-11-26: deployed in every state but the forward scoring poses (before: also stow, coral / algae stow, L1 high)
 // CAD kinematics (NOTES sections 3-4): arm pivot on the carriage at z 0.5334 + carriage rise, the coral seat 0.475 m and
 // the algae 0.621 m down the arm (RA25: luq "pinch the algae more, have it fill the arc": the ball, r 0.2032, nested in the
 // end effector's cutout, its surface on the notch bottom 0.418 m down the arm (notch circle centre 0.475, radius 0.058, in
 // the gripper plates; the CAD's 0.709 put it on top of the gripper wheels); the foam overlaps the wheels by up to about
 // 0.10 m, a squeeze that is drawn, not simulated) (axis perpendicular to the arm in the swing plane); the four-bar intake joints A-D.
 // RA29: only when carried; at the poses that reach for or score it (algaeOut) it is out on the wheels at the CAD's
 // 0.709 (algaeReach): pinched in, the ball cannot reach past the rear bumper (0.438 + 0.203 = 0.641 m > 0.621) or the
 // carpet at the ground pose, and the CAD net check (3 cm over the net) needs it there.
 // The holds come from the CAD gripper (its block-CAD poses put the coral on the branch tips with the bumper flush),
 // except the ground / station pickup: the four-bar intake at the front takes the coral (the gripper then picks it from
 // the indexer cradle in the robot's middle), so the capture point stays in front of the bumper (table). At the reef the
 // coral is where the gripper holds it and leaves from there. coralOff: the coral centre 0.003 m along its axis from the
 // notch (toward the end that points forward with the arm down): the indexer cradle that hands it to the gripper is a
 // 0.324 m slot (rear stop x -0.159, front mount 0.165) for the 0.3016 m coral, so +-0.011 m (measured from the CAD
 // export; the CAD has no coral of its own).
 kin:{kind:'elevator',pivot:[0,0.5334],seat:0.475,algae:0.621,algaeReach:0.709,
   algaeOut:{groundAlgae:1,stackAlgae:1,processor:1,lowAlgaeB:1,highAlgaeB:1,barge:1,bargePlace:1,
     lowAlgaeF:1,highAlgaeF:1,bargeF:1,bargePlaceF:1,processorF:1,stackAlgaeF:1},armRest:110,fold:137.75,
   bar:{A:[0.189,0.148],B:[0.197,0.294],C:[0.319,0.330],D:[0.2996,0.3141]},table:{groundCoral:1,stationCoral:1},
   coralOff:0.003}}};
const REEF_ROSTER=['2910r','9128r','mk5n'];
const REEF_RINFO={'2910r':{num:'2910',name:'Jack in the Bot (2025)',loc:'Telescoping arm with a wrist · Team 2910 CAD and code · SDS MK5n R1',tags:['Telescoping 2-stage arm','Wrist','Deep climb','Coral station mode']},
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
  // 2910: bumper 0.851 x 0.800 m (the code's Choreo bumpers 0.85 x 0.80), frame 28 x 26 in, wheel centres (+-0.2889,
  // +-0.2635) = the code's 22.75 x 20.75 in. From Team 2910's code (Spectre config, MIT): mass 142 lb = 64.41 kg; drive
  // MoI 6.0 kg m^2 (its Choreo file; its PathPlanner 22.9 needs a radius of gyration of 0.60 m, more than the 0.58 m
  // half-diagonal of the bumpers, so it cannot be right). Drivetrain (luq, 2026-11-27, RA34): SDS MK5n at R1 (7.03:1, 4 in
  // wheel, steer 287:11), Kraken X60 drive, Kraken X44 steer, from the Settings' module table, so the free speed is the
  // MK5n R1 model's 4.540 m/s and the full turn rate 4.540 / 0.391 m = 11.61 rad/s. Before (RA9, from the code): 7.03125:1
  // on a 3.9 in wheel with kSpeedAt12Volts 4.3865 m/s (v12), turn rate 11.217 rad/s, MK4i steering (150/7) on X60s; those
  // overrides are gone. The CAD still draws its own MK4i modules (ownMods). Before RA9: 62 kg, 7.26 kg m^2 (estimates),
  // MK4i L3 6.12:1 on 4 in, 17.1 ft/s free (MoSim 17 ft/s).
  // Bumpers (RA37, luq: "use 2910's CAD bumpers"): the CAD's own bumpers (foam and plywood of 21-04 Bumpers Assy, their
  // V-notched ends and chamfers as drawn), nativeBumpers: the CAD foam green is recoloured to the alliance red / blue at load;
  // the CAD carries no lettering, so the sim's "2910" sits on each side. Before: rebuilt as pads (RM8).
  '2910r':{model:'r2910_25',finish:'real',ownMods:true,nativeBumpers:true,mass:64.41,moi:6.0,cgH:0.20,height:0.476,heightCAD:0.476,belly:0.04,bumperBottom:0.0127,
    modX:0.2889,modY:0.2635,hx:0.4254,hy:0.4001,frameHX:0.356,frameHY:0.330,drive:{type:'swerve',mod:'mk5n',ratio:'R1',dm:'krakenX60',sm:'krakenX44',tread:'grip',ctl:'auto'}},
  // 9128: bumper 34.5 in square, frame 28 in, SDS MK5n (Kraken X60 drive, X44 steer) at (+-0.2889, +-0.2889), R1 7.03:1
  // (luq, 2026-11-27, RA34: 4.540 m/s free, 11.11 rad/s full turn; before R2 6.03:1, 5.296 m/s, 12.96 rad/s); its
  // CAD bumpers with the "9128" lettering (nativeBumpers: on blue the fabric is luq's dark navy bumperHex 0x021835, set on the
  // material at load (the GLB keeps the CAD's 0x1f3fbf); on red the alliance red; the lettering stays the CAD's white).
  // Body 0.40 m: frame, indexer and the static intake mount; the elevator tower (1.067 m) does not push pieces (a coral
  // released at the reef from the gripper above the frame must not be shoved by a 1 m box)
  '9128r':{model:'r9128_25',finish:'real',ownMods:true,nativeBumpers:true,bumperHex:0x021835,mass:60,moi:7.53,cgH:0.25,height:0.40,heightCAD:1.067,belly:0.04,bumperBottom:0.022,
    modX:0.2889,modY:0.2889,hx:0.438,hy:0.438,frameHX:0.3556,frameHY:0.3556,drive:{type:'swerve',mod:'mk5n',ratio:'R1',dm:'krakenX60',sm:'krakenX44',tread:'grip',ctl:'auto'}}};
// called once on a REEFSCAPE page (sim_src.html, before RP is chosen)
function reefRobots(){const mk=(k,team,name)=>Object.assign({},ROBOTS.mk5n,REEF_CHASSIS[k],{key:k,team,name,game:'reefscape',ss:REEF_SS[k]});
  return {'2910r':mk('2910r','2910','2910 · Jack in the Bot'),'9128r':mk('9128r','9128','9128 · HighTide clone')};}
// the robot's CAD model did not load (missing file, network): draw it the old way, the MK5n base with the placeholder arm
// (the chassis numbers stay the robot's own); the caller then loads the MK5n base (loadCad). True when a profile changed.
function reefModelFail(model){let hit=false;for(const k in ROBOTS){const P=ROBOTS[k];if(P.game==='reefscape'&&P.model===model){P.model='mk5n_base';P.ownMods=false;P.nativeBumpers=false;delete P.finish;hit=true;}}return hit;}
