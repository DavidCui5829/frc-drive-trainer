# Full gameplay regression — November 5, 2026

## Current task and saved state

Owner explicitly requested tests on every simulator subsystem that affects gameplay, after intake/hopper and
drivebase checks. Current branch: `codex/gameplay-regression`, based on deployed main `5e40dcd`.
Production app **1.318**, build **cdafc7cfc8e6** is READY on Vercel and Cloudflare Worker/Pages checks succeeded.
Vercel deployment: `dpl_A4L3h2wT14yiQe4mPYs7Tjxyf68R`; canonical version HTTP 200 matches the build.

The combined physics release is saved on main. See INTAKE_HOPPER_REVIEW.md / DRIVEBASE_REVIEW.md for root causes,
changes and focused validation. This task expands to the full regression matrix. Keep all original gameplay
thresholds. Diagnose failures; do not turn failing checks into passes by suppressing assertions or required features.

## Active full run

- Exec session **82092**, started from repository root; browser tests run **serially**.
- Command: `CHROME_PATH=/usr/bin/chromium SIM_TEST_NO_DRAW=1 SIM_TEST_PRELOAD=/workspace/frc-drive-trainer/work/use-system-chromium.mjs SIM_TEST_LOG_DIR=/workspace/frc-drive-trainer/work/gameplay-full-2026-11-05/logs bash tests/run_all.sh dist`.
- Main log: `work/gameplay-full-2026-11-05/suite.log`.
- Per-test full logs and machine-readable results: `work/gameplay-full-2026-11-05/logs/results.tsv` (sequence,
  failed flag, process exit, arguments, raw log). The suite preserves failures and continues through the matrix.
- Supplemental auto-continuation is queued in exec session **83882** (`continue-supplemental.py`), gated on the primary exit-code file; it cannot start a browser before the primary suite ends. Supplemental results go to supplemental.log / supplemental-exit-code.txt and the shared raw-log directory.
- Final exit code will be written to `work/gameplay-full-2026-11-05/exit-code.txt`.
- Source/build at start: main 5e40dcd; only harness/test-reporting files are being repaired during this initial pass.
  Do not change gameplay source or rebuild mid-pass. Failures requiring simulation changes get an isolated rerun.

## Harness fixes made for this run

The runner previously changed directory into tests/, although several newer scripts resolve tests/vendor and
assets relative to the repository root. Run at the root and explicitly prefix test paths, normalize the dist path,
and fix the imported-profile build path. Numeric/API tests continue to use their exit status; browser checks still
require successful exit, ERRORS [] and no FAIL marker. Per-test raw logs are retained.

The local browser adapter selects the installed Chromium, serves test build files over localhost, supports file
uploads, and admits the separate temporary imported-profile dist only. No external network restrictions are bypassed.
The primary sweep disables main-loop GPU drawing for deterministic, faster simulation checks. Additional visual
checks must run with drawing enabled; do not claim visual rendering verified by the headless logic-only pass.

Initial results include two confirmed reporting problems, with fixes saved in the working tree:
1. Runner's own negative fixtures inherited the exit-only flag from the outer unit invocation. Clear that flag for
   its nested fixtures. Runner's ten checks pass in isolation after the fix; rerun under the full harness too.
2. netinteractions passed all assertions / exited 0 but omitted its final ERRORS [] marker, so the strict runner
   reported failure. Append the marker after the existing errors assertion; rerun later. This is not a physics failure.
Do not erase the initial failed rows; record reruns separately.

## Coverage / remaining execution

Primary suite covers numerical physics, every drill / both fields / all built-in robots, intake/hopper/shooting,
terrain/field obstacles, fouls, match lifecycle/scoring/leaderboards, settings/controls, splitscreen, multiplayer,
loss/jitter, replays, custom robot import/publishing and PathPlanner.

