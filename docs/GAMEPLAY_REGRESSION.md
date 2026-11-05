# Gameplay regression — November 5, 2026

## Result and remaining limits

Completed the full **146-invocation baseline sweep** from production main5e40dcd, plus supplemental scripts,
controlled experiments, targeted reruns and rendering diagnostics. Baseline:115 passes/31 failures. All attempts,
including initial failures and rejected experiments, are retained in [the results ledger](gameplay-results-2026-11-05.json).
This is subsystem coverage, not a claim that every possible game state or real-world physical effect is certified.

Of the31 initial failures,17 were resolved by verified game fixes or corrected fixtures,13 native network scenarios
were blocked by this managed runtime, and one early-run hopper stall remains an **unresolved observation**.
Subsequent controlled hopper runs passed30/30 full loads (1,620/1,620 fuel),11.82–12.33 fuel/s, using seeds604,
1706,5829 and controller phases0,40,79. Preserve the early failure; these passes do not prove that it cannot recur.

Production release is authorized directly to main Vercel and Cloudflare, with no preview. The validated source
checkpoint is on codex/gameplay-regression, based on main5e40dcd; release by fast-forward after final build checks.
Deployment receipt: work/gameplay-full-2026-11-05/production-release-state.json. Verify the exact final main commit,
Cloudflare provider checks and canonical Vercel version when resuming; do not infer a completed deployment from this
source checkpoint alone. No new paid services, hosting plan changes, game features or graphics reductions.

## Game fixes

1. **Moving-to-stopped aim:** steering braking correctly obeyed its motor current limit, but the heading controller
   still assumed60ms actuator response. Its moving-stop overshoot increased2.6° before the motor fix to16° afterward,
   outside14.5° shot tolerance. An80ms prediction passes the original limits:11.4° overshoot within14.3° tolerance;
   static settling0.86/1.20/0.90s and no static/strafe overshoot.100ms was rejected because static settling exceeded
   the existing1.3s limit. Motor physics, current limits, drivetrain speed and controller gains were preserved.
2. **Queued trench shot:** the feeder held on `RS.shoot&&!ready`; releasing RT bypassed the hold. A traced fuel
   discharged atx5.94 with ready=false and hood43.8° vs20.6° target, after leaving the scoring zone. Hold now remains
   whenever readiness is false. The same fuel stays queued until a valid command resumes; no fuel is deleted.
   feederrelease.test fails before/passes after, covering trigger release, current readiness, RPM recovery, staged
   preload, exactly-once resumption and the existing manual shooting override. Trench shooting passes original scoring
   and zero-tucked-shot thresholds; all six move-stop cases still score8/8.
3. **Approved robot picker:** approval status could update while the public robot list remained cached for60s,
   leaving the submitter on the draft. Status transitions invalidate that cache for the next picker visit. No extra
   polling loop. Full local Worker publishing/review/approval/reload/submitter switch test passes, including one published
   roster entry, preserved editor draft and no orphan preview models.

Runtime files: src/sim_src.html and src/robot_editor.js; release notes: src/changelog.json. See
INTAKE_HOPPER_REVIEW.md / DRIVEBASE_REVIEW.md for the previously deployed intake frame-force, recovery and tire-load fixes.

## Coverage and evidence

