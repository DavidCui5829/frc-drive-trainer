# Robot import: CAD + robot code → sim robot (design)

Status: **MVP built** on branch `claude/robot-import-4a4f25`. How to use it: README section 6.6. The "MVP as built" section at the end says where the build differs from this plan.

## What happens today (5829 and 9995, by hand)

| Piece | Where it comes from | How much was manual |
|---|---|---|
| Mesh, colours | AdvantageScope custom-asset folder (`config.json` + `model.glb` + `model_N.glb`), via STEP → CAD Assistant → GLB | `build_robot.mjs` automates mesh cleanup, but each robot needed a hand-tuned JSON blob (`modSq`, `paintFix`, `clearPlates`, a separately registered `hood`), plus `recolor` rules in `ROBOTS` |
| Module positions, bumper box, frame, height | Measured from the CAD (`build_robot.mjs` finds wheel floor contacts; `inspect/foot.mjs` etc.) | Numbers copied by hand into `ROBOTS` (`modX/modY/hx/hy/frameHX/height/belly`) |
| Mass, MOI | PathPlanner `settings.json` (`robotMass`, `robotMOI`) | Copied by hand; CG height estimated |
| Drivetrain physics | One `TunerConstants.java` (the MK5n) → global `K` + SysId fits | Same for every robot; not per-robot |
| Mechanisms | AdvantageScope components give each part's pivot, nothing else | Joint type, axis and range hard-coded in the render code (`comp_0` rotates about Y, …) and the mechanism kind (`turret` / `dumper`) is code in `sim_src.html` |
| Shooter, intake, hopper | Team code: hood / RPM `InterpolatingDoubleTreeMap` tables, turret limits, pushout positions, zones | Copied by hand into `shot{}`, `turret{}`, `push{}`, `intake{}`; hopper box measured from CAD |

So the work splits into three kinds: things already in standard files (AdvantageScope config, PathPlanner settings, CTRE Tuner X `TunerConstants`), things that can be measured from the mesh, and things that need a human to say what a part is.

## CAD side

**Accepted formats, best first**

1. **AdvantageScope custom-asset folder** (recommended). Teams already make it for log replay; it fixes the robot frame and gives one file per moving component with its pivot. This is what 5829 and 9995 used.
2. **Single GLB / glTF** of the whole robot: fine for a robot with no moving parts, or as a first pass. Components can then be picked by sub-assembly name.
3. **STEP** (Onshape/SolidWorks/Fusion export): converted with `occt-import-js` (OpenCascade compiled to WASM; runs in Node and the browser), which keeps the assembly tree and colours. Replaces the CAD Assistant step. Stretch for the MVP.
4. **Onshape link**: needs Onshape API keys per team. Not planned; export STEP instead.

**Automated from the mesh:** frame orientation check (wheels on the floor, front = intake side), module positions, wheel radius, bumper outline and colour, frame size, height, belly clearance, CG height (uniform-density estimate, overridable), decimation/compression (existing `build_robot.mjs` code, refactored into functions).

**Mass and MOI:** meshes carry no mass. Take them from PathPlanner `settings.json` (the team measured or estimated them already); fall back to weighing input + `m·(L²+W²)/12`.

**What a team tags (once, in a small `robot.json` next to the CAD):** for each component, its role (`turret`, `hood`, `intake-slide`, `intake-slapdown`, `hopper-slide`, `fixed`), joint (`revolute` axis / `prismatic` axis) and range; the hopper box if it cannot be found automatically. The importer writes a draft `robot.json` with its guesses, so the team only corrects it.

## Code side (the hard part)

| Option | What it gives | Student setup | Windows | Deployed site |
|---|---|---|---|---|
| **(a) Parse constants from the repo** | Swerve geometry, gear ratios, wheel radius, kSpeedAt12Volts, current limits, steer gains (CTRE `TunerConstants` in Java/C++/Python, YAGSL JSON), mass/MOI/bumpers (PathPlanner), shooter tables (`InterpolatingDoubleTreeMap.put`), limits/positions (named constants), auto paths (`.path`/`.auto` files) | None: point at a folder or zip | Yes | Yes (pure parsing, can run in the browser) |
| **(b) Run the real code (WPILib desktop sim) and bridge** | The team's actual commands, state machines, auto routines | WPILib install + `./gradlew simulateJava` + a bridge class in their code | Yes | No / fragile: needs the robot program on the same machine; Chrome 142+ Local Network Access prompts for `localhost` from a public https page |
| **(c) Hybrid** | (a) by default, (b) as an opt-in "live code" mode | (a) none; (b) as above | Yes | (a) yes, (b) local only |