Additional top-level scripts omitted by run_all.sh: hood, hopvis, hubview, perf, pick, realistic, robotcheck,
robotview, rot, rot2, rot3, studio, towerview, uxshots, fuelrubberband, lbscore, outlinecache.test, contactflow,
serverroom. Prepare a supplemental serial pass, with drawing enabled for visual diagnostics. Distinguish automated
assertion-based tests from screenshot/diagnostic scripts; inspect representative artifacts rather than calling an
exit-zero diagnostic proof of physical accuracy.

Native WebRTC/TURN is restricted in this managed runtime, and explicitly proxied browser fixtures have timed out
before page readiness. Run the original cases and record the actual stage/reason. Deterministic transport tests and
the real local WebSocket server path provide separate coverage; do not relabel them native school-network tests.
Cloudflare integration tests launch local wrangler with fresh temporary D1/KV; no production data writes authorized.

## Completion

Finish the complete primary/supplemental matrix, review every failure, rerun targeted repairs serially, and write a
coverage/results report with actual evidence and environmental limits. Commit/push any changes and update handoff.
Owner standing deployment policy remains direct production on main (no preview), if changes need releasing.

### Checkpoint: initial sweep still active

Harness repairs are pushed through 3967eeb. netsetup.test now independently covers ICE credentials/cache/expiry,
slow/error/malformed fallback, single initialization and route classifications; it passes without claiming a native
connection. AUTO picker now targets the supported drive/PathPlanner UI instead of removed shoot/skip modes.
The import-improvements fixture explicitly selects Repeat and checks the current agitation schema (328bd18).
These browser repairs are queued for the supplemental pass, not yet verified there.

Optional managed-runtime adapter is now saved under tests/support/browser-runtime.mjs, with portable invocation
instructions in tests/support/README.md. Active initial run still uses its original work/ adapter; no runtime gameplay
source has changed. Wrangler integration hit a read-only config registry; rerun with writable task-local XDG_CONFIG_HOME.

Additional initial findings retained in work/gameplay-full-2026-11-05/issues.md: fixed-NDC CAD picking fixture
missed its target (robotglb), and twin-turret launch-count fixture needs preload/ownership tracing (robotmulti).
No simulation workaround has been applied. Real 2910 import/interior tests both passed, including all 55 stored
fuel, zero recorded shooter overlap, unchanged editable bounds and all test shots scoring at 1.2/2.5/4.8 m.
netstable passed 46 injected drops, 204 exactly matching accepted fuel snapshots and zero sampled frozen frames;
this is deterministic transport coverage, not native WebRTC. Custom draft/community transfer passed isolated bulk
and reliable fallback lanes. Supplemental uses the newly saved portable adapter and writable local Wrangler config.

## November 5 completion checkpoint (UTC 13:45)

Primary and supplemental sweeps finished. Primary: **146 invocations, 115 initial passes, 31 initial failures**.
Supplemental: 22 assertion invocations (12 passes/10 failures), plus diagnostic/screenshot invocations recorded in
logs/diagnostics.tsv. Keep initial failures in results.tsv; reruns follow at sequences 301+ and 401+.

Active repair pass: exec **62065**, repair-pass.log / repair-exit-code.txt. Followup **69054** waits for that file,
then runs the repaired AUTO picker, aiming-lead experiments, an isolated fixed-hood-pose fixture and seeded feed trace.
No gameplay runtime change made yet. Source main remains 5e40dcd. Branch through 4cab6da; additional fixture repairs
are in the working tree (save before transfer). Do not run another browser alongside either serial pass.

Confirmed:
- Writable XDG_CONFIG_HOME fixes Wrangler; cfsite and cf/cfrobots integration reruns pass against disposable local state.
- Before-drivebase comparison: moving aim overshoot **2.6° before vs16° current**, tolerance14.4/14.5° respectively.
  Real steering braking current limits must stay; investigate aiming delay/profile, with existing __aimA/__aimL hooks.
- Raised-hood fixture gives exactly the same -7.2cm gap both drivebase versions. Test currently forces angle after
  physics while the real shooter controller retracts it between samples. Fixed-pose diagnostic queued; no collider fix yet.
