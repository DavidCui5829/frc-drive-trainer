# Drivebase physics review — November 5, 2026

Owner requested this after the intake/hopper double-check. Branch `codex/drivebase-review` includes the completed
intake/hopper updates from `e7886fb` / `3ec4ffa`, based on production main `4c37450`. Release both together to
production Vercel and Cloudflare; no previews or extra costs. Follow CLAUDE.md and DEVELOPMENT_STANDARDS.md.

## Confirmed issues

- Tire loads were independently clipped at zero after load transfer. Under diagonal acceleration this created
  weight and extra friction: a 57 kg numerical fixture produced 600.97 N instead of 559.17 N. The same transfer
  formula could give a terrain-unloaded wheel positive normal force and traction.
- Steering current was clamped for reporting, but the acceleration equation still used unclamped braking torque
  for zero/forward voltage with a faster motor. The old source fails the new braking torque regression. Absolute
  electrical power also counted regenerative braking as positive battery demand (and could exceed its 35 A budget).

## Root fixes

- New allocation-free `wheelLoads`: on the rectangular four-module base, a diagonal load correction preserves
  total vertical force and both CG load moments when a corner unloads. Requested centre-of-pressure movement is
  bounded by the support edges. Normal acceleration cases retain their original load distribution.
- On terrain, use only wheels with support from terrainSolve. Preserve the terrain solver's available wheel load,
  including the weight already carried by the belly. Redistribute among those supported wheels only. Terrain
  support remains quasi-static; this is not a new airborne/tumbling simulation.
- Apply the steering stator limit to acceleration in both current directions and reconstruct the effective voltage
  from that limited current. Battery power uses positive consumed power, matching the drive motor model;
  regenerative power is not positive load. Battery recharging is not added to this model.
- Motor parameters, gains, tire friction/fade, current limits, drivetrain speed, deadbands, assist/control mappings,
  collision restitution, shooter tuning and geometry remain unchanged.

## Numerical verification

New `tests/drivephysics.test.mjs` executes the real makeBot / physBot / wheelLoads code. It checks total supported
weight, both load moments through the quasi-static tipping limit, three module geometries/CG heights, zero traction
from airborne wheels, belly-supported weight, drive/steer current budgets, steering braking torque, regenerative
power and disabled rest. Old source fails both weight and braking cases; the updated source passes.
The regression is in run_all.sh. Existing robot-contact, intake and hopper numerical regressions also pass.

## Completed application and performance checks

All serial after-checks pass: straightcoast, stopshoot, contactflow, netinteractions, under9995, intakeflow,
intakemotion, fuelhit, weight-transfer diagnostic, simultaneous rotation/translation diagnostic and perf.
The final real 2910 CAD import/interior/flight check also passes on the combined intake and drivebase source.
- Both team robots settle below 1.1e-16 m/s in the coasting checks. Maximum lateral excursion over the tested
  acceleration/coasting sequences is 2.786 cm / 2.986 cm, within the original 3 cm assertion.
- All six move-stop shooting cases score 8/8; current aim/release gates remain enforced.
- Both team robots fill, shoot and refill to 61/61 and 54/54 with conserved fuel. All moving-intake cases pass.
- 2910: 55 stored, zero shooter overlaps; 8/8 at 1.2 m and 47/47 at each of 1.2, 2.5 and 4.8 m centre distances.
- 5829 weight-transfer diagnostic: 3 m/s in 0.44 s (before 0.43), stop below 0.1 m/s in 0.60 s (before 0.60),
  maximum pushing penetration 2 mm (unchanged). This is a diagnostic, not hardware calibration.
- Allocation-free steady-drive microbenchmark, Node V8: 100000 real physBot ticks, median of seven, 38.88 ->
  34.62 ms (~11% less CPU). Zero final pose/velocity/rotor difference for this unchanged straight-drive workload.
  It does not compare paths whose physics intentionally changed. Samples in bench.json.
- Whole-sim software-Chromium diagnostic with 456 fuel: 407 ms CPU per simulated second single, 302 ms split,
  HUD 0.22 ms/frame; earlier sample 251/283 ms shows workload/JIT variance. No whole-game speedup or GPU FPS
  claim. Rendering remains 94 calls / 319983 triangles; graphics and functionality have not been reduced.
- All numerical regressions (drive, intake, hopper, fuel, snapshots, network interpolation and robot contacts) pass.
  No original physical thresholds were lowered.

Logs and benchmark sources: `work/drivebase-2026-11-05/`. All changes are saved in Git. The final release includes
both this drivebase review and the completed intake/hopper review, directly to production on main.

## Scope and handoff

The geometry/field, roller traction and tire coefficients remain empirical/finite-resolution models. Flat-ground
load moments are preserved exactly through the available support limit; terrain redistribution preserves available
weight and excludes air contacts, while full suspension dynamics / robot tipping remain outside this quasi-static
model. Do not claim full real-hardware calibration. Review final logs, commit/push, fast-forward main without
rewriting newer work, build once from that final commit and deploy the same static artifact to Vercel production.
Main's push deploys Cloudflare. Verify canonical Vercel version and Cloudflare Worker/Pages GitHub checks.
