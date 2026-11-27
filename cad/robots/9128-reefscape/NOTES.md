# 9128 2025 REEFSCAPE (4414 HighTide clone): CAD analysis notes

Analysed 2026-11-24 from one Onshape GLB export of the full "top level assembly" in its default state
(`work/cad/9128-reefscape/9128_reefscape_default.glb`, git-ignored; source and export options in `SOURCE.md`).
Per luq: **no climber**, and **every scoring position comes from the block-CAD assembly** (`poses.json`), applied
to this one mesh. Machine-readable results: `setpoints.json`. Scripts (throwaway, outside the repo):
`r9_*.mjs` in the session scratchpad `robots/` folder.

## 1. File contents

- glTF 2.0 binary, 144,938,104 bytes, generator "ONSHAPE BY PTC INC, 1.224", extension `PTC_onshape_metadata` only.
- 3,638 nodes (1,768 mesh nodes), 348 meshes, 35,105 primitives, 84 materials, no textures.
- 7,785,552 triangles as drawn (instanced), 2,480,074 unique triangles, 2,251,971 unique vertices.
- Every sub-assembly node has an identity transform; each part node carries its own world transform.
- Top-level sub-assemblies (triangles drawn / part meshes):

| Node | Name | Triangles | Parts | Moves? |
|---|---|---|---|---|
| 1 | drivetrain <1> | 2,817,158 | 450 | static (frame, 4 SDS MK5n, PDP 2.0, battery) |
| 925 | indexer <1> | 775,722 | 256 | static (funnel rollers, "cradle") |
| 1853 | intake top level assembly <1> | 1,470,404 | 341 | four-bar ground intake |
| 2558 | elevator top level assembly <1> | 2,178,458 | 522 | stage 0 static, stage 1 and carriage slide |
| 1451 | end effector <1> | 543,810 | 199 | the arm and gripper, rotates |

- Materials are Onshape colour materials (name = the colour numbers; `baseColorFactor` = 8-bit sRGB / 255). Most
  triangles are dark grey 55,55,55 (material 3: wheels, rollers, pulleys), light grey 225,231,236 (0: fasteners), and
  dark 33,33,33 (31: arm tube, bellypan, carriage plates). This first export has no bumpers; the 2026-11-25
  re-export `9128_default_bumpers.glb` adds them (section 6).

## 2. Robot frame

- robot (x, y, z) = GLB (z, x, y); the GLB is "Y up". Same mapping and angle convention as `cad/robots/2910`.
- **Origin**: the GLB origin already sits at the frame centre on the floor: the 0.711 m bellypan and the SWYFT frame
  rails (centres at +-0.343, outer edges +-0.3556) are centred on it, and the wheel treads touch z = 0.000.
- **Forward (+x) = GLB +Z = the ground-intake side.** The intake folds out over the front rail; the stowed intake
  ends flush with the front rail. All scoring (reef, net, algae pickup) happens over the **rear** (-x): the arm swings
  in the x-z plane and every scoring angle points it rearward (section 3). +y (left) is the elevator side; the battery
  is on the right (y = -0.24).
- Frame 28 x 28 in (0.711 m). Swerve: SDS MK5n, 4 in wheels (radius 0.0508), wheel centres at (+-0.2889, +-0.2889),
  wheelbase = trackwidth = 0.578 m.
- Bumper outline (from the bumper re-export, section 6): x, y +-0.4380 m (34.5 in square), z 0.022 to 0.149 m;
  agrees with the block "Reef" mate (17.25 in).
- Height in stow: **1.067 m** (end-effector wheels; stage 1 top 1.066). Stowed footprint x +-0.356, y +-0.364
  (the intake side plates are 8 mm wider than the frame).

## 3. Moving groups

There is only one export, so the moving groups were found from the assembly structure and the joint hardware, not
by comparing exports:

- **Elevator stage 1** (node 2559): linear, +z, rides stage 0. Rise = (-0.375 - Stage1Slider in) x 0.0254 m;
  0 to 0.676 m.
