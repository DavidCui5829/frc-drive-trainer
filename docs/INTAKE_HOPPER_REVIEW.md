# Intake and hopper physics follow-up — November 5, 2026

Owner: double-check intake and hopper physics. Based on production main `4c37450` (app 1.314), branch
`codex/intake-hopper-review`. Follow CLAUDE.md and DEVELOPMENT_STANDARDS.md. Deploy tested changes directly to
production Vercel and Cloudflare; no previews, added costs, removed features or reduced graphics.

## Confirmed problems and targeted changes

1. `stepIntake` applied only vertical gravity and longitudinal robot acceleration. Hopper fuel already receives
   lateral acceleration, centrifugal, Coriolis, Euler and tilted-gravity terms. The intake now uses the same frame
   dynamics. Angular acceleration is calculated over the parent interval and held constant when the intake uses
   smaller substeps, avoiding doubling it at 4 ms -> two 2 ms steps. Trigonometry is shared outside the fuel loop.
2. After a short stall, the old solver treated any adjacent pile as immovable, including a partial hopper. It then
   used `hopSpot` to teleport a stuck inlet ball into remote free space after 0.6 seconds, discarding its velocity.
   The regression reproduces this even during a substep explicitly forbidden to transfer ownership. Recovery now
   probes free space only to release pile backpressure. Balls must physically enter through the normal handoff;
   position is preserved and the existing handoff speed cap remains. Full piles retain their anti-churn behavior.
3. Recapturing a released ball clears its stale recovery flags, preventing a previous jam from following it around.

No drivetrain, shooter, fire rate, roller-speed target, CAD geometry, packing diameter or hopper gravity/friction
parameters were changed. The normal roller target stays twice configured drivetrain maximum.

## Numerical checks

- New `tests/intakephysics.test.mjs`: real production integrator against Newton's law in a moving/rotating frame;
  lateral acceleration at two headings, Coriolis/Euler forces over substeps, gravity on a tilted robot, no blocked
  inlet teleport/early ownership transfer, and a partial pile's momentum exchange. Both missing-force and recovery
  cases fail on old source and pass with the fix.
- New `tests/hopperphysics.test.mjs`: production hopper solver conserves 3D pair momentum after known gravity/drag,
  dissipates collision energy, supports 8 mm imported-foam contact compression, applies tilted gravity, confines
  fuel inside all six configured walls, and applies passive wall grip only under sustained load. Passes.
- Existing intakechannel/interior units pass. Both new regressions are in run_all.sh.

## Serial Chromium baselines

All four baselines pass: intakerelease, intakebounce, intakecapture and hopagit.
- Single-ball pickups: 42/42 per team robot across speed, approach angle and roller width.
- Dense pile at full stick: no fuel flying up/out of the intake or above the net; held 59/61 and 47/54.
- Agitation: 61/61 and 24/24 fuel fired, no fuel visibly inside the slapdown, zero remaining after shooting.
- A separate dense-flow baseline with a new fuel every 48 ms reaches 61/61 and 54/54, and fires all of it.
  No recovery shortcut was used in those normal flows; it is an edge-case bug rather than a necessary capacity path.

## Completed application and responsiveness checks

All focused scripts pass serially: fueltransfer, intakeflow, intakespeed, intakerelease, intakebounce,
intakecapture, hopagit and importinterior.
- Team robots fill to 61/61 and 54/54, shoot everything, then refill to 61/61 and 54/54 with conserved counts.
- Maximum 4 ms inlet travel remains 4.15 cm / 3.75 cm; the configured 2x roller target is unchanged.
- Both robots take 42/42 single-ball approaches across speed, angle and roller width.
- No fuel flies out above the intake/net in the dense-pile check; agitation empties both full/half loads without
  visible slapdown overlap.
- Real 2910 CAD holds 55, zero stored shooter overlaps, and retains all first-shot scores at its requested test
  ranges (8/8 at 1.2 m; 47/47 at 1.2, 2.5 and 4.8 m centre distances), with no hopper/shooter geometry change.
- New `intakemotion.mjs` passes 12 strafe/yaw-acceleration cases over both profiles/two headings. Each captured
  ball reaches the hopper in 68–76 ms with continuous travel, remains held after two seconds of motion, and its
  previous recovery flags are cleared. This check is included in run_all.sh.
- 456-fuel responsiveness diagnostic: 251 ms CPU/simulated second single player, 283 ms split, HUD 0.11 ms/frame.
  One software-Chromium sample; no speedup or GPU FPS claim. Rendering remains 94 calls / 319983 triangles.
- All new numerical checks and existing intakechannel/interior units pass. No original physical thresholds lowered.

Logs: `work/intake-hopper-2026-11-05/`. Final deployment follows the owner-authorized drivebase review requested
next; include both validated updates in the production release. Do not include work/ fixtures or make previews.

## Scope

This double-check verifies the implemented intake/hopper model and documented numeric invariants. CAD collision
fields have finite resolution; foam compression, roller traction and net behavior remain approximate models
requiring measurements for real-world calibration. No claim that every possible imported CAD has been verified.