Why (b) is not a drop-in: `halsim_ws_server` mirrors only HAL devices (PWM, DIO, encoders, joysticks, DS state). Both our teams drive Krakens with **Phoenix 6**, whose simulation lives in each device's `SimState` and is fed by the robot code's own `simulationPeriodic`, not by HALSim; REV SPARKs are reported as poorly supported over the websocket too. A real bridge would need a small Java/Python `SimBridge` class in the team code that sends motor voltages out and reads rotor positions/gyro back over NetworkTables 4 (itself a WebSocket protocol), with the browser sim stepping in lockstep with the robot loop. Doable, but per-vendor and a big lift for students.

**Recommendation: (c), building (a) now.** (a) covers almost everything that was done by hand for 5829/9995, works on Vercel and on Windows with zero setup, and every value it extracts is listed with its source file and line so a student can check it. The importer maps the team's mechanisms onto the sim's existing behaviours (turret shooter, dumper, slide/slapdown intake) with the parsed numbers. (b) is a later, local-only "drive your real code" mode; the NT4 bridge design is noted for it.

## Upload flow

1. Team gathers: the AdvantageScope asset folder (or a GLB / STEP), and their robot code repo (folder or zip).
2. Run `npm run import-robot -- --cad <folder|glb> --code <repo> --team 1234`.
3. The importer writes `robots/1234/robot.json` (profile + tags, every value with its source: `code:TunerConstants.java:42`, `cad:measured`, `pathplanner`, `default`, or `TODO`), `assets/r1234.glb`, and a short report listing what it could not find.
4. The team fixes the TODOs in `robot.json`, re-runs; `npm run build` picks up every `robots/*/robot.json` and adds it to the robot menu. No edits to `sim_src.html` per robot.
5. Later (phase 2): the same importer runs in the browser on an "Import robot" page, so a team can drop the files on the deployed site, preview and drive the robot locally (stored in the browser), and download the robot pack to send in.

## MVP scope (this branch)

- `pipeline/import/` (new files): code parsers (CTRE `TunerConstants` Java/C++/Python, PathPlanner `settings.json`, AdvantageScope `config.json`, `InterpolatingDoubleTreeMap` tables), mesh measurement, `robot.json` writer, report; CLI `pipeline/import_robot.mjs` + `npm run import-robot`.
- Refactor `build_robot.mjs` options to be driven by `robot.json` (existing commands keep working).
- `build.py`: inject `robots/*/robot.json` profiles + models; `sim_src.html`: one small hook merging them into `ROBOTS`/`ROSTER`, plus per-robot drivetrain constants where the sim already reads them.
- Mechanisms: reuse the existing `turret` / `dumper` kinds, with component motion driven by the tagged joints instead of hard-coded per robot.
- Tests: parser unit tests against the 5829/9995 values already in `ROBOTS` (fixtures from their code), an end-to-end import of `cad/robots/5829` that must land within tolerance of the hand-tuned numbers, and a Playwright run (`full.mjs`) on an imported robot; wired into `tests/run_all.sh`. README section.
- Not in the MVP: STEP input, the browser import page, live robot code (b), new mechanism kinds, auto-path playback.

## MVP as built

- `pipeline/import_robot.mjs` + `pipeline/import/` (`consts.mjs` constants and tables, `code.mjs` PathPlanner / YAGSL / CTRE,
  `measure.mjs` CAD, `profile.mjs` merge + report), `npm run import-robot`. With no `robot.json`, it writes a draft first.
- Both 2026 team repos turned out to use **YAGSL**, not CTRE swerve, so YAGSL JSON is parsed too. CTRE `TunerConstants` is
  covered by the MK5n file in `tools/calibration/reference/` and by C++ / Python samples in `tests/import.mjs`.
- Re-importing 9995 and 5829 reproduces the hand-made profiles: mass, MOI, modules, bumper box, frame, belly,
  bumper clearance and CAD height within 3 mm, all hood/RPM tables, hood limits, distance ranges, tolerances, the turret
  pivot and limits, and the pushout positions (from `robot.json` with the rotations-to-metres scale). The imported 9995
  scores 24/24 in `shoot.mjs`, like the original.
- **Narrower than planned:** (1) mechanisms move along the axes the existing `turret` / `dumper` code uses; `components[]`
  roles only choose the comp_N order, and there are no free joint axes yet. (2) Drivetrain constants from the code are
  reported but not applied, because the sim's drive physics is one shared MK5n model (`K`, settings) that every robot uses.
- Measured but still taken from the template robot: hopper box, intake capture zone, ball entry and feed paths, intake
  collision outline. The report lists them under "From the template robot".
- Follow-ups: STEP input (`occt-import-js`), a browser import page, per-robot drivetrain physics, generic joints,
  PathPlanner auto playback, live robot code over NT4 (option b).