- **Carriage** (node 2748): linear, +z, rides stage 1. The block relation "Linear 1" (ratio 1) makes it move as far
  again on stage 1, so carriage rise = 2 x stage 1 rise (0 to 1.353 m). Confirmed three ways: the L4 branch tip
  falls on the coral's axis, the Net Scoring algae clears the net top by 3 cm, and the arm-down handoff puts the
  gripper's wheels on a coral lying in the indexer cradle. With rise = 1 x stage 1 all three fail: the coral ends
  0.53 m below the L4 tip, the algae 0.44 m below the net top, and the wheel axles 2 cm below the cradle floor.
- **Arm** (node 1451, the whole "end effector" sub-assembly): rotary about the robot +y axis through the centre of
  the two 6 in X-contact bearings in the carriage (x 0.000, z 0.5334 + carriage rise; the 84T arm gear shares the
  centre). Block "Arm Revolute": 0 = straight down, 90 = horizontal to the rear, 180 = straight up. The mesh's arm
  parts are rotated exactly 160.000 deg about +y, which is the block Stow value, so the mesh is at Stow and
  rotY_fromMesh = ArmRevolute - 160. Nesting: arm on carriage on stage 1 on stage 0.
- **No wrist**: the gripper is rigid on the arm. Gripper (arm-down frame, from the pivot): wheel axles 0.506 m down
  the arm (two 5 in shafts at y = +-0.086), tip 0.545 m. A coral seats in a round notch in the "gripper" plates,
  centre 0.475 m down the arm, its axis perpendicular to the arm in the swing plane.
- **Intake**: a four-bar on "intake static" (1879): bicep (2092) pivots at A (0.189, 0.148), forearm (1854) joins
  B (0.197, 0.294) to C (0.319, 0.330) on the intake, and the intake (2181, with the floating roller 2487) is the
  rocker turning about D (0.300, 0.314) (x, z in m). Links AB 0.146, BC 0.127, CD 0.025, AD 0.200 m. The block
  "Intake Pivot" is the intake-on-static joint (a 137.7 deg bicep turn is impossible in this linkage). The mesh has it
  deployed (0 deg); Stow = 137.749 deg = rotY -137.75 about D, which leaves the intake flush with the front rail
  (x 0.123 to 0.356, z 0.265 to 0.698); the bicep then turns -18.4 deg about A.
- Static: drivetrain, indexer, elevator stage 0, intake static. The e-chain and elevator string are static meshes
  and will not follow the elevator.

## 4. Setpoint table

Elevator = carriage rise above stow; arm = block value and rotation from stow (about +y); intake = block value.
Coral and algae are the held game-piece centres in the robot frame (y = 0 for all). No wrist, no climber.

| Pose | Carriage rise m (stage 1) | Arm block deg (from stow) | Intake deg | Coral centre x, z (m) | Algae centre x, z (m) |
|---|---|---|---|---|---|
| Stow | 0.000 (0.000) | 160 (0) | 137.749 | -0.163, 0.980 | -0.243, 1.200 |
| Coral Ground Intake | 0.199 (0.100) | 0 (-160) | 0 | 0.000, 0.258 | - |
| L1 | 0.000 (0.000) | 100.25 (-59.75) | 0 | -0.467, 0.618 | - |
| L2 | 0.083 (0.041) | 127.5 (-32.5) | 0 | -0.377, 0.905 | - |
| L3 | 0.533 (0.267) | 120.75 (-39.25) | 0 | -0.408, 1.310 | - |
| L4 | 1.276 (0.638) | 105 (-55) | 0 | -0.459, 1.933 | - |
| Algae Ground Intake | 0.000 (0.000) | 62.85 (-97.15) | 0 | - | -0.665, 0.192 |
| Net Scoring | 1.353 (0.676) | 145.75 (-14.25) | 0 | - | -0.399, 2.472 |

