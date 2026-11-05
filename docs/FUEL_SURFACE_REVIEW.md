# Fuel surfaces, hopper containment and intake motion — active November 5, 2026

Work in progress on `codex/fuel-surfaces`, based on production `19e6378` / v1.339. No deployment yet. Preserve all online
collision and server fallback changes. Owner requests: prevent 9128 fuel leaving through the low hopper side, clear fuel
stranded near bumpers even while agitating, correct robot/trench-top rolling, and make deployment/retraction/extension/
agitation physics aware for all intakes. Direct main Vercel + Cloudflare deployment remains authorized; no paid services,
feature removal or graphics reductions. No sub-agents are authorized by the current instructions.

Confirmed code problems and partial fixes:

- Upper robot surfaces removed 30% of translation every 2 ms; field tops removed 15%, without converting slip to spin.
  Shared `fuelSurface` now resolves normal response, Coulomb slip/spin and small hard-surface rolling resistance.
  Numerical test fails on the original robot-top path and passes after this change; fuelphysics also passes.
- `sideHold` exempted every point sharing a shooter lane's y/z, even at the far end of the hopper. The exemption now
  also requires the real feeder x position, consistent with hopperCADContact. New numeric regression passes.
- `hopPickLane` used H.floor instead of the CAD-aware local floor. Fuel on a raised support could remain unreachable.
  It now uses hopFloorNear, preserving the lane and rear-position constraints. The new numeric regression passes.

Still to finish: integration, actual low-side overlap/escape and bumper recovery reproductions, upper CAD/tilt support,
physics-aware intake actuation sweeps against fuel/field/robots, no-phase tests and deployment. Do not claim all fixed.

9128 evidence/fixtures under `work/fuel-surfaces-2026-11-05/`:

- Both source CAD files exist in assets (`FRC V6.2 Worlds Retracted (1).glb`, `...Extended (1).glb`). `tests/robot9128.mjs`
  currently imports them and exports a runtime model/profile; it is a diagnostic, not yet an asserted acceptance test.
- `9128-model.glb` (2.6 MB), `9128-profile.json` from this import; `9128-published.json` from the actual public API.
  Published community ID cbef0544f, cap90 plus runtime net bonus becomes106. Hopper floor .155, top .7537, sides±.3459;
  frame half-width .3559, bumper .438, intake angle2.70526, sliding extension .291, flopper height .565.
- `tests/fuelstorage.mjs` loads that saved model with the published profile via __ri.register + swapRobot. It currently
  preloads only47 fuel (preload placement reaches47 despite cap106), so its neutral/spin/agitation runs did not reproduce
  an ownership spill. More targeted low-wall geometry and realistic intake filling are needed. Do not call this a pass
  for the user's fully loaded case. Initial log storage-before.log; generated source CAD model has complete contact fields.
- Real browser checks use `CHROME_PATH=/usr/bin/chromium SIM_TEST_NO_DRAW=1 node --import ./tests/support/browser-runtime.mjs ... dist`;
  run serially, with localhost network permission. Tests/vendor contains the Three/Draco libraries. Build with python3 build.py.

Additional findings to investigate:

- `slapField` revoxelizes a fixed84x72x84 grid even for imported arms; 9128 comp_1 CAD field is58x47x91, potentially clipped.
  Prefer complete cached import contact fields, or measured dynamic bounds; verify transforms and reversed mechanisms.
- Only the sliding hopper has a field obstruction check (slideBlocked). Pushout and rotating intake actuation do not
  independently sweep against field/other robots. Existing hopSlap handles stored fuel load and torque/stall for retraction.
- `hopWalls` marks _spill during iterative contact solving, before CAD/side contacts have finished; verify whether temporary
  overlap produces false releases. Its escape bounds use the frame instead of the supported hopper extent.
- `airVsBots` treats the whole frame as a flat roof at bodyHeight; side appendages use fixed APP_TOP. Loose fuel cannot
  currently rejoin the intake except from floor state. Avoid any teleport/through-wall catch while correcting these.

Networking is restricted/enforced; direct production domains denied by the environment. Use connected Vercel/GitHub tools
for deployment/verification as in work/collision-review-2026-11-05/production-release-state.json. That release's uploaded
manifest can be reused for unchanged Vercel assets. Current project prj_WDM1ZgcGZoQXIxmTVqdQdl6LsDqH,
team team_mY7MbXQWRDhfIZNFNeUySHfB. Cloudflare deploys automatically on main push. Do not commit work fixtures or secrets.

## Saved progress update (21:40 UTC; still not deployed)

- Added complete-CAD loose-fuel contacts, real bumper support height, tilted contact normals, position-preserving
  recovery when a loose ball physically reaches clear hopper space, and moving-arm contact for loose fuel. Own shots
  and deliberate outtakes retain their grace period. CAD upper bounds are cached per pose rather than recomputed per ball.
