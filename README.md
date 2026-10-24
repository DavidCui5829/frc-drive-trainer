# FRC Drive Trainer — 2026 REBUILT edition

A browser driver-training simulator for teams 5829 and 9995. You stand behind the driver station glass on the official
2026 REBUILT field and drive a swerve robot whose physics come from the real robot code and logs:

- **Drive base:** SDS MK5n R2 with Kraken X60 drive / Kraken X44 steer, simulated from `TunerConstants.java` and fitted to
  the team's own SysId logs (voltage control, current limits, wheel slip, battery sag, 100 Hz CAN 2.0 timing).
- **Field:** official FIRST field CAD (REBUILT elements + AndyMark perimeter) for both the visuals and the collision map,
  including the bumps you drive over and the trench you drive under.
- **Robots:** 5829 (Goldfire4, wide rear shooter + slapdown intake + sliding hopper) and 9995 (Offseason-Kraken, turret +
  rack-and-pinion intake), built from each team's CAD, with mechanisms that behave like their robot code
  (shot lookup tables, auto-aim, hood tuck under the trench, intake/hopper state machines).
- **Game:** fuel on the floor and in the hopper, shooting with drag and backspin lift, hub scoring with the alliance shifts
  and hub lights, full practice matches (20 s auto + 2:20 teleop) with the G303 start rule, drills, a training plan, a
  defender bot, an FRC-broadcast score bar and a hanging arena screen.
- **Two drivers on one screen:** local splitscreen (two controllers, or controller + keyboard, or both on the keyboard).
- **Looks:** optional *Realistic graphics* (ambient occlusion, bloom, anti-aliasing, sharper shadows, haze), a loading
  screen so the game opens fully rendered, and the AwtyBots green-and-gold theme.

Live copy: <https://drive-trainer-5829.vercel.app>

Everything is one HTML file plus a handful of compressed models. No server and no install: open `dist/index.html`.

---

## Contents