Coral axis = (cos a, 0, -sin a) for block arm angle a; coral half-length 0.151 m. Algae is held 8 in (0.203 m)
down the arm from the wheel axles, and 9.5 in at the ground pickup (the block "Algae" mate offsets). Tallest pose:
Net Scoring, 2.372 m. Furthest reach behind the frame: L1, x = -0.547 (0.19 m past the frame, 0.11 m past the bumper).
Missing from the block assembly (M3 must derive them, they are not CAD values): coral station, processor, low and high
reef algae, climb.

## 5. Cross-checks

**Reef** (rear bumper flat on blue face A/B, centreline on branch A; robot centre 1.270 m from the reef centre;
n = distance from the reef centre along the face normal):

| Level | Branch tip n, h | Coral centre n, h | Centre to tip | Tip along coral axis | Tip off the axis | Coral / branch angle |
|---|---|---|---|---|---|---|
| L2 | 0.778, 0.793 | 0.893, 0.905 | 0.161 m | 0.159 m | 0.023 m | 52.5 / 35 deg |
| L3 | 0.778, 1.196 | 0.862, 1.310 | 0.141 m | 0.140 m | 0.014 m | 59.3 / 35 deg |
| L4 | 0.780, 1.829 | 0.811, 1.933 | 0.109 m | 0.109 m | 0.004 m | 75 / 90 deg |

All three tips lie on (or within 2.3 cm of) the held coral's axis, at or just past its lower end (half-length
0.151 m): the coral is placed onto the branch. L1: the coral hangs nearly vertical, its low end 12 mm above the
trough top (0.457 m) and 5.6 cm inside the face plane. The block "Reef" mate offset (17.25 in out, 6.5 in across) is
exactly the bumper half-width and the branch offset (0.1651 m vs 0.1643 m in `field_reef.json`).

**Other checks**: Net Scoring algae bottom 2.269 m vs net top 2.239 m. Algae Ground Intake algae centre 0.192 m (a
resting algae is 0.203 m) and 2.4 cm clear of the rear bumper. Coral Ground Intake: the coral seat is 5.2 cm above a
coral lying in the indexer cradle (floor 0.149 m, walls +-0.061 m) and the wheel axles (0.227 m) straddle it.

