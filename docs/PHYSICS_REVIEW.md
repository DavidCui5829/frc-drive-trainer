# Physics review — November 5, 2026

Owner request: make sure the simulator is sound across its physics systems. Preserve existing behavior/features,
graphics and no-extra-cost hosting. Deploy tested changes directly to production. Read CLAUDE.md and the development
standards before continuing. Current branch: `codex/physics-review`, based on production `e43f5a8`.

## Confirmed issue and fix

Airborne robot/fuel collision checks were skipped above a fixed 0.85 m world height. This discarded legitimate
contacts with tall imported bodies, elevated robots and tall extended hopper walls before the narrowphase ran.
The bound now comes from the actual body, intake and compound-part heights. It is computed once per fuel step,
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

## Review and validation so far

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
  that infrastructure failure is not a simulator failure. Tests are serial throughout.

## In-progress investigation

The old `importinterior.mjs` fails in its direct `hopWalls` guard test. Current hopper contacts also run
`shooterFuelContact` and `hopperCADContact`, and current imports permit fuel overhanging above an open rim.
Do not lower physical thresholds or claim this full test passed. Work diagnostics preserve the full pipeline and
record actual post-contact coordinates; their output is in `work/physics-2026-11-05/`.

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

## Remaining release work

Finish the CAD diagnostic and focused serial checks, review the diff, commit and push work, merge without
rewriting newer main, rebuild and deploy the exact final artifact to Vercel production. Check Cloudflare GitHub
builds and Vercel canonical version. Do not create another preview. No model fixtures from work/ go into main.