1. [Quick start](#1-quick-start)
2. [Controls](#2-controls)
3. [Repository layout](#3-repository-layout)
4. [How the simulator is put together](#4-how-the-simulator-is-put-together)
5. [Where every number comes from](#5-where-every-number-comes-from)
6. [Asset pipeline: CAD → web models](#6-asset-pipeline-cad--web-models)
7. [Testing](#7-testing)
8. [Deploying](#8-deploying)
9. [**Next year: porting to a new game**](#9-next-year-porting-to-a-new-game)
10. [Drivetrain calibration from SysId logs](#10-drivetrain-calibration-from-sysid-logs)
11. [Troubleshooting and known limits](#11-troubleshooting-and-known-limits)

---

## 1. Quick start

```bash
python3 build.py            # writes dist/index.html (self-contained, ~6.7 MB)
open dist/index.html        # or double-click it; Chrome or Edge recommended (gamepad + rumble)
```

The page shows a loading screen (REBUILT fills in gold while the field, robots, collision maps and shaders load), then
the **main menu**: Singleplayer · Multiplayer · Drills · Training plan · Settings · Controls. *Singleplayer* has the robot
card (with *Change* → the roster), alliance, mode, station/view, toggles (net, defender, sound, realistic graphics) and a
full-field map to drag your starting spot (hold `J`/`L` to turn it). `Esc` brings the menu back at any time (the sim pauses
while it is open).

Plug in an Xbox-style controller and press any button so the browser can see it. Keyboard works too.

Requirements for working on it (not for playing it):

| Tool | Used for |
|---|---|
| Python 3 | `build.py`; numpy + Pillow for `pipeline/make_fieldmap.py`; numpy for the calibration scripts |
| Node 20+ and `npm install` | the CAD → model pipeline and the Playwright tests |
| Chromium (`npx playwright install chromium`, or set `CHROME_PATH`) | headless tests |
| Vercel CLI (`npx vercel`) | deploying the hosted copy |

---

## 2. Controls

The gamepad mapping matches the robots' `RobotContainer` bindings so practice transfers to the real robot.

| Xbox controller | Action | Keyboard | Action |
|---|---|---|---|
| Left stick | Drive, field-centric | W A S D | Drive |
| Right stick X | Rotate | J / L, Q / E, ← / → | Turn left / right |
| LT (hold) | Intake (stays deployed) | Left Shift (hold) | Intake |
| RT (hold) | Shoot, aims itself | Space (hold) | Shoot, aims itself |
| RB (hold) | Outtake | O | Outtake |
| LB | Retract intake (team robots) / reset heading (bare drive base) | G | Retract intake |
| A (hold) | X-brake | X | X-brake |
| B (hold) | Point wheels at left stick | Z / Right Shift | Half speed |
| Start | **Restart the match** (robots, fuel, clock, score) | F | Reset heading |
| D-pad ↓ | Reset heading | Enter (results screen) | Next match |
| X | Reset robot | R | Reset robot |
| View | Change camera | C | Change camera |
| D-pad ← → | Change driver station | 1 2 3 | Driver station |
| Y | Hide / show UI | U | Hide / show UI |
| D-pad / A / B in the menu | Move / pick / back | Esc · P · H | Menu · pause · controls card |

**Splitscreen** (Multiplayer → Splitscreen). Pick each player's robot and the input layout: *Auto* (two controllers: one
each; one controller: P1 keyboard + P2 controller; none: both on the keyboard), *P1 keyboard · P2 controller*, *Two
controllers* or *Both on keyboard*. Each player's inputs only reach their own robot.

| | Player 1 (left) | Player 2 (right) |
|---|---|---|
| Drive / turn | W A S D · Q / E (or J / L) | arrow keys · `,` / `.` |
| Intake · shoot · brake | Left Shift · Space · X | Right Shift · Enter · `/` |
| Camera | C | `\` (or the controller's View button) |

Fuel, hubs, score and the match clock are shared; each driver has their own robot, battery, camera and station.

**Online** (Menu → Online): host a room and share the 4-letter code or the invite link, or join one. Up to six
drivers, each on their own computer; the host's page runs the match and the others see it in real time with their own
robot predicted locally. The room screen shows both alliances' stations (move, switch alliance), robots, ping, the
starting spots, and the host's Start / End match. Every join step has a time limit and a clear message if it fails.
Details: [docs/ONLINE_MULTIPLAYER.md](docs/ONLINE_MULTIPLAYER.md).

**Keyboard keys are rebindable** in Settings → Keyboard (stored as `KeyboardEvent.code`, so they follow the key's
position on any layout). The arrows and J / L also turn unless you bind them to something else. Settings → Controller
picks the controller (*Auto* = first connected), flips A/B and X/Y, and sets rumble strength (pulses at most every
0.35 s while intaking) and the stick deadzone.

**On-screen while driving:** only the broadcast scoreboard and the controller box (bottom right). Drill buttons, the
drill/shot panel and speed/battery can be turned back on in Settings → Display; otherwise set things up in the menu
(Esc) before you start. Match phases and shifts show on the scoreboard and with the field audio, with no text pop-ups: the shift countdown
is the bold strip inside the timer box, in the colour of the alliance whose hub is live.

### Settings

Full-screen, tabbed like the FRC sims: **General** (robot, field, team, driver name, net, match and practice options),
**Display** (graphics, driver-station view, on-screen panels), **Robot** (mass, grip, TunerConstants drivetrain values,
fresh battery), **Keyboard** (rebinding), **Controller**. Off/On toggles, sliders with live values and ‹ › selectors;
every change saves at once. *Reset* resets only the open tab (*Reset controls* on the Keyboard and Controller tabs).

### Leaderboard and driver name

On the first visit the page asks for a driver name (Skip is fine; change it later in Settings → General or on the
Leaderboard screen). Your best **practice match** score (single player) and your best **drill** times post
automatically, per robot, and only with stock drivetrain settings (no higher `kSpeedAt12`, grip, current limits, custom
rotation rate or speed limit). Menu → Leaderboard shows the top 50 per board, filterable by robot.

The backend is one Vercel function, `deploy/api/lb.js`, on a public Vercel Blob store (`drive-trainer-leaderboard`,
connected to the project, which gives the function `BLOB_READ_WRITE_TOKEN`). Every score is its own tiny blob whose
path carries the data (`lb/<board>/<value>_<robot>_<name hex>_<time>.txt`), so a read is one `list()` call and two
drivers posting at once never overwrite each other; a driver's older, worse entry is deleted. The leaderboard only
works on the hosted copy (the single-file build shows "online only"). Scores are not authenticated: it is a team
practice board, not an anti-cheat system.

---

## 3. Repository layout

```
src/sim_src.html          THE simulator: HTML + CSS + JS in one file (~2,400 lines). Edit this.
assets/                   Build-ready models the page loads (output of pipeline/)
  field_m.glb / .json     field visuals; json = fuel positions + AprilTag poses pulled from the CAD
  fieldmap.png            2 cm collision + terrain grid (see 4.3)
  mk5n_base.glb           bare MK5n drive base
  mk5n_mods.glb           MK5n modules (Kraken X60 + X44) with separate steer nodes
  r5829.glb / r9995.glb   team robots with their moving parts as comp_0, comp_1, comp_2
build.py                  src + assets -> dist/index.html, dist/standalone.html, dist/vercel/
deploy/vercel.json        static hosting config (cache headers)
pipeline/                 Node scripts that turn CAD exports into assets/ (section 6)
  import_robot.mjs, import/  team robot importer: CAD + robot code -> robots/<key>/ (6.6)
robots/<key>/             imported robots: robot.json (input), profile.json + report.md (+ model.glb); build.py adds them
src/robot_import.js       adds imported robots to the menus (build.py injects it)
  inspect/                measuring helpers used while tuning (footprints, widths, node trees, materials)
cad/                      the raw inputs the assets were built from
  field/andymark_perimeter.glb        FE-2026-03 AndyMark perimeter assembly (REUSABLE NEXT YEAR)
  field/rebuilt_2026_field_elements.glb  FE-2026 REBUILT playing field (game-specific)
  drivebase/mk5n_drivebase.glb        Onshape export of the MK5n drive base
  robots/9995/  robots/5829/          AdvantageScope custom-asset exports (config.json + model*.glb)
  robots/5829/painted.glb             fully painted Goldfire4 used only to transfer colours
tests/                    headless Playwright checks + offline three.js copies in tests/vendor/
tools/calibration/        WPILOG reader and the fits that produced the drive/steer constants, with the logs
```

---

## 4. How the simulator is put together

`src/sim_src.html` is plain JavaScript on three.js r128 (loaded from cdnjs/jsdelivr) with no build step. The build only
injects the assets. Search for these section banners in the file:

| Section (comment banner) | What lives there |
|---|---|
| `settings` | `DEFAULTS`, localStorage key `drivetrainer5829`, migrations (`_v`, `_mv`) |
| `constants` | `K` (drivetrain physics constants), `FIELD` (16.54 × 8.07 m) |
| `REBUILT 2026 field ... and robot profiles` | `RB` (field element positions), `ROBOTS` (every robot parameter) |
| `starting position` | `START_LINE`, presets, `startPose()`, `startLegal()` (G303) |
| `field map` / `robot vs CAD obstacles` | loads `fieldmap.png`, builds signed distance fields, robot-vs-field contacts |
| `bump terrain` | rigid-body support plane over the bumps, per-wheel loads, high-centering |
| `physics: robot` | `makeBot`, `spawnPlayer`, CTRE `SwerveRequest` handling, steer controller, `physBot` (4 kHz) |
| `collisions` | impulses, robot-robot contact over the full bumper outline |
| `REBUILT gameplay` | fuel states, hopper physics, intake, outpost, hub phases, mechanisms from the team code, shooting |
| `drills` / `training drills` / `defender AI` | targets, gates, aim, snaps, cycles, coach calls, training plan; the defender (4.8) |
| `input` / `simulation loop` | keyboard + gamepad, fixed-step loop |
| `venue`, `CAD assets`, `robot assembly`, `cameras`, `HUD` | rendering |
| `UI wiring` / `main menu` / `starting position picker` | toolbar, menu, start map |

### 4.1 Time steps

| Loop | Rate |
|---|---|
| Robot rigid body, motors, tires (`physBot`) | 4 kHz |
| Steer controller | 1 kHz; CANcoder feedback 100 Hz (CAN 2.0) or 1 kHz with the *Pro + CAN FD* setting |
| Module targets from the drive request | 100 Hz (250 Hz with Pro) |
| Robot vs field / robot vs robot collisions | 1 kHz |
| `robotPeriodic` (driver input, mechanisms, shooter) | 50 Hz, like the roboRIO |
| Hopper fuel / air fuel / floor fuel | 500 Hz / 500 Hz / 250 Hz (floor fuel sleeps when still) |

### 4.2 Drive physics (per module, every 4 kHz tick)

- **Drive motor:** Kraken X60 DC model (`R`, `kT`, `ke` from the motor curve and the measured kV), voltage control
  (`VoltageOut`, open loop like the team code), stator limit = slip current 120 A, supply limit 40 A, both applied by
  lowering the voltage the way the Talon does. Battery: 12.65 V open circuit with adjustable internal resistance; brownout at 6.75 V.
- **Tire:** linear slip stiffness (`Cl`, `Ct`) clipped to a friction circle μ·N, with μ_slide = 0.86 μ. N comes from the
  terrain solver plus **weight transfer**: the CG sits `cgH` above the carpet, so accelerating loads the rear wheels and
  braking loads the front (≈73 % rear at full throttle, ≈78 % front under hard braking for 5829).
- **Steer:** Kraken X44 through 287:11 with back-EMF and 60 A stator / 35 A supply limits, a motion-profile reference
  (fitted from 16 logged module moves), then TunerConstants Slot0 kP/kD/kS/kV on stale CANcoder feedback.
- **Body:** mass = robot + fuel in the hopper (0.215 kg each), inertia likewise; `SwerveRequest.FieldCentric` with
  MaxSpeed = kSpeedAt12Volts and MaxAngularRate 0.75 rot/s, 10 % deadband.

### 4.3 Field collision and terrain

`fieldmap.png` is an 840 × 420 grid (2 cm cells) over the field. Red+green = height of the lowest obstacle surface in the
cell (mm, 16 bit), blue = drivable bump height (mm). At load the page builds signed distance fields for the player (its
real height, so a 22.46 in robot hits the 22.25 in trench), the defender, and the fuel. Robots are checked along their
bumper outline every 2.5 cm; the deployed intake/hopper adds its own outline. On the bumps a support-plane solver finds
how the robot rests on wheels, belly pan and bumpers (it can high-centre), and the plane tilts the robot and the hopper fuel.

### 4.4 Game pieces and scoring (REBUILT)

Fuel is a 0.15 m foam ball, 0.215 kg. 456 fuel: 360 in the neutral zone, 24 per depot, 24 per outpost (positions from the
CAD, `assets/field_m.json`). States: `floor` → `held` (simulated inside the hopper in the robot frame: gravity with tilt,
the robot's acceleration and turning, ball-ball contact, walls, a belt that feeds the shooter) → `air` (quadratic drag +
backspin lift, fitted per robot to the team's time-of-flight / roller-speed tables) → `hub` (scored, exits the hub) →
back to `floor`. Matches follow the 2026 manual (TU22): 20 s AUTO (the robot runs a simple auto: back up and shoot its
8 preloaded fuel; every match starts on a fresh battery), a 3 s scoring delay, then TELEOP 2:20 = 10 s transition, four 25 s shifts and a 30 s end game. The
alliance that scored more in AUTO has its hub **inactive in Shift 1** (tie: random), then the hubs alternate. Fuel still
counts for 3 s after a hub turns off and for 3 s after the match ends. Hub lights follow Table 5-3: solid = active,
pulse = 3 s warning, white chase during the transition = this hub starts inactive, off = inactive.

**Hopper net** (Settings → Hopper net, both team robots): a loose cargo net stretched across the open top of the hopper
and pinned at the rim (5829: the whole open top; 9995: only the gap between the fixed top cover and the intake's top
plate, `netZone`). Fuel that fits through the opening can stack above the walls and pushes the net up into a dome
(`hopCeil`), which adds capacity; while fuel bulges the net above the rim the robot is too tall for the trench (the
collision switches to the taller map for the net footprint). The alliance slots on the score bar only show real drivers
(you, player 2 in splitscreen); the empty ones are left for online players later.

**Sticks:** the team robots use YAGSL's `SwerveInputStream.deadband(0.1)` (per axis, rescaled), like their
`RobotContainer`, so a drifting stick inside the band commands nothing; the bare MK5n keeps CTRE's request deadband.
**Auto:** the robot runs its preload auto until the driver touches any input, then the driver has it for the rest of AUTO.
**Turret (9995):** tracks the hub in the alliance zone and the ferry spot in the neutral zone all the time (15 cm hysteresis
at the zone lines); RT only fires. **5829 hopper:** slides out at the match start and stays out; only the slapdown
retracts. **Trench:** 5829 has no trench lock: with its hood up it backs into the trench as a hard stop and shoots
(once aligned it keeps firing for as long as RT is held); 9995 tucks its hood near the trench (team code, 0.8 m
buffer). **Hood collision:** each hood's top height is read from the CAD at five hood angles, so a raised hood (5829 up
to 0.62 m, 9995 up to 0.59 m, turning with the turret) hits the 0.565 m trench roof where the hood really is; stowed,
both fit under. **Hub:** fuel bounces off the rim, falls down the clear funnel and counts at the sensors 0.32 m below
the opening. **Fuel in the air** hits field structures using the top-height map (`fieldtop.png`).
**Match audio** (`assets/audio/`): start, end of auto (End then Resume), every shift change, 30 s warning, end of match,
Match Result before the results screen. **Results screen:** blue/red scores, winner banner, AUTO/TELEOP fuel and fuel into
an inactive hub (tower climbs and fouls are not simulated), team cards for the real drivers.

### 4.6 Splitscreen (two drivers, one page)

The sim keeps its per-robot state in a handful of globals (`player`, `RS`, `RP`, `battery`, `stick`, `S`, `camera`,
the collision maps, the robot mesh). A splitscreen driver is a *context* object holding its own copies;
`useCtx(c)` points the globals at it before that driver's input, mechanisms, physics and hopper run (`stepSplit`), and
`renderSplit` draws the scene twice with scissored viewports. Fuel, hubs and the match run once. Player 2 gets a copy of
the settings with its own robot, alliance, station and start spot (`startSplit`). This is also the shape online
multiplayer would use: one context per remote driver.

### 4.7 Realistic graphics

Opt-in (`S.realistic`). Loads three r128's post-processing scripts from the CDN on first use (`loadPP`): SAO ambient
occlusion, Unreal bloom, gamma, FXAA, a light vignette; 4096 sun shadows redrawn every frame with a normal bias; a thin
arena haze. The effect render targets use a 24-bit depth buffer (the default 16-bit one z-fights on the field panels),
and r128's `SAOPass` has a bug on its depth-texture path (it passes the flag instead of the texture) that `buildPP`
patches. Off by default; Graphics: Auto still lowers resolution if the frame rate drops.

**Lighting (always on):** a dim hemisphere ambient, a warm key light from the stage truss that casts the shadows, two
soft spot-light pools over the field that fall off toward the walls, a cool back light that rims the robots, and an
environment map of a dark hall with overhead fixtures for reflections. ACES filmic tone mapping.

**Carpet:** `assets/carpet.jpg` + `carpet_n.jpg`, a seamless 512 px tile (~16 cm of carpet) made from a photo of grey
loop-pile field carpet: lighting and local contrast flattened, then made tileable with minimum-error seam cuts
(image quilting) instead of cross-fades so the loops stay sharp; the normal map comes from the same height field.

**Friction:** wheel tread on carpet μ = 1.15 (MK5n 4 in wheels with nitrile tread; published values for nitrile and
similar treads on FRC carpet are about 1.1–1.2), elastic up to the friction circle, then sliding friction that falls off
gently with slip speed. Fuel rolling on carpet decelerates at 0.55 + 0.25·v m/s² (rolling-resistance coefficient
≈ 0.056 plus pile drag), so a ball rolled at 3 m/s stops after about 4.4 m; landing keeps 32 % of the vertical speed
and 72 % of the horizontal speed.

### 4.8 Defender

`defenderBrain()` drives the opposing robot and `defenderRules()` referees it (tests can replace the brain; the referee
still runs). The defender sees the driver with a reaction delay and extrapolates their velocity, leads toward whatever the
drill or game says they want next (target, gate, loading station), and guards: it shadows the driver between them and the
score pose in Cycles, or their hub once they carry fuel or are in their alliance zone. It drives around field elements
with A* on a 25 cm grid over the collision map (bumps cost 3×; below 2.5 m/s it cannot climb them, so it uses the trench
lanes) and keeps its bumpers square to the lane while doing so. Settings → General → *Defender skill* sets reaction time,
prediction, lead, guarding and ramming speed (Easy / Normal / Hard); *Defender speed* is its top speed.

Rules it follows (2026 Game Manual, TU22) and the referee checks:

| Rule | What the defender does |
|---|---|
| G418 3-count on PINS | A PIN = contact, driver held under 0.3 m/s, defender pushing. It breaks off early enough to be 72 in (1.83 m) away before 3 s and stays away until the count ends (more than 3 s at 72 in, or either robot 72 in from the PIN start). Referee: MINOR FOUL past 3 s, MAJOR every further 3 s |
| G420 TOWER protection | Last 30 s: keeps off a driver whose bumpers touch their tower. Referee: MAJOR FOUL per contact |
| G403 AUTO | Stays on its own side of the CENTER LINE. Referee: MAJOR FOUL for crossing, plus one per contact while across |
| G416 | Closing speed near the driver is capped (no ramming) |

Fouls credit the driver's alliance (MINOR 5, MAJOR 15, Table 6-6) on the results screen; the leaderboard keeps the fuel
score only. Settings → Display → *Defender foul pop-ups* turns the on-screen foul note off.

### 4.5 Robot profiles (`ROBOTS` in `sim_src.html`)

| Key | Meaning |
|---|---|
| `mass`, `moi`, `cgH` | kg (with battery + bumpers), kg·m², CG height m. From the team PathPlanner settings and code |
| `modX`, `modY` | module positions (m) |
| `hx`, `hy` | half size over bumpers (m), from the CAD footprint |
| `frameHX/HY`, `belly`, `bumperBottom`, `height` | frame half size, belly pan and bumper clearance, overall height (trench) |
| `kind` | `none` / `turret` / `dumper`, picks the mechanism code |
| `cap`, `hop{...}` | hopper capacity and box (x0..x1, y0..y1, floor, top), extension, entry, feed |
| `netZone{x0,x1,slide}` | where the hopper net spans (default: the whole hopper top, following the hopper slide) |
| `finish:'real'` | map the CAD colours to real finishes (`realFinish`: aluminium, anodised, rubber, polycarbonate, plywood) |
| `intake{...}` | type (`slide`/`slapdown`), capture zone, width, rate (fuel/s) |
| `app{...}` | collision outline of the deployed intake/hopper (`hw` rollers for fuel, `hwW` sides for walls/robots) |
| `turret{...}`, `push{...}`, `dump{...}` | turret pose/limits/slew; 9995 pushout positions; 5829 shooter lanes |
| `shot{...}` | drag `k`, lift, shooter position, LUT ranges, tolerances, flywheel model, feed rate, trench tuck zone, and the hub/ferry hood + RPM lookup tables copied from the team code |

---

## 5. Where every number comes from

| Value | Source |
|---|---|
| Drive ratio 6.0268:1, steer 287:11, 2 in radius wheels, modules ±10.875 in, kSpeedAt12Volts 5.30 m/s, slip current 120 A, supply 40 A, steer 60 A/35 A, steer kP 80 kD 0.25 | `TunerConstants.java` (copy in `tools/calibration/reference/`) |
| MaxAngularRate 0.75 rot/s, 10 % deadband, A brake, B point, LB seed | MK5n `RobotContainer.java` |
| Drive kV 0.1145 V/rps, kS 0.04 V; steer profile fit (135° in ~107 ms, 45° in ~57 ms) | SysId logs of 2026-10-22 (`tools/calibration/`) |
| 5829: 58.97 kg, 6.905 kg·m², CG 8 in, 27 in frame, 34.6 in over bumpers | Goldfire4-Rookie `Constants.java` + PathPlanner `settings.json`, CAD |
| 9995: 57.0 kg, 7.8 kg·m², 32.2 × 37.2 in over bumpers (CG height estimated) | Offseason-Kraken (NTX) PathPlanner `settings.json`, AdvantageScope README, CAD |
| Hood/RPM tables, ferry targets, zones, trench tuck, turret limits −353°..+53°, pushout 0.305/0.1116/0.0824 m, agitation, 0.8/0.5 drive scaling, slapdown behaviour, 3 s slow retract | the two team repos (`awtybots/Goldfire4-Rookie`, `awtybots/Offseason-Kraken` branch NTX) |
| Field positions (hubs, bumps, trenches, tower, depot, outpost, starting line), fuel layout, AprilTags | official field CAD + 2026 Game Manual (zone 158.6 in deep, G303 start rule, 8 fuel preload) |

Hood angles in the team code are measured from the horizontal and the exit angle is `90° − hood`
(Offseason-Kraken: "Hood angle = 90 - ball_exit_angle").

---

## 6. Asset pipeline: CAD → web models

Install once: `npm install` (repo root). All scripts take paths as arguments; run them from `pipeline/`.

### 6.1 Field (visuals + fuel/tag positions)

Export the official field assemblies from Onshape as **GLB** (units metres): the game's playing field and the AndyMark
perimeter. Then:

```bash
cd pipeline
ABS=0.0015 SLOPPY=1.0 node build_field.mjs ../cad/field/rebuilt_2026_field_elements.glb ../cad/field/andymark_perimeter.glb \
  ../assets/field_m.glb ../assets/field_m.json 0.01 0.01 0.09
```

What it does: reads both GLBs; records every node named `GE-26900: Fuel` as a fuel position and every `AprilTag … Vinyl`
part as a tag; drops carpet, seaming, scoring table and the welded perimeter (from the element file); merges parts into
one mesh per colour (clear polycarbonate panels become a transparent material: thin perimeter panels, plus the parts
matched by `CLEAR` — the hub's lower front/rear panels and funnel, the tower's upper plastic; `DROP` removes the tower
vinyl, which z-fights once simplified); simplifies each part with an error
budget per element type (hubs 10 mm, bumps 20 mm, guardrails/stations/trench/tower/outpost 8 mm, other 5 mm); quantizes
and meshopt-compresses. Args after the paths: weld/simplify ratio, error, and the minimum part size kept (m).
CAD axes: x toward the blue wall, origin at field centre; the page converts with `x = 8.27 + x_cad, y = 4.035 − y_cad`.

### 6.2 Field collision grid

```bash
node raster.mjs ../cad/field/rebuilt_2026_field_elements.glb ../cad/field/andymark_perimeter.glb /tmp/fm
python3 make_fieldmap.py /tmp/fm ../assets/fieldmap.png ../assets/fieldtop.png   # + top heights for fuel in the air
```

`raster.mjs` rasterises every triangle onto the 2 cm grid. Its classifier (bottom of the file) decides what each CAD part
is: `Fuel|Carpet|Gaffer|Seaming|SCORING TABLE|Welded Perimeter` are ignored, `Bump` and `Depot` become drivable terrain,
everything else is a solid obstacle with its lowest surface height recorded. `partKind` overrides single parts: the
tower base plates and hook tape are drivable (robots pass behind the tower over them).

### 6.3 MK5n drive base and modules

```bash
node build_model.mjs ../cad/drivebase/mk5n_drivebase.glb /tmp/robot_final.glb 0.12 0.005 q
node compress.mjs /tmp/robot_final.glb ../assets/mk5n_base.glb
MODS_OUT=1 node build_model.mjs ../cad/drivebase/mk5n_drivebase.glb /tmp/mk5n_modules.glb 0.12 0.005 q
node compress.mjs /tmp/mk5n_modules.glb ../assets/mk5n_mods.glb '^pan$'
```

`build_model.mjs` finds the four `SDS MK5n <n>` sub-assemblies and the wheels, splits each module into a static part and a
steering part (so the page can rotate the azimuth and spin the wheel), and centres everything on the robot.

### 6.4 Team robots

Each robot is an **AdvantageScope custom-asset export**: `config.json` + `model.glb` (everything that never moves) +
`model_0.glb`, `model_1.glb`, … (one file per moving component). Teams usually keep this in the robot repo under
`advantagescope/` (see `cad/robots/9995/README.md`).

```bash
# 9995: comp_0 = turret, comp_1 = linear slide intake; the hood is a separate export that pivots inside the turret;
#       thin orange plates and the curved turret sheet are clear polycarbonate on the real robot
ABS=0.0015 node --max-old-space-size=14000 build_robot.mjs ../cad/robots/9995 ../assets/r9995.glb \
  '{"comps":[{"kind":"turret"},{"kind":"slide"}],"clearPlates":{"colors":[[0.94,0.24,0],[0.96,0.47,0]],"thick":0.008,"area":0.01,"to":[0.8,0.82,0.84],"pieces":[{"color":[0.82,0.82,0.82],"at":[0.066,0.433,-0.23]}]},"hood":{"path":"../cad/robots/9995/hood.glb","floor":0.101,"axis":[0.1252,0.2007],"yaw":171.75,"t":[-0.0045,0.012,-0.0095],"pivot":[0.196,-0.177,0.357],"comp":0,"cut":0.006,"drop":[[-0.272,-0.217,0.502,0.556,-0.30,-0.08]]}}'

# 5829: comp_0 = hood, comp_1 = slapdown, comp_2 = sliding hopper; colours from the painted full-robot GLB
PAINT=../cad/robots/5829/painted.glb ABS=0.0009 node --max-old-space-size=12000 build_robot.mjs ../cad/robots/5829 ../assets/r5829.glb \
  '{"modSq":0.075,"paintFix":[{"box":[-0.36,0.36,0.10,0.53,0.31,0.375],"from":[0.82,0.82,0.82],"to":[0.0103,0.0103,0.0103]}],"comps":[{"kind":"hood"},{"kind":"slapdown"},{"kind":"fixed"}]}'
```

`build_robot.mjs` applies the AdvantageScope rotations/position, cuts out the CAD's own swerve modules (the page draws
MK5n modules at `modX/modY` instead; `modSq` is the half-size of the square cut around each old module), keeps one
node per moving component (`comp_0…`), recolours bumpers, flattens bumper lettering (the page draws its own numbers),
computes creased normals (`CREASE`, default 38°) so rollers look smooth, simplifies to the `ABS` error (m) and compresses.
`PAINT` copies colours from a painted export by nearest-triangle lookup; `paintFix` recolours a box
`[xmin,xmax,ymin,ymax,zmin,zmax]` (robot frame, three.js axes) where the painted file is wrong.

`clearPlates` turns connected pieces of the listed colours that are at most `thick` thick and at least `area` m² into
clear polycarbonate (the export lost their transparency), plus any piece of `pieces[].color` containing `pieces[].at`
(robot frame). `hood` adds a separately exported part as its own pivoting node under component `comp`: the Onshape export
(Z up) is mapped to `(x, z − floor, −y)`, turned `yaw`° about the turret `axis` and moved by `t` (found with
`inspect/azimuth.mjs` + `inspect/refine.mjs`: plate-normal azimuth histograms, then a local fit), and the copy baked into
the component export is cut out within `cut` m. The page rotates it with the hood angle (20.6° down … 46.6° up, as in the
9995 code).

How the page moves each component is in the robot-assembly / mechanism render code (search `C.comp_1`):
9995 `comp_0` rotates about Y with the turret angle and `comp_1` slides along X; 5829 `comp_0` rotates with the hood,
`comp_1` rotates down to `intake.angle` (150°) and `comp_2` slides `hopperSlide` (0.281 m).

Measuring helpers in `pipeline/inspect/`: `foot.mjs` (footprint at bumper height, `Y0`/`Y1` env for other heights),
`iwidth.mjs` (width of a component per x band), `ifront.mjs` (front of the deployed slapdown), `tree.mjs`/`hier.mjs`
(node tree), `mats.mjs`/`fmats.mjs`/`matstats.mjs`/`matlist.mjs` (materials), `matbox.mjs`/`colorparts.mjs`/`components.mjs`
(where a colour is, split into connected pieces), `hmap.mjs`/`htris.mjs`/`hplates.mjs`/`topz.mjs` (top-down maps of
horizontal surfaces and heights: hopper covers, wall tops), `hubparts.mjs`/`parts.mjs`/`bounds.mjs` (field parts),
`analyze_robot.mjs`. Render checks: `tests/studio.mjs` (robot on white, CAD-screenshot angles), `tests/pick.mjs` (what
is under a pixel), `tests/hubview.mjs`, `tests/towerview.mjs`.

---

### 6.5 Add-on parts (`build_extra.mjs`)

Some sub-assemblies are missing from the AdvantageScope exports: the 9995 hopper floor rollers (the stands are there,
the rollers are not) and the 5829 indexer belts toward the shooter. They come from separate Onshape exports and are
registered onto the built robot automatically:

1. `node inspect/dumppts.mjs <glb> <out.bin> 0.006` samples both models into point clouds (grouped by sub-assembly).
2. A Python script (numpy + scipy) tries the 24 axis-aligned orientations, finds the best translation for each with an
   FFT cross-correlation of 1 cm occupancy grids, then refines the top candidates with ICP (rotation + translation)
   using only the structural parts that exist in both models (plates, tubes, motors). The winner is the candidate whose
   structural parts match and whose new parts land in empty space (9995: 55 % of plate points within 3 mm, 2 % of the
   rollers touching existing geometry; 5829: 55 % and 0 %).
3. `node build_extra.mjs <export.glb> ../assets/r9995_x.glb '{"R":…,"t":…,"groups":[…]}'` writes the chosen
   sub-assemblies (rollers, belts, pulleys) in the robot frame as one black mesh, simplified and meshopt-compressed
   (~60–75 KB). The page loads `<model>_x` with the robot and adds it to the chassis.

### 6.6 Importing a team robot (CAD + robot code)

`pipeline/import_robot.mjs` turns a team's CAD export and robot code into a sim robot without editing `sim_src.html`.
The design notes and the code-side options (parsing constants, or running the real code over HALSim / NT4) are in
[`docs/ROBOT_IMPORT.md`](docs/ROBOT_IMPORT.md).

**What a team provides**

- **CAD:** an AdvantageScope custom-asset folder (`config.json` + `model.glb` + `model_N.glb`; see 6.4, and
  `cad/robots/9995/README.md` for the STEP → GLB export). A single `.glb` also works for measuring, with `frame`
  rotations in `robot.json`, but then no model is built.
- **Robot code:** the repo folder (Java, C++ or Python). The importer reads PathPlanner `settings.json` (mass, MOI,
  bumpers, module offsets), YAGSL `deploy/swerve/*.json` or CTRE Tuner X `TunerConstants` (drivetrain), every numeric
  constant (`double`, WPILib units, `Units.inchesToMeters`, C++ `2_in`, Python assignments), and every
  `InterpolatingDoubleTreeMap` filled with `put(...)` or with a `for (... : List.of(Pair.of(...)))` loop.

**Steps**

```bash
npm run import-robot -- robots/1234 --cad path/to/advantagescope --code path/to/robot-repo   # writes a draft robots/1234/robot.json
# edit robots/1234/robot.json: kind, component roles, overrides (below)
npm run import-robot -- robots/1234                                                         # profile.json, report.md, model.glb
python3 build.py                                                                            # the robot is on the robot screen as "1234*"
```

`robot.json`:

| Key | Meaning |
|---|---|
| `key`, `team`, `name`, `info{title,loc,tags}` | menu key (keep it different from 5829 / 9995 / mk5n), bumper number, names on the robot screen |
| `kind` | which sim mechanism code drives it: `turret` (turret shooter, like 9995), `dumper` (aims with the chassis, like 5829) or `none` |
| `cad`, `code` | paths, relative to the robot folder |
| `components[]` | one `{role}` per AdvantageScope component, in its order: `turret`, `intake-slide` (turret kind), `hood`, `intake-slapdown`, `hopper-slide` (dumper kind), or `fixed`. The model gets them in the order the page animates |
| `model` | `{"build": {build_robot.mjs options}, "env": {"ABS": 0.0015}, "heapMB": 8000}` builds `model.glb` from the CAD (the 6.4 options such as `PAINT`, `clearPlates`, `modSq` go here); `{"asset": "r9995"}` reuses a model build.py already ships |
| `set` | overrides by profile path (`"shot.hubMin": 1.4`), or values from the code: `{"code": "PushoutConstants.PUSHOUT_EXTENDED_POS", "scale": 0.016489}` (any expression over the team's constants; `"unit": "deg"` converts degrees to radians), `{"table": "hubHoodTable"}` |

Each profile value is taken from, in order: `set`, the team code, the CAD measurement (module positions, bumper box,
frame, height, belly and bumper clearance, a CG height estimate, the turret pivot), and finally the built-in robot of
the same kind (9995 for `turret`, 5829 for `dumper`), so the robot always runs. `report.md` lists every value with its
source (file and line). Go through its "From the template robot" section: those are the other robot's numbers (hopper
box, intake zone, ball paths). What the code says about the drivetrain (ratios, wheel size, free speed, motors) is
reported but not applied, because every robot drives on the sim's MK5n model (4.2). PathPlanner autos are listed, not
imported. An imported robot works offline and on Vercel; online, every player in the room needs the same build.

`pipeline/import/examples/9995` and `examples/5829` re-import the two built-in robots from their real code
(`tests/fixtures/code/`, copied from `awtybots/Offseason-Kraken` NTX @ 694b80f and `awtybots/Goldfire4-Rookie` @ c8166f5)
and their CAD; `tests/import.mjs` checks the result against the hand-made `ROBOTS` entries.

## 7. Testing

```bash
python3 build.py
npx playwright install chromium     # once (or export CHROME_PATH=/path/to/chrome)
bash tests/run_all.sh               # or run any single script: node tests/intk.mjs dist 5829
```

The tests drive the real page headless (SwiftShader WebGL) through `window.__sim` and a `window.__ap` autopilot hook:

| Script | Checks |
|---|---|
| `full.mjs <dist> <robot> <field>` | every drill mode loads and steps with no page errors (screenshots into dist/) |
| `intk.mjs` | fuel picked up per second driving through the neutral zone |
| `shoot.mjs <dist> <robot> '<cases json>'` | shots fired, scored, fuel/s, from given poses (optionally strafing) |
| `hopret.mjs`, `hopshoot.mjs` | 5829 hopper comes back in on retract and after shooting |
| `appcol.mjs` | deployed intake collides with walls and pushes fuel |
| `wt.mjs` | mass, weight transfer, robot-robot shove, wall contact |
| `defender.mjs <dist> <robot>` | defender breaks off pins in time (no fouls), referee fouls a robot that holds a pin, paths around the hub, stays on its side in AUTO, keeps off a driver on its tower |
| `menu.mjs`, `start.mjs` | main menu flows (incl. a fake gamepad) and the starting-position picker / G303 |
| `hopvis.mjs` | renders 5829 before/after shooting to eyeball the hopper |
| `loader.mjs` | loading screen fills, waits for field + robots + previews, then fades out |
| `split.mjs <dist> <p2 robot> <p2 alliance>` | splitscreen: each driver moves only their robot, both intake, a match starts both |
| `netfill.mjs <dist> <robot> [off]` | fills the hopper; capacity with/without the net, bulge height, trench rule; renders it |
| `tower.mjs <dist> <robot> [net]` | a robot can drive behind its tower |
| `match.mjs` | auto → delay → shifts, Shift 1 goes to the alliance with less auto fuel, hub lights, 3 s grace |
| `realistic.mjs` | realistic graphics on/off renders (post-processing served from `tests/vendor/pp/`) |
| `ui.mjs` | screenshots of every menu screen, the match HUD and phone width |
| `matchflow.mjs` | full match: audio order, 5829 hopper stays out while shooting, driver takeover in auto, Start restart |
| `results.mjs` | results screen for a blue win, red win and tie at two window sizes; reset clears it |
| `rtdrift.mjs <dist> <robot> [cases]` | holding shoot with a drifting stick does not move the robot |
| `import.mjs [outDir]` | robot importer, no browser: code parsers (Java / C++ / Python, YAGSL, CTRE, PathPlanner, lookup tables), CAD measurement, and 5829 / 9995 re-imported from their code + CAD match the hand-made profiles |
| `imported.mjs <dist> [keys]` | a dist built with `ROBOTS_DIR` lists the imported robots on the robot screen and buttons, and loads one with its profile and components (`run_all.sh` also drives, shoots and intakes with them) |

Expected (Oct 2026): intake fills the hopper in about a second (5829 ≈ 28–42 fuel/s, 9995 ≈ 30–48 fuel/s by drive
speed); hub shots 24/24 for both; 5829 ≈ 8–10 fuel/s, 9995 ≈ 7.5 fuel/s.

---

## 8. Deploying

- **Vercel (current live copy):** `python3 build.py && cd dist/vercel && npx vercel deploy --prod`. The first time,
  `vercel link` it to the `drive-trainer-5829` project (or a new one). Models are separate cached files there.
  `dist/vercel/` also carries `api/lb.js` + `package.json` (the leaderboard function and its `@vercel/blob` dependency);
  the Blob store must be connected to the project (`vercel storage connect drive-trainer-leaderboard --auth token
  --add-rw-token`).
- **Single file:** share `dist/index.html` directly; it works offline after the first load of three.js.
- **claude.ai artifact:** publish `dist/index.html` (or `dist/standalone.html`).
- Realistic graphics fetch the three r128 post-processing scripts from jsdelivr the first time they are switched on.
- GitHub Pages also works: serve `dist/vercel/`.

---

## 9. Next year: porting to a new game

The perimeter, carpet, driver stations, arena, drivetrain physics, input, cameras, HUD, menu, drills framework, tests
and the whole pipeline carry over. The field elements, game piece, scoring and robot mechanisms change.

### Keep as-is (if still true)

- `cad/field/andymark_perimeter.glb`: the AndyMark perimeter (walls, driver stations, guardrails). Check the new
  field drawings for changes in driver-station or perimeter dimensions; FIELD is 16.54 × 8.07 m in `FIELD`.
- Drivetrain: if the robot is still on MK5n with the same TunerConstants, nothing changes. Otherwise update `K`
  and `DEFAULTS` from the new TunerConstants and re-fit with section 10.
- Everything in `venue`, `cameras`, `audio`, `HUD`, `input`, `simulation loop`, `main menu`.

### Step by step

1. **Get the new field CAD.** Export the official playing-field assembly from Onshape as GLB into `cad/field/`.
   Keep the perimeter file. Open the GLB node names (`node pipeline/inspect/tree.mjs <glb>`) to learn how the new
   game pieces, tags and traversable terrain are named.
2. **Field visuals** (6.1): update `build_field.mjs`: the game-piece node regex (`GE-26900: Fuel`), the AprilTag
   regex, the parts to skip, and the per-element simplification budgets. Rebuild `assets/field_m.glb` + `.json`.
3. **Collision grid** (6.2): update the classifier at the bottom of `raster.mjs` (what is ignored, what is drivable
   terrain like bumps/ramps/charge stations, what is solid), rebuild `fieldmap.png`. If the new game has terrain that
   moves (a tilting platform), it needs its own code in `bump terrain`.
4. **Field constants:** replace `RB` (element positions, zones, stations) with the new layout. Everything else that is
   REBUILT-specific is grouped and greppable: `REBUILT gameplay`, `hubPhase`/`SHIFT` (match timeline), `START_LINE` /
   `startLegal` (starting rule; read the new manual's MATCH-start rule and update the chip text), `spawnFuelRebuilt`,
   outpost/depot handling, `drawOverlay` (arena screen title/score layout), `GATES_RB`, `loadStations` (drill pads),
   training-plan text and the menu subtitle. Keep the old code on a `2026-rebuilt` branch/tag first.
5. **Game piece:** `BALL_R`, `BALL_M` and the floor/air/hub states. A ball game reuses almost everything (drag/lift,
   hopper physics). A non-ball piece (cone, note, coral…) needs its own shape for contacts and its own held/scored states.
6. **Scoring and match:** new scoring targets, the match timeline (auto/teleop/endgame lengths in `match`), preload count.
7. **Robots:** export each new robot from AdvantageScope (config.json + model*.glb), run `build_robot.mjs` with the right
   component kinds, add the files to `FILES` in `build.py`, add a `ROBOTS` profile (mass/MOI/CG from PathPlanner
   settings, footprint from `pipeline/inspect/foot.mjs`), and write its mechanism code next to `stepMech`/`stepShooter`
   (copy the structure: read the team's `RobotContainer` bindings, setpoints and lookup tables, and mirror them).
   Map its moving components in the render code (`C.comp_0…`).
8. **Controls:** match the new `RobotContainer` bindings in `pollInput` and the controls card / README table.
9. **Test and deploy:** `python3 build.py && bash tests/run_all.sh`, extend the tests for the new mechanisms, deploy.

Tips learned this year: measure from CAD instead of guessing (intake reach, hopper sides, slapdown angle, footprint);
the AdvantageScope export is the easiest source because it already separates moving parts; check hood/angle
conventions in the team code (from horizontal vs vertical); bump/terrain artefacts usually come from a degenerate support
plane, so test driving over them slowly and fast.

---

## 10. Drivetrain calibration from SysId logs

`tools/calibration/` holds the scripts and the three logs (`*.wpilog`, converted from CTRE `.hoot` with the Phoenix
Tuner / owlet tool) that produced the drive and steer constants:

```bash
cd tools/calibration
python3 -I list_entries.py logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog   # what is in a log
python3 -I extract.py  logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog        # -> data.pkl (all numeric series)
python3 -I extract2.py logs/rio_2026-10-22_22-44-46_steer.wpilog    steer.pkl
python3 -I extract2.py logs/rio_2026-10-22_22-48-01_rotation.wpilog rot.pkl
python3 -I states.py   logs/rio_2026-10-22_22-29-31_sysid_translation.wpilog        # SysId test windows (quasistatic/dynamic, fwd/rev)
python3 -I fit.py        # drive kS / kV / kA per module from voltage vs velocity
python3 -I rise.py       # dynamic-test rise times / overshoot, a check on kA
python3 -I steerfit.py   # steer motor model (rotor inertia, current limit) against logged moves
python3 -I steerfit2.py  # steer motion profile (accel, cruise, delay) against the same moves
```

`fit.py`, `curve.py`, `dyn.py`, `rise.py`, `steer.py` and `steer2.py` have the SysId test windows hard-coded
(`tests = {'QF': (t0, t1), ...}`); update them from `states.py` output for new logs. The results go into `K` and the
header comment in `sim_src.html`.

---

## 11. Troubleshooting and known limits

- **Blank or slow page:** use Chrome/Edge with hardware acceleration. Settings → Graphics *Low*, or turn off the arena.
- **No controller:** press a button after the page loads; browsers hide gamepads until then. Rumble needs Chrome/Edge.
- **Settings look stuck:** they persist in localStorage (`drivetrainer5829`). Settings → *Reset to TunerConstants*.
- The 9995 CG height is an estimate (not in its code). AprilTag patterns are illustrative. Fuel is a rigid sphere (no
  squish except in the hopper squeeze). The defender is one robot (no alliance partners), so G419 (two robots shutting down play) never applies.