- Imported slapdowns now reuse their full CAD contact field instead of the cropped built-in 84 cm grid.
- Added RobotIntake.limitMotion and shared limitIntakeMotion. Rotating, linear and sliding-hopper commands sweep material
  points against field heights, terrain, other robots and carried/queued fuel. The control target is retained, motion
  stops at an obstruction and resumes when clear. Disable/brownout stops powered motion. Unpowered wedged fuel retains
  passive contact/grip instead of having all velocity forcibly set to zero.
- Real builtin browser checks passed (before latest side-map rewrite): intakeflow full/shoot/refill for5829/9995,
  intakerelease, hopagit. New intakeobstacles passes driver and autonomous wall stops, no creep, obstacle release,
  disable/re-enable and other-robot blocking, with no commanded chassis movement.
- Side-wall envelopes now come from immutable occupied CAD voxels and follow each contact's current transform. Cached
  world maps used to stay stale while mechanisms moved. New side maps reject horizontal floor/roof sheets, reuse a
  WeakMap cache and avoid repeated ray scans. Numeric cadsides, fuelstorage and CAD contact tests pass.
- Deferred spill decisions until all contact iterations finish, using supported hopper/frame extent rather than a
  speculative per-iteration flag. Side containment runs after moving-arm contacts. Latest integration still needs checks.

Current browser batch (session39555) tests fuelsupport, intakeobstacles with9995 and fuelstorage. Check logs under
surface-checks; tests/fuelstorage.mjs is still a47-preload diagnostic and needs real fill plus low-panel assertions.
New tests fuelsurface/fuelcadcontact/fuelstorage/cadsides/intakemotionlimit are numeric and pass. All new source changes
since the first checkpoint remain pending full acceptance. Root task is not complete until regressions, performance,
final diff review and direct production deployment/verification are done.

## Generic CAD motion checkpoint (November 5, 2026)

- The latest imported-arm integration test passes: `tests/intakegeneric.mjs` creates an additional intake-driven
  mechanism with a different pivot and negative Z rotation. Its endpoint clears an elevated obstacle but the swept
  path hits it. Actual accepted deployment stops at0.526882, holds without creeping, and reaches1 after removing the
  obstacle; rendered angle follows the accepted pose and chassis position does not change.
- Intake sweep candidates now use the real imported node hierarchy, including extra `mech_N` mechanisms and mirrored
  parents. Contact velocities use the same joint axes/pivots (angular Jacobian or linear travel). Existing primary
  arm/push/hopper paths remain supported. Imported powered roller direction follows the actual arm pose.
- Reset clears actuator velocity/load and acceleration histories. Numerical fuelcadcontact/fuelsurface/intakephysics
  checks pass after this change. Browser checks for actual9128 and2910 are running; do not infer their results yet.
- Before this final CAD generalization, real9128 acceptance passed with86 fuel (preload plus continuous intake):
  spinning, lateral driving and agitation each retained86 with zero low-side spills.32 low-side guards exercised
  actual CAD panels within shooter lanes. Its real shooter fired all86 with none left/queued. Log:
  `work/fuel-surfaces-2026-11-05/cad-checks/003-fuelstorage.mjs.log`. This fixture uses the source CAD model with the
  actual published profile; it is not a byte-for-byte download of the published model.
- `fuelsupport` and `intakeobstacles` (9995) also passed. The latter initially missed bumper-height contact because
  fallback samples existed only at the top/bottom; dense vertical sampling fixes that. The surface fixture needed
  mass/state fields so contact impulses were finite. Keep initial failure logs in surface-checks for provenance.
- Main advanced to991484f (network-stats settings fix) during this task. Preserve it when merging/releasing.
- New self-contained numerical/browser tests are included in run_all. The9128 asset-heavy acceptance remains an
  explicit fixture test: generate using robot9128, supply `9128-published.json` from the community API, then run
  `tests/fuelstorage.mjs dist <fixture-dir>`. Do not silently treat missing local fixtures as a pass.

## Later validation and review fixes

- Latest full9128 test passed with88 fuel, zero low-side spills across spin/agitation/lateral motion,32 CAD guards and
 88/88 fired, none held or queued.2910 CAD import also passed:47 held, zero shooter overlap, 47/47 scored at1.2,2.5
 and4.8m, plus8/8 near empty; background tuning stayed responsive. See final-intake logs/results.tsv.
- All13 final numerical tests passed (fuel/rolling/storage/CAD/intake/hopper/drivetrain/robot contacts/caches/snapshots).
- Built-in5829/9995 full intake, shoot and refill, release, agitation and obstacle/disable checks passed. Network
 collision timing, fuel correction and loss/jitter tests passed so far; local WebSocket and CPU profiling still running.
- Review added hopper-only (`slideV`) loose-fuel contact and avoids an extra floor-only bumper impulse after lifting fuel.
 A new actual stepBallsRebuilt fixture checks the hopper-only case. Generic swept-step bounds now use each actual joint
 pivot instead of a child node's origin. Terrain is always checked through a sweep, even when the arm starts elevated.
 These final review refinements still need their focused reruns; do not mark the task deployed yet.