| Area | Checks and actual outcome |
| --- | --- |
| Driving/electrical/contact math | Tire-load force/moment conservation, support/tipping limits, zero-support wheels, steering current budgets, braking, momentum/energy contact properties pass. Straight/coasting at three headings and aim hold pass. |
| Intake/hopper | Continuous visible handoff,2x drivetrain roller target, multiple speeds/widths, moving/turning capture, release, full capacity, conservation, agitation and complete shoot/refill pass for both built-in shooters.61/61 and54/54 refill; no recovery teleport. |
| Shooting | Built-in chassis/turret, stop transitions, hub/ferry switching, moving trench, cable wrap, feed-corner/plate contact and twin-turret import pass scoped checks. Final controlled30 full loads all fire; pooled rates remain within original11.4–13.0 band. |
| Real2910 CAD | Original editable bounds preserved;55 held, zero recorded storage/shooter overlap, rear capture refused, all test shots score at1.2/2.5/4.8m.346k triangles/3.26MB, within existing limits. Import build responsiveness and geometry reuse pass. |
| Field obstacles | Walls, thin contacts, tower/pins, bump/trench clearance, nets under bars, raised hood, fuel impacts and outpost/corral/human-player flows pass. Net tests across three seeds retain all fuel, no squeeze loss, max1.6cm beam penetration (limit2.5cm), original turning/speed bounds. |
| Modes/controls | All three built-ins across REBUILT/practice and every drill smoke-tested; splitscreen independent movement/intake, menus, settings, pause, robot swaps and battery reset pass. Manual AUTO at14 starts per shooting robot passes through teleop; imported PathPlanner paths/events/missing-path behavior pass. |
| Rules/matches | G403/G407/G408/G418/G420, pin release, solo applicability, match phases/timing, results and alliance score policy pass local checks. Native referee synchronization remains blocked. |
| Leaderboards/replays/API | Own-alliance score, best retention, version refusal, stock settings, upload/retry, replay recording/seek/playback and local Worker D1/KV flows pass. Disposable state only; no production score writes. |
| Multiplayer | Real isolated local WebSocket host: movement, snapshots, leader authority, match start and leader handoff pass. Deterministic room transport: loss/jitter/reorder, matching authoritative fuel, neutral controls, bounded interpolation/reconnect pass. Pre-merge run47 injected drops,202 matching fuel snapshots, zero sampled freezes. Post-merge51 drops,223 matching snapshots,1.7% sampled freezes and4.35cm maximum step pass original12%/15cm limits. |
| Custom robots | Draft/community pickers, exact model transfer, reliable fallback, slow join keepalive, bulk backpressure, manifest immutability/private-field isolation, splitscreen and explicit missing replay model pass. These are fixture models, not every published team's actual CAD. |
| Rendering/responsiveness | Six-angle robot sheets and desktop/portrait home/free/match/split frames rendered and representative images inspected. Frame capture explicitly renders the selected scene quality without continuous software-rendering contention. No game graphics changes. |

Physics coefficients are empirical; terrain/tipping and CAD collision sampling have finite resolution. These tests
cannot establish real-world calibration for every robot, hardware gamepad, impact or school network.

### Native networking

Attempted original online, online_tabs, lobby, rooms, netice, netcheck, onlineauto, onlineend, netjitter, netloss,
onlinealign, refsync and stressroom scenarios. Pages initialize after the local fixture adapter fix, then the proxy
blocks PeerJS signaling; this runtime also has no usable native UDP candidate. Some earlier attempts timed out at
page readiness before the adapter was repaired. No native LAN/direct/TURN result is claimed.

Independent ICE setup/cache/expiry, malformed/error/slow fallback, callback-once behavior and LAN/direct/relay reason
classification pass netsetup.test. Cloudflare TURN API integration passes with local provider mocks, including failure
fallback and usage authentication. These checks do not establish real relay reachability or latency.

The connected Vercel API confirmed a live empty5829 Server room; direct access to its trycloudflare tunnel received
proxy CONNECT403. This is an environment block, not evidence that the user's server is down. Local WS gameplay
passes via `node tests/serverroom.mjs dist --ws-only`; that flag explicitly excludes native PeerJS fallback.

### Unresolved hopper observation

Initial unseeded feed run fired271/324 (one load stopped after one shot). A later uncontrolled seed604 run fired
272/324 (second load:52 held, shooter ready). Its positions are preserved in
`tests/fixtures/hopper/9995-corner-jam.json`. Positions with zeroed velocities drain normally and do not reproduce it.
Three synchronous seed probes and the final30-load seed/phase matrix all empty with original roller forces.

The old test seeded in a separate browser evaluation, started at an uncontrolled controller phase and did not wait
for LD.done. Current test seeds inside the synchronous run, waits for all loading/collision data, resets initial
controller/drivetrain timing, and logs seed, phase, readiness, roller state, queues and remaining positions/velocities.
An unproven continuous-traction candidate exists only under work/; its probes did not reproduce a stalled pile, so it
was not applied to source. Do not describe this as a confirmed hopper fix or silently discard the early failure.
Next step if it recurs: capture complete velocities/ownership/controller state, verify a fully loaded UI state, and
compare both solvers from that identical state before changing force/packing parameters.

## Test repairs

