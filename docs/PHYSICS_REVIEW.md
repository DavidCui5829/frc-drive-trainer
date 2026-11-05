# Physics review — November 5, 2026

Owner request: make sure the simulator is sound across its physics systems. Preserve existing behavior/features,
graphics and no-extra-cost hosting. Deploy tested changes directly to production. Read CLAUDE.md and the development
standards before continuing. Current branch: `codex/physics-review`, based on production `e43f5a8`.

## Confirmed issue and fix

Airborne robot/fuel collision checks were skipped above a fixed 0.85 m world height. This discarded legitimate
contacts with tall imported bodies, elevated robots and tall extended hopper walls before the narrowphase ran.
The bound now comes from the actual body, intake and compound-part heights. Defender body height also includes its terrain elevation. The bound is computed once per fuel step,
not once per ball. The existing collision response, shooting, intake and drivetrain parameters remain unchanged.
`fuelphysics.test.mjs` fails on the old code at a 1.05 m contact and passes with the fix, including overhead clearance,
terrain-raised bodies and sliding hopper walls.

The new numerical regression also checks passive carpet energy loss for sliding, rolling and initially spinning
fuel, gravity/drag integration, floor/wall bounces, settling and robot/fuel linear momentum. It extracts the real
production functions. Existing robotcontacts tests exercise 1000 varied contact cases and conservation/energy.

## Harness repairs

- `fuelgrid.test.mjs` previously extracted unrelated newer pinned-fuel logic into its isolated VM, where field and
  robot globals do not exist. Extract only the grid-contact block. All 60 sparse/dense exact comparisons pass.
- `trenchstop.mjs` raced the asynchronous field top map and read removed `RS.hood` instead of `RS.hoodDeg`.
  Wait for the maps/loader and read the current field. Original physical thresholds are unchanged. It passes:
  hood gap 4 mm, shoving gap -1 mm, shooting remains hub-mode, stowed hood drives through.
- Both new numerical tests are included in `tests/run_all.sh`.

## Completed review and validation

- Additional serial checks pass: contactflow, netinteractions, trenchrt, riding, under9995 and shots (HUD smoke).
- Units pass: robotcontacts, contactcache, snapshotphysics, netinterpolation, fuelphysics, fuelgrid, intakechannel,
  interior, shotcalibration and CAD import geometry.
- Serial Chromium checks pass: straightcoast (both team robots/three headings), stopshoot (both team robots),
  intakeflow, intakespeed, airfuel (both team robots), hubwall, fuelhit, hopshoot and pin.
- Weight-transfer diagnostic: 5829 reaches 3 m/s in 0.43 s, brakes below 0.1 m/s in 0.59 s;
  pushing penetration peaks at 2 mm. This script reports diagnostics, not assertion-based physical calibration.
- Intakeflow: 61 and 54 held fuel respectively, conserved piece count, complete shooting cycle, finite states.
- Current `perf.mjs` diagnostic with 456 fuel: 304 ms CPU per simulated second single-player, 281 ms split;
  HUD work 0.07 ms/frame. Software-rendering environment, one sample, not a GPU FPS or speedup claim.
- The first sandbox-only browser launch could not bind localhost. Reran with the normal network permission;
  that infrastructure failure is not a simulator failure. Original `battery.mjs` timed out twice at page readiness
  with its explicit browser proxy, even with a localhost exception. An otherwise identical scoped local fixture,
  using curated local dependencies and aborting all external requests, passes its original single/split assertions:
  12.65 V, 0 Ah, zero filtered current and no brownout at reset. No external network restriction was bypassed.
  Tests were serial throughout.

## CAD regression fixture updates and final result

The old `importinterior.mjs` tested a point inside the newer compliant feeder path as if it were hopper storage,
and called only `hopWalls`, omitting the actual `shooterFuelContact`/`hopperCADContact` sequence. It also treated
bumper-gap editor values as centre distances: entering 1.2 m now correctly means 2.2225 m centre distance on 2910.
Consequently its 1.2 m centre shot was deliberately out of range. These are newer intended import semantics, not
reasons to change the working shooter.

The fixture now enters the gap needed for the original 1.2–4.8 m centre distances and explicitly verifies that
conversion. The guard presses into the shooter at the detected storage boundary through the full contact sequence;
its original >=6 cm CAD clearance threshold remains. It allows side overhang only above the open hopper rim,
retaining the full-radius side limit below the rim. The original scoring >=90%, capacity and conservation
thresholds remain. The final original script passes: 55 carried fuel, zero shooter overlaps, all six storage
probes at 6.5 cm CAD clearance. Shots score 8/8 at 1.2 m and 47/47 at each of 1.2, 2.5 and 4.8 m centre distance;
full-hopper fire rate 31.1–32.9 fuel/s. Calibration max timer gap 27.6 ms. Work diagnostics are in
`work/physics-2026-11-05/`.

## Physical limits and scope

Passing regressions establish the tested numerical and gameplay invariants, not certification of every possible
robot/import/network condition. The drivetrain is planar rigid-body dynamics with motor/current/tire/load-transfer
models. Terrain support is quasi-static; the simulator does not model arbitrary airborne robot tumbling. Robot/robot
contacts use compound rectangular shapes with vertical overlap, rather than full 3D CAD contact manifolds. Fuel flight
has gravity, quadratic drag and empirical spin lift; carpet coefficients, net compliance and roller grip need real
hardware measurements to be calibrated precisely. Collision fields use finite spatial resolution (1 cm robot CAD,
2 cm field). Native WebRTC/TURN school-network behavior remains outside this runtime's verified capabilities.

## Production evidence before this follow-up

- Main `e43f5a8c0671ce93d75f1d224a3b50aebdad6487`, app 1.312, build `b94178f37e77`.
- Vercel production READY, canonical alias `/version.json` HTTP 200 and matching build.
- GitHub check runs: Workers Builds `127107743186` success and Pages `127107462308` success.
- Direct Cloudflare HTTP verification is blocked by the managed environment's egress policy; successful checks
  are provider deployment evidence. Do not bypass network policy.

## Release workflow and handoff

The final focused tests are complete, including the full original CAD import/flight test after its fixture updates
and the original battery assertions in the explicitly scoped local fixture. No production physics parameters for
shooting, intake, friction, restitution or drivetrain tuning were changed. The only simulation changes are the
height broadphase and the defender's terrain offset; the other changes improve validation and documentation.

Commit and push the final checkpoint, fast-forward main without overwriting newer work, rebuild from that exact
commit and deploy the resulting static files to Vercel **production**. Main's push deploys Cloudflare automatically.
Verify the Vercel canonical version and GitHub Worker/Pages check runs for the same commit. Deployment receipts
and the exact manifest are saved under `work/physics-2026-11-05/`; GitHub main/check runs and the canonical version
are the external sources of truth for a new session. Do not create previews or include work/ CAD fixtures in main.