## What every import gets automatically (checked against 2910's tech binder)

The rule: anything the CAD shows is measured from the CAD; anything the CAD cannot show (speeds, rates) starts from a
default derived from what was measured and stays an editable setting; the physics is the same for every robot. Nothing
below is specific to one team.

**Measured from the CAD** (editor, `src/robot_cad.js`, `src/robot_editor.js`)

| What | How | 2910 measured vs binder / owner |
|---|---|---|
| Frame, bumpers, module positions, height, CG height | `RobotCAD.measure` | modules +-0.283 / +-0.276 m |
| Mechanisms (intake, hopper slide, hood, turret) and their motion | moved-vs-stowed exports (`diffMotions`) | slapdown intake + sliding hopper |
| Hopper box, closed top or net | `hopperRegion` (roof coverage by real triangles) | closed top (binder: closed-top hopper) |
| Shooter exit point | `shooterGap`: rollers found by circle fits about the lateral axis; the last flywheel/roller gap 0.6-1.1 fuel wide on the ball path | (-0.164, 0.499) vs owner-tuned (-0.160, 0.505) |
| Shooter width and fuel side by side | shared width of that roller pair / 0.15 m (2 cm squeeze) | 0.596 m, 4 (binder: 4-wide) |
| Turret shooter exit | the same gap search on the turret's own parts and the hoods riding on it (also turned a quarter turn, for a turret stowed sideways); none found: over the turret axis at the hood's mid-height. The offset is signed along the shot | 1706: owner-measured -0.020 m, 0.475 m (the whole-robot search took its intake rollers) |
| Named exit | a CAD part named `muzzle`, `shooter exit` or `fuel outlet` is used exactly, before any estimate | |

**Measured from the CAD in the sim** (per robot load, `src/sim_src.html`; needs the model's CAD contact fields)

| What | How |
|---|---|
| Real hopper shape: walls, panels, crossbars, the shooter tower | hopper fuel collides with every solid CAD part of the robot (frame, panels, sliding hopper, a stowed intake; shooter parts and a slapdown with its own field excepted) (`hopperCADContact`). Before, only the chassis counted, and 1706's fuel sat up to 6.7 cm inside its other parts (now 2.3, foam squeeze) |
| Ball path hopper to shooter (chassis-aimed) | `ballPaths()`: per lane, the free channel (1 cm grid, 4 cm squeeze allowed) from the exit back to the hopper; fuel is stationed in slots one fuel apart along it and fires first; preload fills it first | 2910: 3 slots per lane, 12 stationed, 55/55 fired at ~30/s |
| Floor profile (inclined feeder floor, floor rollers) | `cadFloorAt` (median of 5 points across); where there is no floor, the side panels' lower edge |
| Floor under a fuel | the highest floor under its footprint (`hopFloorNear`), so fuel on rollers reaches the feed |

**Derived defaults** (editable in the import editor)

| Setting | Default | 2910 |
|---|---|---|
| Fire rate (chassis-aimed) | 8.5 fuel/s per measured lane | 34 (binder: 30-34) |
| Shooter lanes | spread across the measured width | 4 at +-0.22, +-0.075 m |
| Feed floor speed while shooting | at least rate / lanes x 0.30 m/s | 2.55 m/s |

**Robot types the import has to handle by itself** (no owner input; add a case here when a new kind shows up)

| Variation | Handled by |
|---|---|
| CAD exported Z-up or Y-up, robot about as tall as it is long (9128) | editor tries the other up axis when the wheels are not on the floor (4 contact groups); front from the intake's motion |
| Every part split into one mesh per face (9128: 72 000 meshes) | `partRecords` joins meshes under one part node before rollers are fitted |
| Wheels and drums as one part with hub and end plugs | `circleOf` falls back to a round cross-section with most points on the rim |
| Shooter: flywheel + second roller (2910) | `shooterGap` roller pair, ranked high and on the shooting side |
| Shooter: flywheel + fixed back plate / hood (9128) | `plateGap`: the CAD cut through the wheel, the channel where the plate keeps a ball's width, its upper end is the exit |
| Turret shooter, stowed sideways or with no fitted rollers (1706) | `turretGap` on the turret's own parts (also turned a quarter turn); else over the turret axis |
| Closed roof / net / open top / clear Lexan cover / folding flopper above the trench | Hopper top Open / Net / Closed from the CAD; clear roof or parts above the trench over the hopper = flopper |
| Hopper with gaps, open top | the CAD holds the fuel at the sides, fuel leaves through gaps and over an open top (`hopSpill`) |
| Thin side plates | a fuel pushed into one goes back into the hopper |
| Team bumpers and lettering | kept from the CAD (`nativeBumpers`); fabric takes the alliance colour when it differs |

**Same physics for every imported robot**

- Intake: takes fuel across the full roller width; fuel stuck against a really full hopper (90 %) is rolled back out of
  the mouth; hand-in at 5 m/s at most.
- Hopper: while intaking the floor carries fuel back gently (1 m/s, 1.5 at the entrance); feeder speed only while feeding;
  a packed pile settles (no bouncing, net/roof friction); foam squeeze 8 mm per contact.
- Chassis-aimed shooter: the ball path into the shooter (hopper back to the measured exit gap, across the lanes, up
  to the exit height) is open to fuel, so the feeder tower fills as on the real robot (2910 reaches its 55).
- Agitation: the intake coming in pushes only the chain of fuel pressed against it; a chain backed against the rear
  resists (stalls at ~25), loose fuel barely slows it; it stops where the fuel behind it would not fit.

**Still the owner's to set** (no CAD source): robot mass, intake rate, capacity setting (the sim also stops at what
physically fits), agitation delay, hub range (measured from the hub's side to the bumpers). Rotational inertia (from
the bumper box), CG height (CAD), belt speed, flywheel spin-up and idle, hood speed and the agitation stroke, speed and
pause are no longer in the editor: they use working defaults (too many settings confused people). Built-in
robots (5829, 9995) keep their hand-tuned team-code values.