**MoSimulator (private notes section 5.5)**: compared, see the analysis report. Its numbers are not copied here
because this folder is not git-ignored and decision F7 keeps MoSim internals out of the public repo. In short: its
ground-intake angle and L4 place angle agree with the CAD, its other angles and its elevator heights use different
zeros or a different robot version, so the CAD values above are the ones to use (luq's instruction).

## 6. Bumpers

Re-exported 2026-11-25 as `work/cad/9128-reefscape/9128_default_bumpers.glb` (148,880,468 bytes; `SOURCE.md`).
The first export had none because the top-level "bumpers <1>" instance is hidden in the workspace; the configuration
("battery and bumpers" = true) was already right. Every part of the first export is unchanged (identical world
matrices), so sections 1 to 5 still hold, but **node indices shift** in the new file: drivetrain 1, indexer 927,
**bumpers <1> 1493**, end effector 1734, intake top level assembly 2138 (intake static 2166, forearm 2139, bicep
2381, intake 2472, floating roller 2786), elevator top level assembly 2859 (stage 1 2860, carriage 3051). The new
file also contains 12 hidden "Origin Cube" reference cubes (drop them) and a few hidden shafts/bearings/spacers.

Bumper parts (robot frame, metres; materials are Onshape colour names, RGB 0-255):

| Part (node name) | Count | Material (RGB) | Extent |
|---|---|---|---|
| **PE Foam** (mesh `mesh15195_mesh`) | 4 L-shaped corner pieces, one per quadrant | `0.007843_0.094118_0.207843_0.000000_0.000000` (2,24,53 navy), used only by these 4 nodes | outer face +-0.4380, inner face +-0.3586 (3.1 in deep), z 0.022 to 0.149 |
| Aluminum Bracket V32 FINAL v1 (`mesh14742_mesh`) | 4 | `0.960784_0.960784_0.964706_...` (245,245,246), bumper-only | +-0.3683, z 0.022 to 0.149 (backing frame) |
| "1", "2", "8", "9" (`mesh14709/15112/15163/15136_mesh`) | 4 each | white `1.000000_1.000000_1.000000_...` (also used by 222 non-bumper nodes) | flat on the outer faces at +-0.4380, z 0.032 to 0.139: the team number "9128" on all four sides |
| Final Bumper Block V71 v1 | 8 | 198,199,199 | mounting blocks at the frame, z 0.070 to 0.085 |
| PEM CLA-0420-3, #10-32 Wing Nut, 1/4-20 x 1-1/4 SHCS | 64, 8, 16 | 154,165,175 / 234 grey / 55 grey | hardware at the frame rail |

**Bumper outline: x and y +-0.4380 m (34.5 in square, 3.25 in beyond the 28 in frame), bottom z 0.022 m, top
z 0.149 m (5 in tall).** The CAD foam colour is navy (2,24,53).

For the game (alliance recolour to `ALLI.blue` 0x2350d8, like the 2026 9128, through `bumperShell`/`buildRealRobot`
which picks meshes whose material name is `bumper`): tag the **4 "PE Foam" nodes** (equivalently, the material
`0.007843_0.094118_0.207843_0.000000_0.000000`, which nothing else uses) as `bumper`. Leave the white "1/2/8/9"
number meshes white, tagging them by node name (their material is shared with 222 other parts, so do not retint by
material). The brackets, blocks and hardware sit inside the foam and can stay as they are or be dropped.

## 7. Forward scoring (added 2026-11-25)

luq asked for forward (intake-side) reef poses: the rear arm angle mirrored to the front, the intake retracted, and a
check whether the arm hits the intake on L2. These are **not block-CAD values**; they are the L2/L3/L4 rear poses with
the arm direction's x flipped (block a -> 360 - a, i.e. -a, reached by swinging over the top from Stow), the same
elevator value, and the intake at its stow value 137.7491. Stored as `L4 Forward`, `L3 Forward`, `L2 Forward` in
`setpoints.json`, details in `forwardCheck` there.

| Pose | Stage 1 slider in (carriage rise m) | Arm block deg (from stow) | Coral centre x, z (m) | Closest at final pose | Direct swing from Stow at that height |
|---|---|---|---|---|---|
| L4 Forward | -25.5 (1.276) | 255 = -105 (+95) | 0.459, 1.933 | 54 mm (arm mount to stage 1 brace) | clear, min 42 mm |
| L3 Forward | -10.875 (0.533) | 239.25 = -120.75 (+79.25) | 0.408, 1.310 | 10 mm (arm mount to a stage 0 bearing, same as rear L3) | **contact** at 220-222.5 deg |
| L2 Forward | -2 (0.083) | 232.5 = -127.5 (+72.5) | 0.377, 0.905 | 19 mm (arm mount to stage 1 tube, same as rear L2); intake 32 mm | clear, min 19 mm |

Method: real meshes of `9128_default_bumpers.glb` posed with the kinematics above (stowed four-bar intake, elevator
stages, arm), plus a held coral (0.3016 x 0.1143 m cylinder) at the gripper seat; exact triangle-to-triangle distance
from the arm, gripper and coral to the intake, bumpers, frame, indexer and elevator stages 0/1, at the final pose and
every 2.5 deg of the swing from Stow (160) over the top. The elevator string and e-chain meshes are left out (static
meshes that do not follow the elevator; with them in, even the existing rear poses touch). Parts within 0.12 m of
the arm axis (84T gear, bearings) are the same at every angle: 12.7 mm from the stage 1 tube, as in the rear poses.

- **L2: clear, the arm does not hit the retracted intake.** The closest swinging part is the arm tube, 32 mm above
  the stowed intake's 5 in star wheel; the coral is more than 60 mm from everything. Margins: the carriage could be
  40 mm lower, or the arm 12.7 deg lower (to 245.2), before the arm tube touches the intake.
- **L3: final pose clear, direct swing not.** Swinging forward at L3 height, the arm's Kraken X44 (on the far side of
  the pivot from the gripper) passes the fixed e-chain mount at the top of stage 0 (z about 1.02-1.05 m); contact
  is a few mm deep. Safe order: raise (arm at Stow) to carriage rise >= 0.58 m (stage 1 slider <= -11.79 in), swing
  forward there (>= 10.5 mm clear), lower to L3 with the arm held (>= 9.3 mm clear). Do not swing low and raise: with
  the arm forward the Kraken hits the mount at carriage rise 0.465-0.485 m. The real e-chain leaves that mount, so
  treat the band as a keep-out.