- Runner now uses repository-root paths, normalizes dist and preserves raw per-test logs/status. Browser checks still
  require exit0, ERRORS[] and no FAIL marker. Numeric/API tests use exit status. Nested negative runner fixtures clear
  inherited test-mode flags;10 runner checks pass. netinteractions now prints its marker after the existing error assert;
  intakebounce actually collects/fails browser errors.
- AUTO fixtures targeted shoot/skip modes deliberately removed in02a3aaa. Current tests exercise manual shared AUTO
  and imported single-player PathPlanner; no removed game option was restored. Effective mode is checked per context,
  preserving the stored single-player selection. AUTO lasts20s plus3s transition; the new start test runs25s.
- Import test explicitly selects current agitation behavior/schema introduced in328bd18. Twin turret fixture physically
  fits9 fuel; it now requires>=8 loaded, every loaded fuel fired, none left, and both muzzles (secondary>=3 launches),
  replacing impossible>=12 launches from9 fuel. No game capacity change.
- CAD picking enables its live preview. MK5n visual readiness uses CAD loading, articulated robots use robot loading.
  Hood cache fixture now supplies five xyz poses and checks pooled output recomputation. Raised-hood collision test
  holds its actuator through the physics tick; the old fixture let the safety controller retract between forced samples.
  The collider stops3–4mm from the bar, retaining the original3.5cm penetration/3cm gap limits.
- Net-bar test waits for all collision data and isolates the intended first trench rather than later neutral-fuel/far-wall
  impacts. Original turning, speed, retention and penetration limits remain. Jam gap timing resets when fewer than five
  fuel remain; empty time before later field-fuel pickups is not counted as a jam. Original2.5s/emptying limits remain.
- Local Wrangler uses writable task-local XDG_CONFIG_HOME; original failures were read-only config registry writes.
  API, robot publishing and TURN integration reruns pass against disposable D1/KV.

## Performance, artifacts and reproduction

No new game hot-path allocation or service. Aim/queue changes are scalar control logic; approval invalidation happens
on status transitions. Isolated tire-model optimization from the prior release remains unchanged. Whole software-
Chromium diagnostics varied215–584ms CPU/simulated second single,296–412 split across conditions; these do not show
an overall FPS improvement or a measured regression from this small control change. Latest low-quality render
94 calls/319,983 triangles. Real-device FPS/relay latency remain unverified. Static screenshot capture avoids excess
GPU queue work while retaining the requested scene quality; it is a testing-process optimization.

Raw logs/phase scripts: work/gameplay-full-2026-11-05/. Results ledger stores every attempt, including intentionally
rejected experiments and interrupted/superseded visuals; do not total all failed experiments as release regressions.
Native network cases remain failed/blocked, not silently marked passed. Final controlled proof901–906 is6/6 passing.

```sh
python3 build.py
CHROME_PATH=/usr/bin/chromium \
SIM_TEST_PRELOAD="$PWD/tests/support/browser-runtime.mjs" \
SIM_TEST_LOG_DIR="$PWD/work/regression-logs" \
XDG_CONFIG_HOME="$PWD/work/wrangler-config" \
bash tests/run_all.sh dist
# A deterministic full-load case: seed604, controller phase79
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/feed9995.mjs dist 604 79
```

Run browser scripts serially. Optional SIM_TEST_NO_DRAW=1 is for logic checks, not proof of rendered output. Visual
scripts explicitly render their captured frames; inspect artifacts. Native tests need a runtime permitting signaling,
UDP and the server tunnel. See tests/support/README.md and DEVELOPMENT_STANDARDS.md before resuming.

## Concurrent main updates preserved

Before release, origin/main advanced to a2f8fd1 (af55aea cached/recent server selection with a6s fresh-list deadline;
a2f8fd1 automatically ends an empty server room's match). These updates were merged in2edee6f, preserving their
changelog and empty-room assertions together with explicit --ws-only coverage. A focused local server/protocol/update
rerun follows the merge. New serverselection.test independently passes cache freshness, private/busy rooms,6s deadline,
error fallback and late-response exactly-once behavior. It does not claim a real remote tunnel connection.

Post-merge verification passes3/3: real local WS movement/authority/leadership plus empty-room match reset,
loss/jitter protocol and forced reload. serverselection.test passes all cache/deadline/fallback cases. Final metadata
build is regenerated after the final documentation/test commit; release smoke/API receipts remain workspace artifacts.