## Drivetrain (Robot Builder, Values step)

Every builder robot picks its drivetrain; drafts made before this default to 5829's MK5n R2 (Kraken X60 drive,
Kraken X44 steer), which drives exactly like the built-in robots. Saved as `profile.drive`
(`{type, mod, ratio, dm, sm | n, wheel, tread, ctl}`); the sim's `dtBuild` turns it into the physics constants.

- **Swerve modules** (drive ratios and steering ratio from the vendors): SDS MK5n (R1 7.03, R2 6.03, R3 5.27; steer
  287:11), MK4n (L1+ 7.13, L2+ 5.90, L3+ 5.36; 18.75:1), MK4i (L1 8.14, L2 6.75, L3 6.12; 150/7:1), MK4 (+ L4 5.14;
  12.8:1), WCP Swerve X2/X2i/X2t (X1–X4 with 10/11/12t pinions, 7.67–4.73; 12.1:1), X2S (3.5 in wheel, 6.00–3.71;
  25.9:1), XS (3 in, 6.00–4.13; 41.25:1), REV MAXSwerve (3 in; Low 5.50, Mid 5.08, High 4.71; 9424:203). A custom ratio
  covers anything else (MAXSwerve extra-high kits, other pinions).
- **Tank**: AndyMark AM14U6 kit chassis (Toughbox Mini S 5.95–12.75, 8.45 included, 6 in wheels) and West Coast Drive,
  1–3 motors a side, 6-wheel drop centre (contacts half way out, so turning scrub is μ·mg·wheelbase/4).
- **Motors**: WPILib DCMotor constants (Kraken X60/X44 trapezoidal and FOC, Falcon 500 and FOC, Minion, NEO, NEO
  Vortex, NEO 550, CIM, Mini CIM). The Kraken X60 uses 5829's measured kV (0.1145 V per rev/s).
- **Robot code**: CTRE motors run Phoenix 6 swerve (open-loop voltage to kSpeedAt12Volts = free speed, 120 A stator /
  40 A supply drive, 60 A / 35 A steer). The MK5n with a Kraken X44 steers as 5829's log shows: a position request with
  kV x the target's speed and no profile (`tests/steerturns.test.mjs`). Every other CTRE module steers by an assumed motion profile, see below. REV motors run the MAXSwerve template (SPARK velocity
  PID, P 0.04 + feedforward 1/free speed, max speed 90% of free; steer position P 1 per radian, no profile; 50 A drive,
  20 A steer). Tank: WPILib DifferentialDrive.arcadeDrive as duty cycle (left stick drives, right stick turns).
- **Estimates, not measurements**: steering azimuth inertia for non-5829 modules (0.002 kg·m² plus the rotor through
  the steer ratio, rotor inertias estimated from motor size), the steer profile of those modules (its share of free
  speed/torque is from an old fit to 5829; without a log, neither their gains nor their encoder delay are known), tread μ (1.15 grippy tread, 1.0 Colson) and the carpet rolling resistance (5829's). There is no
  gearbox efficiency term and the 40 A breakers are not modelled.
- Checks: `node tests/drivetrains.mjs` (top speed, 0–3 m/s, spin, steering time, straight driving for each kind;
  builder MK5n R2 equals the built-in robot) and `node tests/drivetrainbuilder.mjs dist` (UI, save, drive, export).