- Robotmulti trace proves only9 fuel physically fit its tiny synthetic CAD hopper, and all9 launch from both turrets;
  previous >=12 launches was impossible. Test now asserts actual preload>=8, all loaded fuel fires, none remains,
  and still requires two muzzle positions with >=3 launches on the secondary. No gameplay capacity changed.
- Robotglb passes with drawing enabled; its pick fixture requires preview rendering/camera readiness. Import improvements
  passes the current explicit agitation profile, cancellation, worker failure, rebuild/reopen and responsiveness checks.
- netbar trace passes; first-trench yaw was0.017°, later maxima were near neutral fuel/far-wall contacts. Fixture now
  waits for all collision data, uses a reproducible seed and stops after this trench clears, keeping original thresholds.
- Manual AUTO at all14 starts per built-in shooting robot passed through teleop after correcting the fixture's duration
  (AUTO lasts20s, not17s). P1 retains its single-player PP selection in storage but effective shared mode is drive;
  assert autoModeNow in each context, rather than requiring storage mutation or removed shared AUTO controls.
- Outline-cache test used an obsolete [x,y,[5 heights]] profile; runtime uses five xyz poses and reuses output arrays.
  Correct profile and recomputation/cache assertions pass. MK5n visual diagnostics must wait for __cadLoaded rather
  than __robotLoaded (it is the drive-base CAD renderer, not the articulated robot-model renderer).

Still unresolved: feed9995 one initial load held53 after one shot; another run emptied324/324 but averaged10.79/s
below11.4 threshold. jam9995 empties all trials but has intermittent >2.5s gaps; some sampled holds are explicitly
out-of-range. Trench identity-based scoring catches one miss among8 in the first lane case (old alliance totals hid it).
Native PeerJS/UDP tests are blocked by this runtime's network policy; local WS and deterministic protocol coverage
passed. UX screenshot pass timed out; rerun representative rendering with drawing enabled and inspect artifacts.

### Further repair findings

- Aiming experiment: lead0.08s (was0.06) passes original aimstep thresholds: moving overshoot11.4° vs14.3°
  tolerance, static settle0.86/1.20/0.88s, no static/strafe overshoot. 0.10s failed the existing static settle limit
  (1.34s), so it was not selected. Source now uses0.08, pending rebuilt integrated shooter/drive validation.
- Publishing integration revealed actual submitter-roster staleness: status changes to approved while public list cache
  remains fresh. refreshStatus now invalidates that cache on status changes so the next picker navigation refreshes;
  no new polling loop/service, no draft deletion. Existing integration must pass after rebuild.
- Connected Vercel API read confirmed the real 5829 Server was listed empty at13:47UTC. Direct tunnel CONNECT was
  rejected403 by this runtime's proxy. Do not interpret that as server failure or native live gameplay validation.
- Original local WS server test ran its real driving/match authority/leader handoff checks successfully but failed only
  the blocked PeerJS fallback. tests/serverroom.mjs now has an explicit --ws-only scope flag replacing the work-only copy.
- All source changes are still pending integrated validation; don't deploy until the focused checks finish.

Fixed-pose hood diagnostic passes original thresholds: straight raised hood stops3mm from the bar, turned4mm;
retracted controller passes under. The old fixture forced the angle only after physics and allowed automatic
retraction between samples; tests/hood now isolates the raised collider by holding its actuator state through each tick.
No game collider was weakened or disabled. Six-load deterministic feed trace (seed5829) passed324/324,11.95/s,
0.4cm plate penetration, no off-path feeds; original unseeded rare failure remains a documented open investigation.