- **L4: clear** at the final pose and along the swing.
- **Reach** (front bumper flat on a reef face, centreline on the branch): the coral position mirrors exactly, so it is
  identical to the rear check in section 5 (tip 3.4 / 13.7 / 22.9 mm off the coral axis for L4 / L3 / L2).
- Side finding: near carriage rise 0.40 m the arm-hub "encaser plate" touches a stage 0 1/2 in hex shaft even with
  the arm at Stow, so it does not depend on the arm angle; possibly one of the hidden shafts in this export.

## 8. Floating roller and the algae arc (added 2026-11-26)

Measured from `9128_default_bumpers.glb` (robot frame, intake deployed, arm at the export's Stow):

- **Floating roller** (`intake floating  roller <1>`, 27 parts kept): two "floating roller plate"s (x 0.416-0.599, z
  0.157-0.338, y +-0.352..0.359) pivot on a 1/2 in rounded hex shaft in flanged bearings at x 0.437-0.468, z 0.297-0.328:
  pivot x 0.4525, z 0.3125, axis y. Ten 5 in Star Flex Wheels (30A) on a 1.25 in polycarbonate tube (x 0.564-0.596, z
  0.160-0.192): wheel box x 0.518-0.643, z 0.113-0.236, so centre x 0.5805, z 0.1745, radius 0.0625 m, 0.188 m from the
  pivot; y +-0.324. luq: it swings up 20.950804 deg. Wheel bottom over the carpet: 0.112 m at rest, 0.136 m at 10 deg,
  0.167 m at 20.95 deg (centre x 0.621, z 0.229). A lying coral (0.1143 m) fits under it. The roller is the model
  joint `roller` (child of `intake`).
- **Low stub rollers** of the intake (fixed on it): x 0.504-0.540, z 0.014-0.050.
- **Gripper side plates** (`gripper` x2, the plane of the arm and y, 6 mm thick, 0.028 m either side of the arm's
  centre line): along the arm 0.255-0.538 m from its pivot, y +-0.107. Their top edge has the coral notch, a circle of
  radius 0.058 m centred 0.475 m down the arm (bottom 0.418 m), between two lobes with 3 in 30A flex wheels (centres
  y +-0.086, 0.506 m down the arm, radius 0.038). A carried algae is held with its surface on the notch bottom: 0.621 m
  down the arm; at the algae poses it sits on the wheels at the CAD's 0.709 (decisions RA25, RA29).

## 9. Front algae poses and the net shot (added 2026-11-27)

luq: front algae poses, "just mirrored of the rear one". Checked like section 7: real meshes of
`9128_default_bumpers.glb` posed with the kinematics, the held algae as a 0.2032 m sphere out on the gripper wheels
(0.709 m down the arm), exact triangle distances from the arm, gripper and ball to the intake (folded or deployed),
bumpers, frame, indexer and elevator stages 0 / 1 (string and e-chain left out, as in section 7; the e-chain band is the
joint guard's). Profile arm angle a (0 forward level, + up) = 270 - block. "19.1 mm" below is the arm mount to the stage 1
tube, the same at every arm angle and in the existing rear poses. Script: `alg_check.mjs` (session scratchpad, `robots/`).

| Pose (profile arm deg, carriage in) | Intake | Closest (arm / ball) | Result |
|---|---|---|---|
| Low reef algae front (0, 14.8) | folded | 19.1 mm / > 60 mm | clear, mirror kept |
| High reef algae front (0, 30.7) | folded | 19.1 mm / > 60 mm | clear, mirror kept |
| Net front (55.75, 53.25) | folded | > 60 mm / > 60 mm | clear, mirror kept |
| Processor front, mirrored (-15, 2) | folded | **gripper into the intake ramp** | contact |
| Processor front, mirrored (-15, 2) | deployed | 14.7 mm / **ball on the 5 in star wheels** | contact |
| Processor front, arm level (0, 0 and 1) | deployed | 19.1 mm / > 60 mm | clear: used (ball centre 0.533 m, inside the opening's 0.583 m limit) |
| Mark algae front, mirrored (-15, 7) | folded | **gripper onto a 2 in flex wheel** | contact |
| Mark algae front, mirrored (-15, 7) | deployed | 19.1 mm / 54.9 mm | clear: used, intake deployed |
| Ground algae front, mirrored (-27.15, 0) | folded | **arm shaft into a 4 in star wheel**; ball 2 mm from the bumper foam | contact |
| Ground algae front, mirrored (-27.15, 0) | deployed | **arm plate and ball on the 5 in star wheels** | contact: no front ground algae |

Swings (5 deg steps, arm + ball): 90 -> 0 at 14.8 in folded clear; 90 -> 0 at 1 in deployed clear; 90 -> -15 at 7 in
deployed clear (at 1.6 in the ball meets the star wheels at -15); 195 -> 0 at 1 in deployed (processor rear <-> front)
clear; 180 -> 0 at 14.8 in folded (reef algae rear <-> front) clear; 124.25 -> 55.75 at 53.25 in folded (net rear <->
front) clear, 54.2 mm (the arm's Kraken X44 to the stage 1 brace). With the intake folded a low forward arm hits it: at
1.6 in every angle from 35 down to 0 deg touches (the arm tube on the 5 in star wheel). Keep-outs from height scans:
level (0 deg) touches the folded intake's 2 in flex wheel up to 8 in of carriage and clears from 9 in; 30 deg clears from
4 in; with the intake deployed, -15 deg clears from 5 in (ball 21 mm from the star wheels), -10 deg at 2 in and -5 deg at
1 in clear. The profile's `guard.low` keeps a forward arm below 36 deg at >= 10 in folded, below -8 deg at >= 5.5 in
deployed.

Gripper drive (for the net shot), from the part names and positions in the end effector: a Kraken X44 on the far side
of the pivot (0.129 m) with a 12t pulley, a 210T 5 mm belt down the arm to an 18t pulley (0.354 m; centre distance from
the belt length 0.487 m, matching 0.129 + 0.354) on a shaft with a 14t gear, two meshing 50t gears (0.389 m, y +-0.032:
0.064 m apart = their pitch diameter, so they counter-rotate the two sides), 15t pulleys -> 50T belts -> compound 30T /
15T idlers (0.436 m) -> 50T belts -> 30t pulleys on the wheel shafts (0.506 m, y +-0.086) with two 3 in 30A flex wheels
each. Ratio 18/12 x 50/14 x 30/15 x 30/15 = 21.43:1; at the X44's free 7758 rpm the wheels turn 362 rpm, a 1.44 m/s
surface speed. The shafts are perpendicular to the side plates (the arm-y plane), so the wheels pinch the ball from both
sides and drive it along the arm.

## Uncertainties

- Elevator zero: the mesh is taken as Stow (Stage 1 = -0.375 in) because the carriage sits on the bottom of stage 1
  and stage 1 on the bottom of stage 0. If the mesh were at 0 in instead, every carriage height is 19 mm higher.
- Arm sign: the mesh's 160.000 deg equals the block Stow value; if the top-level mate measured the other way the
  scoring side would flip. The reef, net, handoff and algae-floor checks all pass with this sign, so it is very
  likely right.
- Coral seat and algae points are measured from the gripper geometry and mate offsets, not from a CAD coral or algae
  in the top-level assembly (it has none). Expect +-1 cm.
- Bumper outline and height are measured from the CAD bumper re-export (section 6).
- The intake four-bar joint centres are bushing bounding-box centres (+-1 mm).