Active integrated pass: **exec22892**, final-pass.log / final-exit-code.txt, sequence501+. It uses a fresh build
with source aiming/cache fixes, and covers original aim/stop-shoot/hold/coast thresholds, raised hood, netbar seeds
5829/1706/604, clean-scene trench trajectory diagnostic, readiness-scoped jam trace, original random feed,
publishing end-to-end, real2910 interior, contacts/network protocol/custom robots/local WS, shooting, MK5n drills,
performance and drawing-enabled visual checks. Do not run another browser until it finishes. Earlier jobs62065/69054
are complete. Changelog updated; final commit/release must follow integrated validation and final results report.

Trench miss root cause confirmed in integrated clean-scene trace: queued fuel launched atx5.94 with RT released,
hood43.8° vs target20.6°, ready=false. The release loop used RS.shoot&&!ready, so releasing RT bypassed every
readiness hold. Source now holds whenever !ready, preserving queued fuel until a valid shooting command resumes.
New feederrelease.test fails before the change and passes afterward (trigger-off hold, readiness, RPM, staged
preloads, exactly-once resume and manual-mode override). Browser validation requires a new build after active22892
finishes; do not claim this source fix integrated yet.

Model contact sheets now render explicit full-quality frames rather than keeping an unrestricted software-rendering
loop busy during PNG capture. Same scene/quality/settings, no game renderer changes. Six-angle9995 and MK5n sheets
completed and representative MK5n/9995 images were inspected. UX capture uses the same one-frame approach;
rerun it if the old continuous-render version times out. This is test-process CPU reduction, not a game FPS claim.
Queued pass exec86748 waits for22892 completion, then builds source including queued-release fix and runs sequence601+:
feeder unit, trench9995, stopshoot, trenchrt, hopshoot, fueltransfer, snapshotfuel, intakeflow and feed seeds5829/1706/604.
Feed test now prints a repeatable seed and per-load readiness/remaining-fuel diagnostics so rare failures are recoverable.

## Latest active checkpoint (UTC14:26)

Integrated22892 ended; queued-release pass86748 ended. Trench9995 now passes original identity-based scoring and
no-tucked-shot thresholds after the source hold fix; move-stop tests remain8/8, both robots fill/shoot/refill completely.
Feed5829 and1706 seeds passed, but604 reproduced a real stationary jam: second load fired2,52 remained, ready=true.
All52 positions are saved in tests/fixtures/hopper/9995-corner-jam.json. This is still an OPEN gameplay issue.

Seed alone was insufficient because the test seeded in a separate browser evaluation and did not reset its controller
tick phase. Feed fixture now seeds inside the synchronous physics run, resets tick/simTime/drivetrain and waits LD.done.
Do not dismiss the observed jam because a later asynchronous run passed. Need direct same-pile evidence.

Active **exec36128**, corner-snapshot-probe.log / corner-snapshot-probe-exit-code.txt, sequence811. It recreates the
52-ball snapshot with original flow, checks whether it remains jammed for two6s intervals, then changes only the
stepHopper force-direction function to a candidate continuous traction transition. It checks that positions did not
change at the function swap and that the same fuel then drains. Candidate source/function are work/sim-roller-candidate.html
and roller-candidate-function.js. **Candidate has NOT been applied to src or deployed.** Previous seed-only rescue
probe801 did not reproduce the jam (rescue=null), so it does not validate the candidate.

Visual pass11308 finished. Original jam timer counted empty-hopper time before later field-fuel pickups as a jam;
fix resets its >=5-fuel availability interval without weakening2.5s or emptying thresholds. Seed5829 ten-motion cases
pass; PathPlanner and raw-CAD picking pass. UX continuous-render tests were stopped/superseded, not called passes.
UX helper now keeps the ordinary RAF renderer off for the static audit and explicitly renders each requested full-quality
main/split/menu frame. Rerun correct ONLY labels: home,game_free_ds,game_match_auto,game_match_shift,split_free,split_match
at1280x720 and390x844, then inspect captures. No production graphics options changed.

Current pushed checkpoint df2198f plus source queue fix3f0428c; working fixture updates need saving. Production is
still5e40dcd. Do not deploy until the hopper investigation and final targeted checks have an honest result/report.
