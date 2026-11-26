# Netcode rewrite: rollback (started 2026-11-16)

**Latest branch checkpoint (2026-11-17):** an independent experimental full-room rollback
mode, confirmed state recovery and blocky shadows are implemented on
`codex/frs-netcode-integration`. It remains off by default and is not deployed. The stage
plan below predates that implementation; use the [Claude handoff](CLAUDE_NETCODE_HANDOFF_2026-11-17.md)
for current behavior, measured results and outstanding tests.

The owner asked for FRS-style netcode. Today one browser (the host) runs the match and everyone else sees a delayed copy with
prediction on top (`docs/ONLINE_MULTIPLAYER.md`). FRS runs the same simulation on every computer and sends only controls; a
late control makes that computer rewind a few frames and re-run them. This file is the plan and the record of what is done.
The current mode stays the default until the new one is measured better; the new one arrives behind a setting.

## What rollback needs, and where we are

| Need | State |
| --- | --- |
| The whole match state can be saved and restored exactly | **Single player and fixed room rosters tested.** `simSave()` / `simLoad()`; live robot/hopper references preserved |
| Same state + same controls = same result, bit for bit, on one computer | **Done (stage 1).** `tests/determinism.mjs` |
| The same on two different computers (browsers, CPUs) | Not yet. Risk: `Math.sin/cos/atan2/exp/pow/hypot` may differ in the last bit between engines (FRS ships its own math for this). Stage 3 |
| Every lazily built table exists before the match starts | Not yet. Found in stage 1: the first shot of a page builds shot tables, and a run before and after that differ. Stage 2 |
| Re-running N frames fits in one frame | Measured, stage 1: 5 s of match with 456 fuel takes 1.04 s here (no GPU), so 100 ms of rewind costs ~21 ms. Too slow for the full field every frame: stage 4 limits what is re-run |
| Recover lost control transitions before their host deadline | **Done on the integration branch:** numbered history, original timestamps, snapshot acknowledgements, bounded queues |
| Controls relayed with a shared frame number; input delay; late-input rewind | Implemented in the opt-in room mode; transport and exact replay tests on the integration branch |
| Desync detection (state checksums) and recovery (resend state) | Implemented; full-field dedicated WebSocket test repairs deliberate corruption |

## Stage 1 (done 2026-11-16): save, restore, repeat

- Finding: the sim did not repeat itself. The same start and controls twice in one page ended 1 m apart, because there was no
  full reset or snapshot (wheel angles, mechanism state and so on carried over).
- `simSave()` copies everything the physics reads: robot, mechanisms, battery, stick, match and score, human players, referee,
  hub lane queues and timers, every fuel, the fuel contact grid's working lists, the clocks and the seeded random number.
  Shared references are kept (a fuel in the hopper is the same object in both lists). Meshes and the DOM are not state.
- `simLoad()` puts it back into the live objects.
- Measured (`tests/determinism.mjs`, 5 s scripted drive, intake and shooting): after `simLoad`, the re-run matches bit for bit:
  robot pose, speeds, module angles, battery, and all 456 fuel (0 numbers differ). Save 0.5 ms, restore 0.5 ms.
- Not covered yet: rooms (one context per driver, `SPLIT`), the AI defender, `Math.random` (the test seeds it; 51 call sites
  in the page, 9 in simulation code: shooter spread, human player, feeder) and wall-clock time in the simulation (none found
  in the stepping functions).

## Stage 2 (in progress)

Done 2026-11-17:

- **One seeded random generator for the simulation** (`simRand`, saved with the state): the 22 `Math.random` calls in match
  simulation code (shot spread, feeder timing, hub exits, human player) use it. Seeded differently on every page load, as
  before; a lockstep room sets the seed.
- **Save and restore for rooms:** every driver's robot, mechanisms, battery and stick, keyed by driver id.
- **The lockstep engine** (`LS`, `lsStart / lsReceive / lsAdvance / lsHash`): frames of 80 steps (20 ms, the rate controls were
  always read at), a table of each driver's controls by frame, the state saved before each of the last 24 frames, prediction
  ("same as that driver's newest known controls") and rollback (load the state before the first frame run with wrong
  controls, re-run to now). Drivers are stepped in id order on every page. Pop-ups, rumble and sounds are silent in a re-run.
- **`tests/lockstep.mjs`:** a room of two robots driving through the fuel, intaking and shooting for 6 s.
  - Controls on time vs the second driver's controls 1-9 frames late (sticks moving every frame, so nearly every late frame
    was predicted wrong): 197 rollbacks, 1,057 frames re-run, and the match is bit for bit the same at every one of the 300
    frames (robots, fuel, score, random seed).
  - A second, separate page running the same room from the same seed and controls gets the same match.
  - Cost here (no GPU, 456 fuel): 6 s of match takes 2.7 s to compute; with the rollbacks 11.3 s, i.e. about 8 ms per
    re-run frame, worst frame 146 ms. Too slow as it is: stage 3 must make re-runs cheaper (only awake fuel near robots).
- **What the test found on the way** (each made a re-run differ; all fixed in `simSave` / `simLoad`):
  - the robot profile was copied with the state, so after a restore the sim saw "another robot" and dropped the cached net
    roof height: configuration objects (profiles, settings) are now kept by reference;
  - things that point at a robot (a fuel's owner) pointed at a copy after a restore: the live objects now stand for the
    saved ones;
  - the hub's queues are sets of fuel, and their members were not copied;
  - the fuel step's list of fuel pinned against a wall was not saved.

Still to do in stage 2:

1. Warm every lazy table before the match (the test runs the match once first for this).
2. The same starting state on every page: send the host's saved state to joiners (it is also the recovery path for a desync),
   and the settings the simulation reads (`S.pro`, `bumperIn`, `tireFade`, `net`, `steerKP/KD`, `hpThrow`, battery options,
   `deadband`, and each driver's drive preferences) from the host's copy for every driver.
3. The network part: controls stamped with a frame number over the fast lane (the last few frames repeated in every packet),
   the host relaying between joiners, an input delay of 2-3 frames, and a shared frame clock.
4. Two browsers through the test transport with delay, loss and jitter: the same hash on both pages for every confirmed frame.
5. A setting to turn it on in a room.

### Integration branch, 2026-11-16

`codex/frs-netcode-integration`, based on `b4022ed`. GitHub only, not deployed.

- Fixed a stage 1 reference bug: `simLoad` cloned `fuel.own` into a detached hopper.
  Restores now bind saved root objects to the live objects **before** cloning any
  child. Held/feed/intake fuel and fuel-grid lists retain the correct shared fuel
  references. Set contents and ArrayBuffers are cloned too.
- Snapshots include every room driver's player, mechanisms, battery and stick.
  They reject changed robot/seat layouts before mutating any state. Connection,
  input-delivery and rendering state are deliberately outside the physics save.
  These remain in-memory snapshots, not a network serialization format.
- Physical randomness (shooting, feed timing, intake, human players, hub exits and
  shift tiebreak) uses its own saved integer PRNG. Drawing, audio and room IDs do
  not advance it. Distributions and physics constants are unchanged.
- `tests/netroomstate.mjs` runs actual two-robot room physics, carried and loose
  fuel, steering and 16 shots. Cold/warm runs and a mid-match rewind agree exactly;
  a second isolated Chromium page produces the same trace hash. This is **same
  browser/CPU** evidence, not proof of Chrome/Firefox/Safari equivalence. The
  scripted test does not implement input relay or late-input rollback.
- `NetInputs.Journal` sends at most 12 numbered control samples (one second of
  history), retaining their original timestamps. Snapshot acknowledgements prune
  them. The host inserts recovered entries in sequence order instead of dropping
  every entry older than the newest queued one. Already applied older controls
  never reactivate an old stick/button. History can repair loss while a control
  is still inside the playout buffer; it **cannot** undo an input that arrived
  after physics already used a newer one. That requires the shared-tick rollback
  scheduler in steps 4–5 above. No artificial extra input delay was added.
- Joiner drivetrain prediction carries fractional 0.25 ms tick time, as the host
  already did. At 144 Hz, rounding every frame previously ran 4,032 ticks/sec
  instead of 4,000. The new clock tests cover 30–240 Hz and a fractional host pace.

The uploaded client archive does not include FRS's rollback WASM engine or its
worker dependency chunks. Its visible interfaces confirm a worker, recycled
buffers, input delay and a default 8 ms work budget. They do not expose the engine
implementation. See `docs/research/FRS_UPLOAD_REVIEW_2026-11-16.json` for hashes,
observed files and source limits, and `docs/FRS_NETCODE_HANDOFF.md` for validation.

**Do not enable full-room rollback yet.** Still needed: canonical room config and
input ticks, deterministic input sampling, all lazy-table readiness, simulation
side-effect isolation (audio/rumble/events must not repeat during rewind), bounded
replay scheduling, portable state transfer/checksums, recovery on mismatch, and
cross-engine/performance tests. Fuel remains host authoritative; the dedicated
host has not been replaced by a relay. Existing `netRollback`/`netSnapCorr`
experiments remain at their prior defaults.

## Stage 3: fuel, checksums, different computers

- Fuel inside the rollback. Re-run budget: only awake fuel near robots, the rest held (it is asleep and does not change).
- A state checksum every second; on a mismatch the host's state is sent and loaded (never a silent desync).
- Deterministic math: replace the transcendental functions used by the simulation with fixed implementations if two different
  browsers disagree (to be measured first: Chrome on two CPUs, then Firefox / Safari).

## Stage 4: make it the default

- Measure against the current mode with the existing probes (drawn error, fuel jerk, input-to-motion delay) and in real rooms.
- Server rooms: the dedicated host becomes a relay and referee of record. (Referee of record for the online team boards: November 25,
  2026, see "The server room as referee of record for the team boards".)

## Resumed integration, 2026-11-17

Merged main through `a6dca99` and retained its pinned-fuel work-list restore and regression scenario.
`tests/lockstep.mjs` now drives the same `NetRollback.Session` as live rooms, rather than a second unwired scheduler.
New authoritative input deadlines let the host neutralize a frozen connected driver's missing controls after
a ping-aware grace period. Reliable corrections replay that decision on the driver too; late packets cannot
resurrect the old command, and a genuinely fresh frame resumes control. Capability is now `rb:3`.

Online PathPlanner was already single-player-only (`autoModeNow`); a stored single-player selection no longer
needlessly disables rollback. This does not add or remove PathPlanner functionality. Cross-engine math and
production performance remain validation gates; keep opt-in and GitHub-only until supported by measurements.

**Resume fixed (Claude, 2026-11-17).** Cause confirmed: while a driver was suspended the host neutralised its
frames up to its own `head+1` every tick, and the driver's fresh input (sampled at its own `head+1`, arriving a
few frames later) always conflicted. Now the first newer packet from a suspended driver sets an agreed resume
frame `head + delay + 2 + ping/20`; neutral stops before it, the driver's input there is accepted and the driver
resumes. If nothing arrives by the grace deadline, neutral filling continues (no stall). `netrollbackroom.mjs`
passes: 1.6 s blackout, 83 neutral frames, resume, matching confirmed hashes. A blackout longer than the
32-frame window is repaired by a checkpoint (seen as 2 recoveries on the joiner), as designed.
`netroomdeadline.test.mjs` covers the handshake.

### Status after the Claude pass (2026-11-17)

- **Six drivers** (`tests/netroomsix.mjs`): 3x 5829 + 3x 9995, 456 fuel, sticks changing every frame, five drivers
  1-9 frames late: 217 rewinds / 1,041 replayed frames, final hash identical to the on-time run.
- **Cost (this sandbox CPU, physics only, no drawing):** one 20 ms frame of 6 robots + 456 fuel = 14.6 ms
  (8.3 ms without fuel; 4.0 ms for 1 robot + fuel). Save 1.2 ms, load 1.5 ms. Checksum was 9.9 ms (JSON + base64
  + string hash); now a direct graph hash, 4.2 ms, once a second. With replays a six-driver tick costs 90-180 ms
  here: **a full six-driver room cannot run rollback in real time on this CPU**, which is why the mode stays
  opt-in. The normal snapshot mode is unchanged and remains the default.
- **Seeds:** `simSeed` again starts random per page load (as on main). A fixed start seed made every test run
  replay one random sequence, which happened to fail `intakebounce` and `feed9995` (both pass with random seeds,
  and on main). Rooms still share the host's seed through the boot state; `netroomstate.mjs` now seeds itself.
- **Not done / not verifiable here:** Firefox and Safari (only Chromium is installed; V8's fdlibm-based Math is
  the same on every CPU, other engines are untested, and a mismatch is repaired by checkpoint, not hidden);
  real-hardware frame times; fuel sleeping to cut the per-frame cost (stage 3), which changes single-player
  physics and needs its own validation; PathPlanner inside rollback; making rollback the default (stage 4).

### Rollback is the default (2026-11-17, later)

Fuel sleeping already existed (fuel at rest below 4 cm/s sleeps unless a robot is near; sleeping pairs are skipped in the
contact passes), so the work went where the measured time was:

- **Fuel step** (six robots driving into the full field, this machine): 4.7 -> 3.1 ms per 20 ms frame; whole frame
  9.8 -> 7.6 ms. Exact far-distance early outs in `circleVsBot`/`circleVsApp` (identical final state hash), and a wake
  circle of the robot's real reach + 0.3 m instead of a square about twice the area.
- **Input delay** per room: the two highest pings' one-way trip + 10 ms, in 20 ms frames, 1-3. Sent in `rbBoot`
  (capability `rb:4`). In the two-browser real-protocol match it chose 3 frames; rewinds fell to 16-36 in 30 s.
- **Catch-up budget**: a page behind the clock may use 14 ms per display frame (8 normally). With a fixed 8 ms a
  step that costs more than 8 ms gave one step per display frame, and a slower display then fell behind for good.
- **CPU guard**: a page more than 15 frames behind for 3 s (not hidden, not waiting for controls, not in the first
  2 s) sends the room back to host snapshots for the rest of the room (`ONL.rbSlow`, cleared on leaving).
- **Desync fixed**: a tiny negative stick rounded to `-0` in the owner's journal, but JSON delivered `0` to the host;
  `atan2` differs for `-0`. Found by `tests/rbroom.mjs` (20 mismatches in a 30 s match); controls are now canonical
  and the same match has 0.
- **Default**: `netRoomRollback` is on; a one-time `_rb1` migration turns it on for saved settings, after which the
  host's choice sticks. Snapshot-mode tests (`stressroom`, `netmechlead`) ask for snapshots explicitly.

Measured with `tests/rbroom.mjs` (real connection server, real match):
- Host + 1 joiner (two browsers): both pages in rollback for 30 s, on the room clock, 38-39 % of the time simulating,
  0 mismatches, all 32 shared confirmed frames identical.
- Host + 3 joiners on this 4-core VM: four full simulations on four cores run at about half speed (each page ~31 ms
  per frame against ~6 ms alone); the guard moved the room to snapshots and all four stayed connected. On four real
  computers each page has its own CPU; that case is not measurable here.

Still open: real-device frame times for 4-6 drivers, Firefox/Safari determinism (a mismatch is repaired from the
host's checkpoint, not hidden), PathPlanner inside rollback.
### Follow-up on `codex/rollback-hotpath` (2026-11-17; GitHub only)

### Implementation-only follow-up (2026-11-17; Claude testing pending)

`codex/rollback-state-performance` contains checkpoint arena reuse, immutable CAD references,
canonical private-robot IDs/profiles, authority revision ordering, lifecycle/recovery guards and
scratch-buffer reuse. Build and generated-JavaScript syntax checks pass. The owner assigned all
gameplay/network/performance testing to Claude; none was run for these changes. No measured FPS
gain or six-driver real-time claim. (Claude's validation and merge: next section.)
Commit map, limits and validation targets: [implementation handoff](CLAUDE_ROLLBACK_IMPLEMENTATION_2026-11-17.md).

### Earlier follow-up on `codex/rollback-hotpath` (2026-11-17; GitHub only)

Fixed a subsequent-match resume bug: `c.rbRow` survived a new epoch, suppressing fresh low frame
numbers, and collided with snapshot prediction's array-valued property. The validated input
watermark now belongs to the epoch (`R.resumeRows`). A second-epoch blackout is covered by
the live loss/jitter test, and malformed/future rows cannot poison the watermark.

Collision queries reuse same-point field-grid coordinates and same-sweep robot poses, with an
early local-axis bumper rejection. Restore keeps existing root fields and removes only fields
missing from a snapshot. 280,000 numeric query comparisons and the six-driver replay retain exact
physics. Warmed A/B frame time was effectively unchanged (15.15 vs 15.08 ms); restore median was
1.895 vs 1.710 ms. Do not claim this fixes six-player FPS. Keep rollback opt-in and do not deploy
this branch. Details/receipts: [ROLLBACK_HOTPATH_2026-11-17.md](ROLLBACK_HOTPATH_2026-11-17.md).

### Claude validation of `codex/rollback-state-performance` (2026-11-17)

Merged into main with rollback kept as the default. Capability is 5 (Codex's checkpoint v2 and the per-room
input delay in `rbBoot` both change the protocol).

- **Found and fixed: replay slowdown.** The restore arena and blind reuse of pooled snapshot objects gave the live
  physics objects V8 slow layouts (keys deleted/re-added in another order). Replay-like step (load + 80 substeps +
  save): 12.5 ms vs 8.6 ms on main; six-driver replay p50 108-117 ms vs 89-96 ms. Restore now builds fresh objects
  and a pooled snapshot object is reused only with identical keys in order: p50 96-101 ms, final hash unchanged
  (`4998453f`). Net: no measured speedup from the arenas on this machine; parity with main.
- **Test fixture fixed:** `robotroom.test` modelled a profile revision as a runtime `cap` change with a stale
  `_base`. `_base` is the source of truth (`applyNet` derives the runtime cap from it), so a revision changes `_base`;
  added a check that the net's capacity increase keeps the network identity (Codex's intent).
- Mismatch debug copies are packed at capture time (states are recycled); host copies only with `window.__rbDebug`.
- **Passed on the merged build:** all unit tests (including Codex's exact collision hot-path test); `netrollbackroom`
  (loss/jitter, blackout + resume across epochs), `netroomstate`, `netroomsix` (217 rewinds, identical hash),
  `lockstep`, `determinism`, `netrollbackserver` (472 fuel, ghost host, forced desync repaired), `netwatch`,
  `onlineend`. Full suite started, stopped partway at the owner's request (deploy without it).
- **Not covered here:** Codex's targets 4 (imported 2910/1706/private drafts in rollback rooms), 6 (join/leave during
  preparation/replay), 8 (Firefox/Safari, real laptops). The CPU guard and checksum recovery still back them up.

### Multiplayer fuel-pile fix pass (2026-11-17; implementation only)

The owner sees moving-pile shimmer on the host too. `codex/multiplayer-fuel-piles`, based on Claude
main `4d4d7e5`, fixes pass membership for newly woken fuel, refreshes changed contact-grid cells,
and resolves closing pair velocity on later passes without repeated restitution. Snapshot fallback
pair corrections now grow continuously beyond their tolerances and use spatial neighbour queries.
Rollback drawing rebases small ground-fuel corrections with contact constraints; ordinary movement,
shots and ownership transitions keep the existing timeline. Capability is 6 because physical contact
outcomes change; default rollback and the CPU/snapshot fallback remain as Claude implemented them.

Build/generated-script syntax checks pass. **Gameplay, determinism and performance testing remain
assigned to Claude; no measured improvement or production readiness is claimed.** GitHub only;
do not merge main or deploy. Commit map, detailed changes, receipt and validation targets:
[fuel-pile handoff](CLAUDE_FUEL_PILES_HANDOFF_2026-11-17.md).

### Shared verification and cap7 follow-up

The owner subsequently split testing half to Codex and half to Claude. Claude's cap6 network checks
passed, but both agents reproduced the same 9995 intake-bounce blocker. `7ec6026` keeps captured fuel
on its actual guide after ball contacts, preventing a false mid-channel exit, and removes velocity
created by stack position repair. The direct two-robot bounce regression now passes with zero rising
air samples. Capability is 7; earlier cap6 results do not validate later physics automatically.
Latest combined-build outcomes and remaining limits: [Codex results](CODEX_TEST_RESULTS_2026-11-17.md),
[Claude results](CLAUDE_TEST_RESULTS_2026-11-17.md), [test allocation](GAMEPLAY_TEST_SPLIT_2026-11-17.md).
The branch remains GitHub-only; it has not been merged into main or deployed by Codex.

### Cap8: continuous storage handoff

The cap7 broad sweep finished 80/82. It exposed an imported 2910 handoff jump: `intakeStow`
selected a remote free slot (or moved a rejected ball to the mouth). Cap8 preserves local position
on success/failure, transfers only fuel already inside usable storage, and preserves own-hopper
collision on ordinary release. Tilted releases use the existing body transform. The focused CAD
case reduced the maximum step from 0.5320 m to 0.03970 m, within its unchanged 0.0424 m limit;
conservation and shooter clearance pass. Seven focused checks pass. Capability is now **8**.
Current checks pass: 26 numerical/CAD, 21 affected browser assertions and two deterministic integration cases;
one additional diagnostic trace completed without errors. The seeded feeder test still fails identically on
cap8 and old main (271/324 fired). Exact reproduction, historical rate outlier and limits are in Codex results.
Do not reinterpret earlier cap6/cap7 network passes as validating cap8. No deployment.

### Dense pile drive-through, November 18, 2026

The live Vercel source at `b73ece0` still let open-field fuel sink into a moving bumper. A 121-ball hosted
rollback fixture reproduced the penetration with on-time inputs. The floor step resolved bumper contact first,
then the ball-to-ball passes moved fuel back into the bumper. A pile in the open has no wall pin to limit this.

`fdde89c` rechecks nearby bumpers after each pair pass that actually moved fuel. It uses the floor grid,
checks bumper height and field clearance, and applies only the closing normal impulse on the recheck.
The first impact supplies friction and restitution. For wall-backed fuel, the existing foam clearance and
pin handling apply. This changes the authoritative simulation shared by rollback rooms and snapshot hosts.
Capability **9** keeps rollback rooms on compatible physics.

The same [dense-pile test](../tests/netdensefuel.mjs) failed on `b73ece0` and passed with the fix. In the open-field
portion, maximum simulated bumper penetration fell from 44.8 to 17.9 mm and maximum displayed penetration fell
from 44.8 to 18.8 mm. Maximum ball-to-ball overlap in that portion rose from 5.6 to 14.2 mm as balls could no longer
relieve some of the pressure by moving into the bumper. Both runs retained 121 fuel. The revised build produced
identical hashes for on-time and 60 ms late input after 12 rewinds. This fixture runs the production draw sampling
and physics on one machine. Live multi-device frame timing and visual quality remain open.

Verification on the revised source passed eight numerical checks and fourteen browser checks. The browser
coverage includes rolling and airborne fuel, bumpers, wall pins, two-robot intake pressure and release,
imported 2910 fuel continuity, snapshot fuel corrections, six-driver replay, loss and jitter, and recovery in a
local dedicated WebSocket room. The final build at `fdde89c` (`090fc2ebca68`) passed the dense-pile, imported 2910,
and dedicated host checks. The six-driver test replayed 1,041 frames over 217 rewinds and matched the on-time
state with 456 fuel. The dedicated host matched a recovered checkpoint with 472 fuel.

The dense-pile median simulation call was 3.2 ms on the baseline and 3.0–3.2 ms across the two revised runs
on this test machine. Larger six-driver replay batches still took longer than a frame in the fixture with its
CPU budget disabled. This records simulation timing only. The GitHub branch carries this fix for review.

Claude's newer build-version guard from `a0a250b` is included. On combined build `595a4085a32b` (`cb9b226`),
the dense-pile measurements and hash matched the fix above. Two-page replay with loss/jitter and local dedicated
server recovery both passed again. A direct check of the host version guard selected snapshots and notified both
drivers when one build differed. With matching builds it entered rollback setup.

### Intake contacts and fuel step cost, November 18, 2026

`4a94c98` addresses the reported full-throttle jitter with an extended intake. The field solver previously tested
with grid clearance and bumper give, then corrected to the raw distance. That repeated a roughly centimetre-sized
kick under steady throttle. Contact correction now uses the same clearance and deepest sample as detection and
puts the impulse at the centre of the contacting face. Raised hopper panels sample the height on the obstacle
side of the face so a panel cannot switch contact on and off when the grid cell includes empty space. Perimeter
planes also resolve a single contact per face. The intake and exposed sliding hopper yield to rigid robot parts.
The contact stops or displaces the chassis carrying the weak part, including in snapshot prediction. Capability
**10** guards the new collision physics.

[The wall and robot driving regression](../tests/intakecontact.mjs) holds full throttle against real alliance and
side walls, a slightly angled side wall, and a hub face. It then checks reverse release and drives each robot
against a parked robot. The old 5829 build drifted as much as 14.5 mm and rocked 2.66 degrees during the steady
sample. With the fix, each built-in robot stayed within 0.005 mm along the contact normal in this fixture and
moved the parked robot by zero. Ordinary rigid-to-rigid impulse and kinematic prediction tests pass too.

`1d23797` reduces repeated fuel work without changing the physics update schedule. Bumper radius and yaw terms
are reused during one floor substep. The second wall query runs only if the first query hit or the ball moved, and
post-pile wall pinning looks up the field only after finding a deep bumper overlap. All trial states match the
wall-fix build.

[The six-driver fuel benchmark](../tests/fuelstep-bench.mjs) alternates baseline and optimized functions in
one browser, with 456 fuel and identical late controls in each timed run. It keeps the wall/robot-contact fix in
both arms of the comparison. The initial paired run used 160 room frames, of which 521 additional frames were
replayed in 137 rewinds. Every trial ended at hash `42cd2c9c`. Median CPU time per simulated frame moved from
16.09 to 14.11 ms, about 12% lower. This measures simulation and checkpoint work in the harness with its replay
budget disabled. Real laptop frame rate and live multi-device performance still need measurement.

The combined source passed eight numerical checks and fourteen browser checks in the contact suite. Coverage
includes clipping and rigid bumper response, actuator sweeps, hub and trench clearance and shooting, intake
pressure, the dense-pile case, room state restore, six-driver replay, loss and blackout, and recovery over local
WebSocket. The final build `6ee1f97f453d` also passed snapshot fuel correction and the real 2910 CAD handoff.

The saved benchmark passed again against `6ee1f97f453d` after raising the harness's Git output buffer. Its
four trials ended at hash `e0d44968` with the same 137 rewinds and 521 replayed frames. Median frame CPU
was roughly flat on this run (15.48 to 15.58 ms). Across the two runs, median trial p95 replay-batch time
fell from 133.05 to 115.60 ms and from 130.55 to 123.85 ms. Timing varied between trials, so the first
run's 12% frame improvement is a measured result for that workload, not a general laptop speedup.

### 9995 feeder and field fuel reset (November 18, 2026)

The full-hopper seed `3954888869` reproduced the [earlier feeder failure](CODEX_TEST_RESULTS_2026-11-17.md#remaining-feeder-failure--reproducible-on-old-main-too)
on `7fff432`. One load fired 1 of 54 while the flywheel was ready. The modeled floor rollers kept pushing fuel rearward
until it reached a narrow strip and continued pressing it into the back wall as it approached the outlet. The roller drive
now blends toward the feed over one fuel radius at the rear guide and reduces the rearward component to zero at the wall.
Two other seeds still jammed with the wider guide alone, one standing still and one spinning. If feeding is ready after
0.45 s without firing, the rearward drive pauses for 0.18 s each 0.52 s while the side rollers continue moving fuel.
Fuel follows the existing rear opening and continues to collide with the diagonal plate.

Resetting REBUILT replaced the shared field fuel while leaving the intake queue from the old field alive. Rebuilding
from the game-pieces toggle also left the second robot's carried fuel in splitscreen. The shared reset now clears each
robot's hopper, intake and feeder queues and releases stale inlet backpressure. Rollback capability **11** covers both
simulation changes so older builds use the existing compatibility fallback.

The [intake regression](../tests/intakeflow.mjs) resets mid-capture through the normal reset handler and then verifies
that no old fuel remains in the queue. [The splitscreen check](../tests/split.mjs) toggles game pieces off with fuel in both
robots. The old build's reset left one or more queued balls on both 5829 and 9995. The fixed reset cleared the queues in
both modes.

Headless Chromium build `1a68817bca9a` passed the [stationary feeder](../tests/feed9995.mjs) and [moving feeder](../tests/jam9995.mjs)
checks with seeds `3954888869`, `3177509282`, and `741923`. Each stationary seed fired all 324 fuel, pooled rates were
12.11, 11.87, and 12.64 shots per second respectively, and plate overlap was at most 4 mm. All fuel fed from the rear
opening. All 30 stress trials fired each of their 54 loaded balls, and the longest firing gap with at least five carried
balls was 0.73 s. The motion test now verifies the identity of each loaded ball at launch because a moving robot can collect
more fuel after shooting its load. Complete intake and refill, trench shooting, splitscreen, match restart, feeder release
holds and exact two-page room state replay also passed. Live device and network measurements were outside this pass.

### Snapshot drawing of packed fuel (November 18, 2026)

The screenshot reported `JOINER`, 29 ms ping, and a 40 ms interpolation buffer in a dedicated server room. The room leader's
browser was drawing snapshots. On `bffbc38` the client repeatedly simulated up to 96 nearby balls and reconciled their positions
with the server. The positional separation pass then had to resolve a dense pile from different starting positions each frame.
The [121-ball regression](../tests/netsnapshotpile.mjs) reproduced the visible position jumps using a real host fuel trace and
the normal snapshot client tick. The robot follows the host's future pose in this fixture to isolate fuel drawing.

The client switches to the server's pile motion once there are 24 nearby floor-level balls and returns to sparse prediction
below 16. While crowded, it samples the shared snapshot timeline up to 18 ms closer to the present while retaining its jitter
allowance. The local bumper and wall constraints remain active and any small existing predicted offsets fade on handoff.
The server's physics, packet formats and update cadence are unchanged. Rollback and recorded replays retain their existing paths.

| 121-ball snapshot case | 99th-percentile change in frame displacement | Maximum displayed fuel overlap |
| --- | --- | --- |
| Steady delivery | 192.2 → 73.0 mm | 91.0 → 22.7 mm |
| Two delayed snapshots delivered in bursts | 184.2 → 112.3 mm | 128.5 → 22.7 mm |

The same runs reduced the 95th-percentile distance to the server's current position from 293 to 105 mm and from 351 to
139 mm. The bumper stayed solid in the open-field samples, captured snapshot checksums stayed identical, and sparse prediction
resumed. The final build `dceca8a4b037` also verified the transition into a pile. A 120 mm speculative offset fell back by
24 mm on the first frame. The dedicated WebSocket drive sync test passed at 130 ms round-trip delay, including a 350 ms
stall. Bumper projection, snapshot/replay fuel, and deterministic dense-pile rollback checks also passed. The visual motion
measurements use headless Chromium presentation coordinates. The live room's visual result remains unverified. Work is on
the GitHub fuel branch.

### Shared physics CPU work (November 18, 2026)

The new FRS archive identifies a simulation worker, tracks the cost and depth of replays, and adapts presentation work
to worker lag. The ZIP omits that worker's implementation and compiled physics. We applied the same emphasis on bounded
repeated work by profiling our own rollback frames and reusing geometry and scratch buffers in the shared solver.
The simulation still does the same number of substeps and contact passes in the same order.

- The floor fuel grid reuses its current indexing when the previous contact pass left positions untouched. That still
  refreshes the awake set every pass. Integration also reuses its terrain sample at the same XY position.
- Hopper pairs leave early when the horizontal distance already exceeds contact range. Net sampling skips raised balls
  beyond the range where they can affect the net or support fuel. The exact distance formula still runs within that range.
- Field checks avoid terrain grid reads above its highest cell and keep the same clearance and obstacle checks.
  Bumper and hopper wall loops use indexed access to the same ordered contact points.
- Bump support keeps the original ordered triangle weights in per-robot scratch outside the rollback state. The cache
  only allocates when that robot reaches a bump, at about 0.82 MiB for its 37-point hull. It survives restored checkpoints
  with the same local geometry and is rebuilt when that geometry changes.

The [alternating A/B benchmark](../tests/fuelstep-bench.mjs) installed the `f2b0014` versions of the changed functions in
the same headless Chromium build (`9baba33bec37`). The six drivers use mixed 5829 and 9995 robots with 456 fuel and 1–7
frames of delayed remote input. All runs completed 137 rewinds and 521 replayed frames, with no expired inputs and the
same final state checksum `57baa08f`. Timing excludes rendering and network transport. To reproduce, run
`node tests/fuelstep-bench.mjs dist f2b0014 shared` against a build that includes the change.

| Measurement | Baseline runs | Optimized runs | Change in mean |
| --- | --- | --- | --- |
| Simulation and replay time per physics frame | 16.10, 14.24 ms | 14.60, 12.72 ms | 10.0% lower |
| 95th-percentile batch of forward and replay frames | 123.8, 118.5 ms | 117.2, 114.3 ms | 4.5% lower |

The first A/B against `baf64fd` (build `10a9b5f30d19`) produced the same checksum and measured 11.8% less time per
simulated frame and 7.3% less at the 95th percentile. The main update between runs adds keyboard turn ramping.

The [numerical comparisons](../tests/collisionhotpath.test.mjs) matched the original output for 120,000 field samples,
160,000 bumper queries and 300 net/pile configurations. The sparse grid matched 60 reference scenes. Fuel energy,
hopper packing and gravity, and the swept intake motion tests passed. Chromium exercised bump crossing on both robots,
deployed intake contacts with walls and robots, full intake/shoot/refill/reset, and both snapshot and rollback dense
piles. The separate 250-frame six-driver regression matched its baseline checksum `39c57281` through 217 rewinds.
Both bump crossings and the six-driver regression passed again on `9baba33bec37`. The keyboard ramp and drivetrain
numerical checks also passed after the main update.

The tail measurements varied. Actual laptop FPS, real-room performance, and the effect on fallback frequency still
need a device run. The branch is for GitHub only. No deployment or service changes are part of this work.

### Field collision broadphase follow-up (November 18, 2026)

A new Chromium CPU profile on `ab08164` attributed 10.6% of sampled physics time to swept intake checks and 6.0%
to bumper outline queries. Both were still looking up detailed field distances for positions that had clear space.
The field loader now summarizes obstacle distance and bump height over 8×8-cell tiles. Each bound includes the
interpolation cells on its border. A clear region can skip those reads, while nearby, off-grid, or unclassified
regions still use the original interpolated contact test and its existing tolerances.

The intake solver can use a conservative box around the sampled geometry at each swept pose to discard field work
for an entirely clear pose. The solver retains the same sweep times, fuel checks and exact contact tests near other
robots. Bumper and hopper wall queries use the same tile bounds to avoid interpolation where the distance is safely
above their contact thresholds. Each summarized field layer takes about 22 KiB, shared by all users of that layer.

The [alternating benchmark](../tests/fuelstep-bench.mjs) compares the original `ab08164` collision functions with
the optimized functions in the same browser. Six mixed 5829/9995 robots run with 456 fuel and inputs arriving 1–7 frames late. Every run
finishes with checksum `57baa08f`, 137 rewinds, 521 replayed frames and zero expired inputs. To reproduce, run
`node tests/fuelstep-bench.mjs dist ab08164 shared` against the new build. The recorded duration excludes rendering
and transport. The benchmark allows an uncapped batch, while the live room still limits replay work per display frame.

| Measurement | `ab08164` runs | Optimized runs | Change in mean |
| --- | --- | --- | --- |
| Time per simulated frame | 14.34, 13.26 ms | 13.20, 12.27 ms | 7.7% lower |
| 95th-percentile replay batch | 117.6, 115.1 ms | 107.1, 98.9 ms | 11.5% lower |

These measurements are for simulator build `226644b4fbfa`. Two earlier runs measured 8.3% and 22.3% less time
per simulated frame. The highest baseline timing varied, so use the final comparison for the performance estimate.

Numerical checks covered 12,000 tiled clearance queries, including tile corners and a thin occupied cell.
Intake deployment stopped at a wall and at another robot, then resumed on clearing the obstruction. Bump crossing,
intake-to-wall and robot contacts, both dense-pile modes, and the fuel and hopper numerical checks passed. The long
six-driver regression used 217 rewinds and matched `39c57281` with and without delayed inputs. Real-room FPS and
fallback frequency still need device measurements. This change is on the GitHub fuel-pile branch only.

The branch incorporates main’s later changelog and first-pass verification from `cc2ca15`. The updated build
`1895cfc31709` also passed the intake obstacle and dense snapshot checks with the same simulator source.

### Loose fuel contact work (November 18, 2026)

Profiling `ee1bd9a` attributed 37.7% of sampled physics time to loose fuel. The floor and airborne solvers now share
each intake's yaw and bounding radius across contact checks in a substep. The floor pass visits only the mouths
eligible for pickup or pushback. The pair solver discards balls outside both the contact and stack wake radii before
reading height. A field-sized bitmask reuses the final fuel grid indexes to skip wall-pin checks in provably open
cells. Contact order and exact wall and obstacle checks still apply in every cell that can pin a robot.

The [alternating A/B](../tests/fuelstep-bench.mjs) against `ee1bd9a` in build `ca430f751651` took 14.49 → 12.53 ms
per simulated frame, 13.6% lower. The mean of the two 95th-percentile replay batches per variant took 116.25 → 100.0 ms,
14.0% lower. Each run had the same 456 fuel, six mixed robots, 137 rewinds, 521 replayed frames and checksum `57baa08f`.
Earlier comparisons varied with load. The timing includes simulation and replay and excludes rendering and transport.

Numerical comparisons covered 20,000 intake queries, 60 fuel grid scenes, the stack wake boundary and 10,000 points
on a synthetic field with a wall and obstacle. Chromium passed the 217-rewind full-room case (`39c57281`), both
dense-pile paths, moving bumpers, the intake/shoot/refill cycle and the corral. Live play remains unmeasured.

### Dedicated-room button response (November 18, 2026)

The joiner's local intake previously needed a full deploy or retract to learn its animation speed. Local shooter
actuators also followed the interpolation buffer used for remote robots and fuel. The snapshot client now draws its
own hood, turret and hopper position from the newest server snapshot. On intake or retract, it can preview the first
40 ms of movement from the selected robot's configured actuator rate and stops. Releasing 5829's intake button keeps
the deploy command latched, as on the host. An acknowledged motion that stalls eases back to the server pose. The
preview clears while disabled, brown, paused, or missing fresh snapshots.

The preview is applied only during local mesh animation. The client restores its buffered pose before physics and
contact prediction. The host still controls intake capture, actual launch, collision, score and timing. Other robots
and fuel keep their existing buffering. The input packet format and rollback simulation are unchanged.

The [dedicated-room test](../tests/netmechlead.mjs) measures the modeled intake and shooter mesh transforms. The
direct loopback baseline's first deploy appeared at 57 ms and first retract at 62 ms. The updated direct run showed
them at 6 and 14 ms. With `SIM_TEST_ONE_WAY_MS=21`, build `4af655d1f95c` used a dedicated WebSocket path with
42 ms of injected delay and measured 50.6 ms round trip. The five intake motions appeared 6–15 ms after recording
the local command. Their first server updates reached the page in 82–106 ms. The hood moved at 80 ms with the first
host update, 17 ms ahead of the buffered physics pose. The remote buffer stayed at 40 ms. Timings are from a
controlled Chromium room.

The numerical regression checks first-press preview, an acknowledged stall, disabled controls, the linear intake's
retract stop, and the render-only state restore. The 217-rewind full room, dense snapshot piles, and moving bumper
contacts under loss and jitter also passed. Work is on the GitHub fuel-pile branch only.

### Control send and receive timing (November 18, 2026)

Snapshot clients send the sampled command before local prediction. A stick leaving or returning to neutral can
send on that frame even when it has changed by less than `0.05`. Button transitions, numbered history, and the
timestamps used by drivetrain reconciliation retain their existing behavior. The host's additional jitter
allowance is capped at 8 ms for reliable ordered WebSockets. Unordered transports retain their 150 ms ceiling.
In a controlled clock-offset test, a packet that follows a 30 ms late arrival schedules 8 ms after receipt on
WebSocket and 30 ms after receipt on the unordered route.

Rollback clients can send a changed stamped input before resimulation and without waiting out the 18 ms repeat
interval. The host forwards a newly accepted change to other drivers immediately using its authoritative journal.
Ordinary retries, input frames, checkpoint recovery and neutral timeout rules remain in place. This reduces the
time spent waiting for transport and CPU work while retaining the room's configured 1–3 frame input delay.

The [dedicated-room test](../tests/netmechlead.mjs) compared branch build `ee1ca1850a5e` with `6fe018e`. With
21 ms of injected transit in each direction and an extra 55 ms every fifth outgoing message, the room produced
the following input-to-response times. Acknowledgment means the first server snapshot confirming that command.

| Response in the burst test | Previous build | Updated build |
| --- | ---: | ---: |
| Drive acknowledgment | 120 ms | 70 ms |
| Turn acknowledgment | 119 ms | 72 ms |
| Brake acknowledgment | 122 ms | 72 ms |
| First server drive motion received | 186 ms | 137 ms |
| First server turn motion received | 136 ms | 88 ms |
| Median first server intake motion, five presses/retracts | 149 ms | 99 ms |
| First visible hood motion from the server | 147 ms | 99 ms |

On the steady 49 ms round-trip case, the three acknowledgments were 72–73 ms before and 71–72 ms after. Both
conditions passed the intake and local shooter motion checks. Remote drawing stayed at a 40 ms buffer. Reproduce
the burst with `SIM_TEST_ONE_WAY_MS=21 SIM_TEST_INPUT_JITTER_MS=55 node tests/netmechlead.mjs dist`.

The numbered history, input pacing, room deadline, rollback scheduler, and local mechanism numerical tests passed.
Chromium passed dedicated rollback recovery, two-page rollback under loss and reordering, a missing-input driver
resuming after two match starts, and snapshot bumper/fuel contact under loss. The separate six-driver regression
produced the same checksum `39c57281` with and without 217 rewinds. Production play remains outside these checks.

### Keyboard, mouse and rollback input delivery (November 18, 2026)

In snapshot rooms, pressing or releasing a bound keyboard or mouse control for brake, intake, shoot, eject or retract
now sends the command from the browser event handler. The handler reads the same bindings as the regular input poll.
A zero-time sample preserves the current keyboard steering ramp, and the next frame's packet timestamp respects the
order of commands already sent. Gamepads continue to use browser polling. The server applies the commands on its
existing control and physics ticks.

The original change, since removed after the stalled-joiner regression below, let a rollback client at least three frames behind sample current controls before
replaying missed frames. The journal carried the previous controls through unsampled frames and stamped new input
against the bounded room clock. The room keeps its negotiated input delay.
For contiguous input histories, the sender now reads only the rows the recipient needs, up to 16 per packet.
Out-of-order rows still use sorted frame numbers until the gap closes.

The regression checks cover key and mouse press/release delivery, input timestamp ordering, heading resets during
catch-up and packet selection after reordering, trimming and checkpoint recovery. Before the packet-selection
optimization, Chromium also passed two-player loss and recovery, dedicated checkpoint recovery, and six-driver
determinism with 217 rewinds. The final packet-selection change has a numerical comparison against the original
algorithm. Claude owns performance and physical-controller measurements for this pass, based on main `107d8fd`.

### Terrain, steering and snapshot fuel (November 18, 2026)

The 100 Hz terrain solver uses the field height map's tile maxima to identify flat carpet under the entire robot.
The check includes the wheels, belly pan and bumper corners through any heading and a margin for translation.
While the robot stays inside that verified patch it can skip all 37 height samples. A bump in the search area,
an uncovered map edge or missing tile data sends the robot through the original support and tilt calculations.
Changing the support geometry or loading a different map invalidates the patch. Both singleplayer and multiplayer
use this path. Swerve requests now reuse module speed and angle storage and skip wheel kinematics for a zero command.

Snapshot clients discard fuel outside the local prediction area before querying field height. A contact-free pass
ends the search for that substep. When a ball hits another ball, the solver continues through its usual passes so
the impact can propagate along the pile. Fuel drawing computes its shared smoothing factor once per frame.

Build `9720343d356b` passed the singleplayer bump crossings for 5829 and 9995, the hub-wall approach from both
sides, and snapshot pile contact on steady and bursty delivery. In the 121-fuel drive-through, both the on-time run
and the run with 12 rewinds finished at checksum `fc8a92e1`. Against the previous implementation, 1,200 drive
commands and 100 fuel prediction scenes matched. The terrain test compared 95 poses against individual height
samples, including turns and replaced geometry. Live laptop FPS and room latency measurements belong to Claude.

### Stalled joiner input history (November 18, 2026)

A joiner now samples through its own simulated frame plus the room's negotiated delay. It still sends that input
before replay work. As the simulation advances, each forward frame can sample the next command. This removes the
wall-clock catch-up path that wrote the last held command into intervening frames. With delayed packets the host
can already be assigning neutral controls to those same frames. Claude's isolation runs are in the
[validation report](CLAUDE_TEST_RESULTS_2026-11-18.md).

The regression test holds the simulation at frame 0 with the room clock at frame 20 and a one-frame input delay.
The old client wrote frames 1 through 20. The corrected client sends the live controls and one-shot heading reset
for frame 1 and leaves frames 2 through 20 open. The prior target cap of 32 frames plus at most three frames of
delay was within the journal's 64-frame submission limit. The regression reproduced inside that limit.

Checkpoint recovery also restores the driver's previously sampled inputs that are still inside the accepted frame
window. The host's supplied rows take priority, including authoritative neutral commands. This matters when the host
takes a checkpoint while a command is still in transit. The joiner can now retransmit the exact same command for
that frame after loading the checkpoint. A correction outside the local history window requests another checkpoint.
The numerical recovery test checks both an in-flight shooting command and a host correction in the same checkpoint.

The 30-second two-browser scenario used Claude's 300–900 ms outgoing input delay and 800 ms incoming override
delay. Direct WebRTC setup did not complete in this workspace. For the match checks, the two browsers used the
simulator's WebSocket codec over loopback with the same robots, controls and assertions from
`tests/rbvariants.mjs`. One of three runs passed every assertion, with zero checksum mismatches, 22 joiner
checkpoint recoveries, and the one common retained frame identical. In the other two runs the host CPU guard
switched the room to snapshots before a final checksum comparison. Claude's original WebRTC run remains pending.
The dedicated-server regression also detected a deliberately corrupted world and restored it from the server checkpoint.

### Room clock, replays on screen and draw pacing (November 23, 2026)

The owner reported that online play and synchronization still felt shaky. `tests/rbsync.mjs` (new) measures it: a
local server room (ghost host, real WebSocket relay) with two joiners whose links get a one-way delay plus ordered
jitter. Both drivers change their controls every 0.25–0.9 s. Each joiner's drawing is compared with the room's final
confirmed history at the same moment. The delays and driving are seeded, so before and after runs see the same input.

What the November 22 build did:

- **Joiner clocks started 350–600 ms off the host's.** A joiner set its room clock once, at `rbGo`, from `ONL.rtt`.
  That was an average of 1 Hz ping answers that started at 120 ms and kept 70 % per answer. Just before `rbGo` both
  pages prepare the match (robot contexts, shot tables), so answers were read 1–2 s late: `ONL.rtt` was 860–2,000 ms
  at the start message. The joiner's clock ran ahead and the `hostFrame + rtt/40 + 2` clamp became its pacing. The
  simulation advanced in steps as host frame stamps arrived, and the picture stopped on 2 % (40 ms one way) to 6 %
  (80 ms) of frames.
- **Replays held the picture still, then jumped.** At 80 ms one way, controls between two joiners take 160–220 ms;
  the room's input delay covers 60 ms (3 frames, the cap). Almost every control change replays 5–8 frames. A replay
  that did not fit 8 ms was split over display frames with the picture held, then the other robot moved to its
  corrected position in one frame.

Changes:

- **Host clock estimate** (`src/net_clock.js`, `tests/netclock.test.mjs`): the host stamps `performance.now()` on
  every pong. The joiner keeps the newest 16 answers. The host-clock offset comes from the fastest round trip (NTP's
  method). The typical round trip is the median of the newest seven, leaving out answers slower than twice the
  fastest plus 50 ms (stalls). `ONL.rtt` is that median, so the ping shown in rooms and reported to the host for its
  input-delay choice no longer carries a stall for seconds. Joiners ping twice a second during rollback matches.
- **Room clock**: a joiner converts `rbGo.start` with that offset and keeps following the estimate for the whole
  match. It slews at 2 % of real time (10 % beyond 50 ms off), so a better estimate never jumps the clock.
- **Replays on screen** (`tests/netroomdraw.test.mjs`): a replay or recovery that moves a robot in the frames being
  drawn gives that robot a fading offset: the shown pose minus the corrected pose at the same moment. It fades with a
  0.12 s time constant (FRS's other-robot offset), and 30 ms for this page's robot and within 0.8 m of it, so contacts
  look right. Headings of any size ease (late turning controls revise them by over 90° at 200 ms); a move over 1 m (a
  recovery after a desync) is shown as it is. Presentation only: checkpoints and collisions use the simulated poses.
- **Replay budget**: a replay may use up to 24 ms of one display frame (it yielded at 8 ms). Splitting it only kept
  the same picture on screen for longer. Longer replays are still split.
- **Draw clock**: while the simulation is behind its schedule, the last third of a frame before the newest frame is
  approached gradually (50 ms time constant) instead of being run into. Afterwards the picture catches up at up to
  1.5× (was 1.3×). On schedule the pacing is unchanged. An offline model of display and replay timing compared this
  with a wall-clock target and stronger gains; it gave the fewest frozen frames without changing on-schedule pacing.
- **Stats panel**: Settings → Performance and network stats has a rollback line in online matches: input delay,
  replays per second, the share of other drivers' controls that arrived after their frame, and the room clock.

Results, same machine and seeded runs, 30 s each (`RB_REPORT=1 RB_ONE_WAY=… RB_JITTER=… RB_ONE_WAY_1=…
node tests/rbsync.mjs dist 30`), November 22 build → this build:

**40/40 ms, jitter 15** (P0 / P1)

| | November 22 build | This build |
| --- | ---: | ---: |
| Joiner clock vs host (ms) | -561 / -541 | -14 / -8 |
| Frozen frames (of ~1,950) | 56 / 53 | 13 / 16 |
| Other robot's p99 one-frame jump (cm) | 0.9 / 1.2 | 0.5 / 0.8 |
| Other robot's largest jump (cm) | 7.1 / 10.5 | 1.4 / 3.3 |
| Picture error vs final history, p95 (cm) | 0.1 / 0.3 | 0.5 / 0.7 |
| Drawn moment behind newest frame, p95 (frames) | 2.03 / 2.88 | 1.13 / 1.15 |
| Replays per second | 1.39 / 1.73 | 1.63 / 1.77 |
| Simulation time per display frame, p99 (ms) | 18.2 / 17.5 | 15.3 / 15 |

**80/80 ms, jitter 30** (P0 / P1)

| | November 22 build | This build |
| --- | ---: | ---: |
| Joiner clock vs host (ms) | -610 / -612 | -22 / -12 |
| Frozen frames (of ~1,950) | 108 / 139 | 19 / 25 |
| Other robot's p99 one-frame jump (cm) | 6 / 9 | 2.8 / 2.4 |
| Other robot's largest jump (cm) | 25.4 / 21.5 | 3.9 / 3.4 |
| Picture error vs final history, p95 (cm) | 5.6 / 8.3 | 8.3 / 7.4 |
| Drawn moment behind newest frame, p95 (frames) | 2.91 / 2.95 | 1.46 / 1.34 |
| Replays per second | 1.63 / 1.77 | 1.63 / 1.75 |
| Simulation time per display frame, p99 (ms) | 17.4 / 17.7 | 25.8 / 24.6 |

**20/70 ms, jitter 15** (P0 / P1)

| | November 22 build | This build |
| --- | ---: | ---: |
| Joiner clock vs host (ms) | -460 / -446 | -11 / -15 |
| Frozen frames (of ~1,950) | 61 / 56 | 12 / 12 |
| Other robot's p99 one-frame jump (cm) | 0.9 / 1.3 | 0.5 / 0.6 |
| Other robot's largest jump (cm) | 10.6 / 3.7 | 1.3 / 1.1 |
| Picture error vs final history, p95 (cm) | 0.1 / 0.4 | 0.7 / 0.8 |
| Drawn moment behind newest frame, p95 (frames) | 2.03 / 2.03 | 1.06 / 1.09 |
| Replays per second | 1.6 / 1.71 | 1.63 / 1.76 |
| Simulation time per display frame, p99 (ms) | 16.4 / 15.2 | 14.2 / 14 |

The picture error against the final history rose by a few millimetres to 3 cm (p95): the fading offset deliberately
shows a corrected robot where it was for about a tenth of a second. Replays per second did not change; they come from
the 60 ms input delay, not the clock. Simulation time per display frame (p99) fell at 40 ms and with uneven links. At
80 ms it rose from 17 to 25 ms, because a replay now finishes in one frame (up to 24 ms) instead of holding the picture
for several.

**Open (resolved in the next section): rare checksum mismatch with uneven links.** With one joiner at 20 ms and one at 70 ms, 3 of 10 runs of this
build had one checksum mismatch, repaired by the existing checkpoint recovery. The November 22 build had 0 of 10;
with a 150 ms joiner, both builds had 0 of 3. Each time, both joiners agreed with each other. The host differed only
in `_cax`/`_cay` (the smoothed contact acceleration in `physBot`) of one robot, by about 1e-14 or less: player 2 at
frame 250 in one run, player 1 at frame 99 in another. No other field differed. With aligned clocks the host now
replays one frame for most of the 70 ms joiner's control changes. Earlier, joiners ran ahead and the host almost never
replayed. A one-page reproduction did not show it: one- and two-frame replays of a 5829/9995 room with stops, and a
start from a packed checkpoint, gave bit-identical results over 3×1,500 frames each. Ruled out by reading: the
terrain shortcut, `simLoad` field handling, the steering history, `tick`, host-only code, the shared fuel grid and
key-order loops. Three mismatches within 15 s move a room to snapshots; one per 30 s run did not.

Follow-up the same day: one more mismatch was in held fuel instead (`balls.472.hvx/hvy` and its owner's `hb` entries,
last digits). The cause is not specific to `_cax`. A per-substep trace of `physBot` on the host and both joiners
recorded positions, velocities, `_pvx`, `_fx`, `_cax`, `alx`, wheel loads, modules, battery and enabled flags. With it
running, about 670 s of play had no mismatch, against roughly one per 100 s without it, so the trigger depends on
timing. More one-page checks were also bit-identical over 2×1,500 frames each: replays split after every frame (load
present, reload the replay), and drawing the room after every frame as joiners do, including robot models a server
host never positions or animates, with intake and shooting so CAD contact poses were recomputed. Also ruled out:
deferred rollback effects (presentation only), the background shot-table warmer (tables are built on demand
identically) and the checksum (exact number bits, −0 distinguished). The only timing-dependent inputs left are the
network messages themselves; a lighter trace (input rows as applied, per frame) on the host and joiners is the next
step. (Resolved in the next section: not timing but Chrome versions. The server room ran Chrome 153 and the joiners
Chrome 157, which round some `Math.cos` results differently. Held fuel goes through the same robot-heading sines and
cosines, and most one-ulp differences fade before the once-a-second checksum, so 670 s without a mismatch was chance.)

Not changed: physics, the input-delay rule (1–3 frames), prediction (repeat the last known controls), checkpoints
and the host's deadlines. While another driver's controls are in flight, their robot is still a prediction. At 80 ms
one way it can be about 30 cm off for a moment after a sharp change; it now eases back instead of jumping. All
numbers come from one 4-core VM running the host and both joiners. Real networks and real players' computers were not
measured.

### Different Chrome versions: the page's own sine and cosine (November 23, 2026)

The rare checksum mismatch above did not come from the host's replays. `tests/rbtrace.mjs` (new) runs `rbsync.mjs`'s room,
records every robot's state at every 0.25 ms substep on the host and both joiners (the host page is read through a test
hook in `server/dedicated.mjs`, only with `TEST_VENDOR` and `TUNNEL=0`) and compares the substeps that are final on all
three pages. In this cloud environment the server room runs on Chrome for Testing 153 (`CHROME_PATH=/usr/bin/google-chrome`)
and the joiners on Playwright's headless shell 157. At 20/70 ms the host twice differed from both joiners while the
joiners agreed: once in a 120 s run (frame 3453; its trace in `_cax` was still there at frame 3470) and once in a 30 s run
(frame 1284). At frame 3453, substep 8, robot 1's swerve module 1 had the same `th + az` on every page, but
`ux = Math.cos(th + az)` was 0.9998609980975532 on the host and 0.9998609980975531 on the joiners; at frame 1284 one
module's tire forces differed with every recorded input the same. The host had run both frames forward, not replayed them.

- Chrome 153 and 157 return different `Math.cos` for about 1 input in 17 million (3 of 50 million random angles, all with
  |x| < 0.05). For cos(-0.04804411204531789) Chrome 157 is 0.4996 units in the last place (ulp) from the exact value and
  Chrome 153 0.5004: the newer V8 rounds these hard cases correctly. sin, tan, atan2, exp, tanh and hypot matched on
  50 million inputs; atan, log, pow, sqrt, acos, asin, cbrt, sinh, cosh, expm1 and log1p on 3 million.
- With the server room on the joiners' browser (`RB_SAME_BROWSER=1`), 150 s gave no real difference (610,960 substeps;
  the one flag was the bit pattern of an unset field's NaN, which the trace now stores as one pattern).
- Most of these differences never reach a checksum. The check runs once a second, and `_cax`/`_cay` (an acceleration
  smoothed over 20 ms) forget a one-ulp difference within a few frames: the 120 s run above had no mismatch. The
  November 22 build calls the same `Math.cos`, so its 0 of 10 was most likely chance.
- Real rooms meet this all the time: a server room runs its own Chromium, and players run whatever Chrome, Edge or Opera
  version they have. `SIMCODE` makes every page run the same simulation code, but nothing made the browser's math the same.

Fix: `src/sim_math.js` is musl's `sin` and `cos` (fdlibm with the FreeBSD/musl kernels and musl's three-round pi/2
reduction) written in plain double arithmetic. Every JavaScript engine evaluates + - * / identically (IEEE 754, round to
nearest, no fused multiply-add), so the results are the same bits in every browser and version. `build.py` loads it before
every other module and it replaces `Math.sin` and `Math.cos` in the page, so the robot physics, the contact code, the field
geometry built at load and three.js matrices all use it. Arguments beyond 2^20·π/2 (1.6 million radians), NaN and
infinities fall back to the browser. Accuracy: at most 1 ulp from the browser's own; against glibc's correctly rounded
results, both V8's fdlibm and this port are off by one ulp for 1–5 % of inputs, depending on the range.

Tests:

- `tests/simmath.test.mjs`: fixed bits for the inputs where Chrome 153 and 157 disagree, special values, within 1 ulp of
  Node on a million angles, and a fingerprint (`cdd0bbec`) that Chrome 153, Chrome 157 and Node all produce.
- `tests/netmathdeterminism.mjs`: two pages run 200 frames of two-robot room physics (turns, stops, 540 robot-to-robot
  pushes, floor fuel). On the second page the browser's `sin`/`cos` are changed before load so that half of their results
  are one ulp nearer zero. Every frame's checksum must match. The previous build differed from frame 0.

Results (same VM, seeded runs):

- `rbtrace.mjs`, server room on Chrome 153, joiners on Chrome 157, 20/70 ms: before, the host drifted from both joiners
  twice in 270 s of traced driving (runs of 30, 120 and 120 s; the last had none); after, 972,560 substeps (240 s, runs of
  180 and 60 s) identical on all three pages, with no mismatch or recovery.
- `RB_REPORT=1 RB_ONE_WAY=20 RB_JITTER=15 RB_ONE_WAY_1=70 node tests/rbsync.mjs dist 30`, 10 runs: no checksum mismatch
  and no recovery on either joiner (before: 3 of 10 runs had one). Medians P0 / P1: clock 7 / 14 ms off the host's, 21 /
  22 frozen frames of about 1,920, other robot's largest jump 4.6 / 2.8 cm, 1.63 / 1.76 replays a second. One pre-fix run on
  the same VM: 23 / 26 frozen frames, 4.9 / 3.0 cm.
- Physics cost (`tests/simmath-bench.mjs`: six drivers, 456 fuel, about 14,600 sin/cos calls per 20 ms frame, alternating
  rounds in one page): median 6.34 / 6.30 / 5.77 ms per frame with the page's sin/cos against 6.29 / 6.08 / 6.21 ms with the
  browser's (+0.9 %, +3.7 %, −7.1 %): no difference beyond the noise. In a loop shaped like `physBot` a call costs about
  16 ns, the browser's about 24 ns (medians of five rounds). Speed was measured in SwiftShader pages on this VM, not on players' computers.

Full suite (`tests/run_all.sh`, this VM): 220 of 224 checks passed, all networking tests among them. The four failures
behaved the same on the previous build: `roomrules.mjs`, `online.mjs` and `robotedit.mjs` passed on a rerun on both builds
(timing), and `trenchjam9128.mjs` failed on both (its pile measurements vary from run to run on the same build: once the
median peak deceleration, once the slightly-full pile's height, each just past its limit).

Not changed then: rollback still needs every driver on a Blink browser (Firefox and Safari have their own math functions;
changed November 24, see [every browser engine in rollback](#every-browser-engine-in-rollback-november-24-2026)). The
imported-shooter calibration worker uses the browser's functions; a difference there would change the robot's asset
fingerprint, which keeps a room out of rollback instead of letting it drift.

#### The other math functions (follow-up the same day)

Which browser functions does the room physics still read? One page at a time had one of them changed before load (half of
its results one ulp nearer zero) and ran 200 frames of two-robot play on the full field with intakes and shooting against
an unchanged page. With only sin and cos the page's own, `atan2` and `hypot` changed the physics from frame 0, `exp` and
`tanh` from frame 1, and `atan` from frame 140 (terrain tilt). `log` feeds the human player's throw spread. `acos`, `asin`,
`tan` and `cbrt` had no effect. `pow` is not on a per-frame physics path: stick shaping runs on the driver's own page before
the control is rounded and sent, one use shapes the drawn net, and the `**` uses are squares (exactly `x*x` in fdlibm) or
constants.

These functions had also changed between V8 versions. V8 12.4 (Node 22; Chrome 124, April 2024) computes `exp`, `log`,
`atan`, `atan2` and `tanh` with fdlibm: a JavaScript port of fdlibm matched it bit for bit on 3 million inputs each. Chrome 153
and 157 return other last digits for 1–15 % of inputs; for `exp`, `log`, `atan` and `atan2` that was the correctly rounded value
in every case checked against 60-digit references, while their `tanh` is correctly rounded about 75 % of the time. A room
with an older and a newer Chromium therefore disagreed on a large share of these results, not one in 17 million.

`src/sim_math.js` now has all of them: `exp`, `log`, `atan`, `atan2` and `tanh` as fdlibm (bit for bit V8 12.4's, including
V8's `exp(1) === Math.E`), `hypot` as V8's own builtin algorithm (bit for bit Chrome 153's and 157's: each value divided by
the largest, a Kahan-compensated sum of squares, square root times the largest). The hot ones test |x| against doubles
equal to fdlibm's word thresholds and scale by exact powers of two instead of reading and writing double bits; the results
were checked unchanged on every threshold ±64 ulps (5,598 inputs). Fingerprints over a million inputs per function are
identical in Node, Chrome 153 and Chrome 157. Largest distance from Chrome 157's own results: 1 ulp (`tanh`: 3).

- Physics cost (`simmath-bench.mjs`, six drivers, 456 fuel, intakes running; about 12,000 `hypot`, 14,600 sin/cos and 3,900
  `tanh` calls per frame): 7.80 / 7.56 / 7.35 ms per frame with the page's functions against 8.35 / 7.81 / 7.65 ms with the
  browser's (−6.6 %, −3.3 %, −3.9 %). The two-argument `hypot` is quicker than the builtin (about 19 against 22 ns a call);
  `tanh` is about 11 ns slower, which this many calls do not show.
- `netmathdeterminism.mjs` now changes all eight functions on its second page: identical over 200 frames; the build with only
  sin and cos differed from frame 0. The per-function check above shows no effect for any of them.
- `tests/netcrossversion.mjs` (new, in `run_all.sh`): the same 15 s six-driver room with intakes and shooting in the
  `CHROME_PATH` browser and in Playwright's, every frame's checksum compared: identical in Chrome 153 and 157. It is a broad
  check: the build before the sine and cosine fix also passed 2,000 frames of it, because a one-in-17-million rounding
  case need not occur in a short scripted match. The perturbation test above is the one that fails on that build.

- `rbsync.mjs` at 20/70 ms, alternating with the build that had only sin and cos, four runs each: no mismatch and no
  recovery on either. Medians P0 / P1, this build against that one: 3.58 / 3.55 against 3.68 / 3.63 ms of simulation per
  frame, 18 / 13 against 19.5 / 16.5 frozen frames of about 1,930, other robot's largest jump 1.9 / 2.8 against 2.4 / 3.6 cm.
- Full suite on this build: 223 of 225 checks passed. `hood.mjs` started before the trench bar's height map had loaded (it
  now waits for it; see below). `rbsync.mjs`'s default run failed its 8 cm jump limit with 10.7 cm, after one checkpoint
  recovery during a 118 ms stall; rerun twice on this build and twice on the previous one, it passed every time with no
  recovery (largest jumps 1.3–3.7 cm).

Tests made reliable at the same time: `hood.mjs` waited only for `FMAP.ready`, but the trench bar's height map (`FMAP.top`,
its own image decode) and the hood's trench collider come later; it waits for both now. `roomrules.mjs` read Alice's roster as soon as Bob's page saw its link close, before
the host's roster message arrived; it now waits for the roster. `online.mjs` required exactly the 8 preloaded fuel on the
host's robot; one run drew 9 on the joiner without recording what the host held, so it now requires the joiner's count to
equal the host's (and at least 8). `trenchjam9128.mjs` seeded `Math.random` but not the simulation's own generator
(`simSeed`, which the hopper fill draws from), so the same build gave different piles from run to run; it seeds both now
and gives the same numbers every run (median peak deceleration 28.6 m/s², within its unchanged limits). `robotedit.mjs`
once listed no drafts after its reload and passed four reruns; it now records the drafts in storage at the reload.

### Every browser engine in rollback (November 24, 2026)

Rollback rooms only ran when every driver had the host's browser engine, because Firefox and Safari have their own math
functions. With `src/sim_math.js` the physics no longer calls them, so this was measured again with Playwright's Firefox
155 and WebKit 26.6 (Safari's engine), installed next to Chromium (both draw through Mesa on Xvfb here).

- The browsers' own functions still differ: on 300 fixed inputs Firefox 155 and Chrome 157 disagree in sin, cos, tan, atan,
  atan2, exp, log and hypot (tanh and pow agree). Firefox's tan, atan, atan2, exp and log match V8 12.4 (both fdlibm).
- With the page's own functions they simulate the same room: `tests/netxengine.mjs` (new) runs
  `netmathdeterminism.mjs`'s two-robot room (turns, stops, 540 robot-to-robot pushes, floor fuel) in Chromium 157, Firefox
  155 and WebKit 26.6, and all 200 frames' checksums are identical.
- The one browser-dependent call left in the simulation path was `Math.pow(v, 3)` in `teleopShape` (the cubic stick
  curve; powers 1 and 2 were already exact). It is a product now. `Math.tan` is only used by the robot preview camera.

Change: the room compares what the pages compute instead of the browser's name.

- `window.SIM_MATH` hashes the page's sin, cos, exp, log, atan, atan2, tanh, hypot and sqrt on 64 fixed inputs each, over
  the ranges the physics uses. It takes about 0.35 ms, once, at load. Chromium 157, Firefox 155 and WebKit 26.6 all give
  `21b01169`; Node's own Math (V8 12.4) gives `b462ec76`.
- `hello` carries it as `mth`. `netRoomStart` checks the game version first ("refresh the page"), then the hash. A driver
  with another hash puts the room on host snapshots from the start with "…'s browser computes the physics math
  differently". When the server room's page is the one that differs from every driver, the message says "This server's
  browser computes…". `SIM_ENGINE` stays in `hello` for diagnostics only.

Server room matches (`tests/rbsync.mjs`, new options `RB_ENGINES` and `RB_SHOOT`): host page on Chrome 153 (`CHROME_PATH`),
20 / 70 ms one-way, 15 ms jitter, 60 s, driving with the intake on every third move and shooting on every fourth. One run each.

| Joiners (P0 / P1) | Score | Checksum mismatches | Recoveries | Clock vs host | Frozen frames | Other robot's largest jump | Physics per frame |
|---|---|---|---|---|---|---|---|
| Chromium 157 / Chromium 157 | 24–16 | 0 / 0 | 0 / 0 | −19.5 / −18.5 ms | 32 / 33 of ~3,700 | 5.6 / 5.0 cm | 3.99 / 3.80 ms |
| Firefox 155 / WebKit 26.6 | 18–13 | 0 / 0 | 0 / 0 | −9.4 / −5.6 ms | 48 / 38 of ~3,660 | 7.0 / 8.9 cm | 4.48 / 4.14 ms |

An earlier 30 s run at 40 / 40 ms without shooting also had no mismatch. Its WebKit joiner had one recovery, a repair of
late or out-of-order input rows (checksums agreed). The Firefox and WebKit pages are somewhat less smooth here; they also
draw through software GL on a virtual display, so that difference is not a measure of real browsers.

Tests: `rbmixed.mjs` now requires rollback for a joiner that reports Safari's user agent (the same math), and `rbmath.mjs`
(new) requires host snapshots from the start, and the message, for a joiner whose hash differs. `simmathfp.test.mjs` (new)
pins the hash. `netxengine.mjs` and `rbengines.mjs` (new, a server-room match with a Firefox and a WebKit joiner) are skipped
where Playwright's Firefox and WebKit are not installed (`tests/support/other-engines.mjs` starts Xvfb when needed).

Not verified here: real Safari on macOS and iOS, and Firefox on Windows or macOS (only Playwright's Linux builds were run).
The page's own functions use only exact IEEE arithmetic, so the operating system's math library no longer matters to the
physics; the hash and the checksums check the rest. Also not measured: iPhone and iPad speed in rollback (the 3 s slow-page
guard still moves such a room to snapshots). The imported-shooter calibration worker still uses the browser's functions;
a difference there changes the robot's asset hash, which keeps a room out of rollback. (Fixed the same day: the worker now uses the page's
functions; see "Fuel play traced, browser calls counted, the calibration worker" below.)

### Test links that reordered messages, the match start and long input backlogs (November 24, 2026)

**The test links reordered messages.** `tests/rbsync.mjs`, `tests/rbtrace.mjs` and `tests/netmechlead.mjs` delayed each
WebSocket message with its own `setTimeout`, intending first-in-first-out. Node computes a timer's expiry from a "now" that
is cached once per event-loop turn (up to about 1 ms stale). So of two messages arriving in one turn, the later one, due a
little later but with a shorter delay left, could fire first. With jittered delays this happened often: logged on the
joiners, host corrections (`rbOverride`) arrived as 6, 8, 7 and as 4, 7, 8, 9, 10, 5, 6. Each one that came early made the
joiner request a full checkpoint recovery. Every "recovery without a mismatch" in these rbsync runs came from this,
including the 10.7 cm jump on November 23 and the WebKit joiner's recovery above. Real WebSockets and the reliable WebRTC
channel that carries corrections keep order, so the game itself was not affected.
`tests/support/ordered-delay.mjs` queues each direction and keeps order. `tests/ordereddelay.test.mjs` checks it (1,000
messages in order; one timer per message reordered 17 of the same bursts). With it, 10 runs had no recovery.

**Joiners started every match slowly.** Logged per room frame (`RB_HOSTDIAG=1`), the first simulated frames on a joiner cost
10–65 ms, against about 4 ms once compiled. Pages fell behind the room clock and waited on each other, and the host replaced
a late page's controls with neutral (its deadline is 300 ms), often 16 or more frames in the first second: exactly when
drivers push the stick. Now every page runs a warm-up (`netRoomWarmup`) before it says it is ready; the host runs its own
after sending the boot state.

- It runs the room's step, the history copy and the checksum on the page's own boot state, with scripted driving, intake
  and shooting.
- It works in chunks of up to 12 frames, each starting from a saved state and putting that exact state back before
  yielding, as a replay does. Effects go to the room's per-frame effect list, which is cleared. Nothing is sent, shown or
  played.
- It stops when the cost per frame stops falling (at least 30 frames), at 60 frames or after 1.5 s. A page that has warmed
  up before runs 8 frames.
- On this VM it took 0.5–0.9 s, added to "Preparing rollback physics…". The host and the joiners warmed up different numbers
  of frames, and their checksums still always matched.

**Long input backlogs.** A packet carried at most the 8 oldest unacknowledged frames and the 8 newest. The frames in between
waited for acknowledgements, which move 8 frames per round trip; at a 150 ms round trip that is no faster than the 50 frames a
second being produced. The 70 ms joiner had more than 16 unacknowledged frames on 7–13 % of its sends. Now such a packet also
carries 8 frames from between, in turn (at most 24 rows; the receiving side accepts 24). Every frame then goes out within
⌈between / 8⌉ packets (`netroomdeadline.test.mjs` checks this).

Before / after, alternating 20 s matches (20 / 70 ms, 15 ms jitter, driving and shooting, the order-keeping test links):

| | Neutral frames in the first 3 s | Neutral frames in the match | Frozen frames (both joiners) | Recoveries |
|---|---|---|---|---|
| Before (5 runs) | 100, 5, 82, 114, 26 (total 327) | total 440 | 654 | 0 |
| Warm-up and backlog rows (5 runs) | 56, 34, 0, 0, 22 (total 112) | total 175 | 563 | 0 |

(Built after this comparison: the warm-up also exercises the history copy and the checksum. One run: 15 in the first 3 s.)

Still open: neutral fills at the start come down by about two thirds, not to zero. Even warmed up, a joiner fell behind in the
first two seconds while both drivers started moving: each late control from the other driver rewinds and replays several
frames, and here three browsers share four CPU cores. A next step would be for the host to wait longer, up to the history
window, for a driver whose packets are still arriving, keeping the 300 ms deadline for a tab that has gone silent. That
changes the deadline rules (`netroomdeadline.test.mjs`) and is not done. (Done later that day, with a bounded wait
instead: "Drivers still sending packets…" below.)

#### Fuel play traced, browser calls counted, the calibration worker (November 24, 2026)

- Fuel play under rollback across versions: `RB_FUEL=1 RB_ONE_WAY=20 RB_JITTER=5 node tests/rbtrace.mjs dist 150` (server
  room on Chrome 153, joiners on Chrome 157, both drivers running their intakes and shooting): 601,280 substeps identical
  on all three pages, 74 shots, 27–26, no checksum mismatch. One joiner made one checkpoint recovery at frame 55, during
  the start; the comparison continued after it. The earlier attempt at 20/70 ms overloaded this 4-core VM (recoveries,
  the trace ring wrapped) and compared only 10,240 substeps.
- What else the room's frames read from the browser: one page played a whole six-driver match as a room session (auto,
  delay, teleop with its hub shifts, the end; 123 shots, human-player points and fouls), counting every Math function
  that is neither exact nor the page's own, `Date.now`, `new Date` and `crypto.getRandomValues` while `NETROOM.inStep`:
  none was called. `performance.now` was, 14,124 times, only by the collision click's sound throttle (`playClack`), which
  decides whether a click is queued and changes no saved state. `tests/netcrossversion.mjs` now makes the same count in
  both of its runs and fails on any such call; a copy of the build with one `Math.acosh` added to `hit()` failed it
  (257,333 calls).
- The imported-shooter calibration worker (`shotCalibration`, the open point at the end of the section on browser engines
  above) ran `shotTable`, `solveShot` and `calibrateImportedShooter` with the worker's own Math, the browser's, while the
  page has used its own since November 23. Every page in a room calibrates each imported shooter itself
  (`netRoomPrepare`), and the resulting `hoodMin`, `hoodMax` and `lift` are part of the room's robot fingerprint: a page
  whose worker decided a case differently would have turned rollback off for the room ("Robot collision assets or physical
  configuration differ (… shot)"). The results are whole degrees and lift steps, so only a case decided within an ulp
  could differ; none was seen, but with Firefox and Safari in rollback rooms the browsers' functions differ far more often
  than between Chrome versions. The worker now installs the page's functions: `src/sim_math.js` exposes its own source
  (`SimMath.source`), and the worker's code starts with `(${SimMath.source})(self,true)`. Apart from them a calibration
  uses only `sqrt`, `floor`, `round`, `abs`, `min` and `max`, which are exact.
  - `tests/simmath.test.mjs`: the source installs the functions in a context without a document, with the same bits.
  - `tests/netmathdeterminism.mjs`: a probe worker built from the calibration worker's own code must report the page's
    functions as its `Math.*`, and its calibration must equal the page's own `calibrateImportedShooter`. The build
    before failed it (`own: false`); this one passes (probe shooter: hood 10–32.8°, lift 0.7).
  - Time: about 150 ms a calibration either way. In Chrome 157, four calibrations took 604 / 598 / 603 ms with the page's
    functions against 569 / 557 / 599 ms with the browser's (medians of 10, 30 and 20 alternating rounds); in the last run
    a control that wraps the browser's own functions took 565 ms, so the spread is this VM's noise (Chrome 153: 570
    against 558 ms). A calibration is 2.9 million `sqrt` and 1.7 million `floor` calls; it calls the page's functions about
    9,000 times. `importinterior.mjs`: calibration 89 ms in the background, largest timer gap 23 ms (limit 150).
- Only Chromium builds were run for these checks: Playwright's Firefox and WebKit are not installed in this session's
  environment, so the worker has not been run in them (the functions it now uses are the ones `netxengine.mjs` checked).
- Full suite on this change before it was merged with the day's `main` (the engine and warm-up work above): 225 of 225
  checks passed. On the merged build, the checks this touches and the other session's new ones: `simmath`, `simmathfp`
  (hash `21b01169`, unchanged), `shotcalibration`, `ordereddelay`, `netroomdeadline`, `netmathdeterminism`,
  `netcrossversion` (no browser calls in the merged physics either), `rbmath`, `rbmixed`, `rbversion`, `importinterior`,
  `netroomsix`, `netstable`, `serverroom`, `rbroom`, `rbsync` and `netmechlead` passed; `netxengine` and `rbengines`
  skipped themselves (no Firefox or WebKit here).
- Full suite on the merged `main` as deployed (`9225413`, build `fc5311f47a50`): 227 of 230 passed, `netxengine` and
  `rbengines` skipped themselves, and `stressroom` failed once. That check was sensitive to this machine's load, not
  to a code fault: it passed in nine of ten reruns. Fixed in the test the same day: the host's stalled frames, and the
  joiner frames that show them with no newer snapshot to move toward, are left out of the comparison; checked with
  injected host stalls and joiner faults, then ten plain runs (HANDOFF, open item 5).

### Watchers outside the rollback room; late joiners watch until the match ends (November 24, 2026)

A watcher's seat is a hidden robot off the field that only receives host snapshots. It was still in the rollback room's
layout (`simLayout`), state roots (`simRoots`), roof flags, asset references (`simConfigureReferences`), boot roster and
step order. So every watcher who joined during a rollback match changed the room's signature: the host rewound the live
state to the last confirmed frame (`netRoomBeforeRosterChange`) and restarted the room for everyone. A driver joining
mid-match did the same, and appeared on the field at once.

- `simCtxs()` (every context but watchers; `c.watch` exists only on the host) now feeds all of those. A watcher's seat skips
  the rewind (`netAddCtx(info, id, watch)`). Joiners never had watcher contexts once the boot roster leaves them out, so the
  host and joiners still agree on the layout, the state and the asset hash.
- A driver who joins during a match gets such a seat (`late`). They are promoted when the match ends or the next one starts.
- A finished match ends by itself: the host calls `netEndMatch` `NET_ROOM_BACK_MS` (10 s) after `match.over`, which
  promotes waiting drivers and sends the room back to the room screen.

`tests/netlatejoin.mjs` covers this. A host and a joiner play a rollback match, shortened in the room's boot state (teleop, 24 s
left), which every page loads. A latecomer joins mid-match. The test checks:

- the latecomer watches from snapshots;
- the room keeps its epoch, the other driver sees no new robot, and no mismatch occurs;
- the results count down and the match ends 10.0 s after it was over, with everyone back in the room;
- the latecomer keeps its id, gets a station, and drives in the next rollback match.

### Drivers still sending packets, cheaper fuel re-runs, a clearer mismatch report (November 24, 2026)

**The host's deadline for a driver who is still sending.** `netRoomDeadlines` now treats a driver heard from in the last
200 ms (`NET_ROOM_ALIVE_MS`) as behind, not gone. Every host connection type goes through `netHostData`, which sets
`conn._heard`. Such a driver's missing controls wait `clamp(2 × grace, 600, 1500)` ms before neutral, where
`grace = clamp(2 × ping + 100, 300, 1000)` ms is the old deadline. A silent driver (a frozen or closed tab) keeps `grace`.
In both cases the expiry suspends the driver until a resume point, as before.

Two versions were tried first and dropped:
- Wait until a frame is about to leave the 32-frame history (the plan in the note above). The host's own session stops
  12 frames past its last confirmed frame (`predict 12`), so it never got there, and the wait had no limit: one slow but
  connected computer could hold the room until `netRoomSlow` (3 s) sent it to host snapshots. Its unit test had used a
  31-frame prediction window. The test now uses the room's real window:
  - 400 ms late and still sending: not filled;
  - the late controls are then used;
  - at 600 ms: filled and suspended;
  - silent: filled after 300 ms.
- Fill at the longer limit without suspending. A driver who stays late would get one frame filled per tick (each its own
  correction message), and the room would alternate between running and waiting.

Measured with `rbsync.mjs`: 6 alternating 20 s matches per build against `main` `a6efabf`; one-way 20 and 70 ms with 15 ms
jitter; driving and shooting.

| | `a6efabf` | this change |
|---|---|---|
| neutral frames filled, per match | 35, 0, 0, 0, 0, 10 (45 in all) | 0, 0, 0, 24, 0, 0 (24) |
| frozen frames per page, mean | 43.4 | 38.8 |
| mismatches, recoveries | 0, 0 | 0, 0 |

Fills come in rare bursts, so 6 runs show a trend, not a rate. An earlier comparison (4 runs each, with the unbounded
version) had 72 against 0.

**Fuel at rest: the same physics with less work in every re-run.**
- A coarse map of the floor in 0.5 m cells (`fuelNearMap`, built once per full fuel step) marks every cell that touches a
  robot's wake square. A sleeping ball in an unmarked cell skips the per-robot distance test. The marked cells cover every
  wake circle, so the result is the same.
- The three fuel-to-fuel contact passes stop after a pass that moved nothing and woke nothing. `FUEL_WOKE` records a
  stacked ball woken without a move. Such a pass changed no state, so the next pass would see the same positions,
  velocities and sleep timers and do the same nothing.
- Tried and dropped: letting fuel sleep sooner (countdown 0.2 → 0.06 s). About 100 floor balls a frame are slower than
  4 cm/s but still counting down, and this cut about 18% of a frame. But it changes the physics (slow fuel stops up to
  6 mm sooner), and the owner's rules keep the physics unless a change is asked for. The named constants hold the exact old
  values; the re-sleep value is its own constant because `0.2 + 0.01` is not `0.21` in floating point.

`node tests/fuelstep-bench.mjs dist a6efabf` alternates the old and new fuel functions in the same page:

- the run: six robots, 456 fuel, 137 rewinds and 521 replayed frames;
- both versions end at checksum `4ad06167`;
- per simulated frame, over two runs: 18.05, 16.51, 17.80, 17.76 ms before and 15.93, 15.09, 16.57, 15.80 ms after (mean
  17.53 → 15.85 ms, 9.6% less);
- the 95th-percentile replay batch: 152.3 → 134.8 ms (11.5% lower).

In rbsync's three-page room, with less fuel near robots, the difference was inside the noise: 6.12 against 6.25 ms per
simulated frame, or 6.16 against 6.01 ms without the first pair (one slow run).

A profile after the change (six robots, 200 frames) shows where the rest goes:
- the fuel step's own code is 20 to 27% of a frame;
- a third of that is the contact passes' pair loops;
- the intake and bumper checks for awake fuel come next.

Skipping those checks for awake fuel outside every robot's wake circle would extend to awake fuel the robot-reach
assumption that sleeping fuel already relies on. Not done.

**A mismatch report when the values agree.** One mismatch happened in the first comparison run of an earlier version of
this change:
- one joiner (70 ms) had one checksum mismatch at frame 963, then one recovery;
- the host had filled no controls, so there were no corrections;
- `netRoomStateDiff` found no different value: the two checkpoints were equal value for value, yet hashed differently.

The checksum also covers structure that a value diff ignores:
- an object shared on one page and copied on the other;
- a key present but undefined;
- a null prototype;
- which asset a reference names.

When the value diff is empty, `netRoomWireDiff` now compares the two packed graphs node by node (fuel spin skipped, as in
the checksum) and names the key, for example `s.b host=same object as s.a here=object` (`netstate.test.mjs`). rbsync's
`RB_DIFFDIR=dir` saves both checkpoints of a page's first mismatch. It did not happen again in 19 further runs of this
change or in 12 runs of `main`, so the cause is unknown; the next one will show it.

**Tests and deployment.** The full suite on this change (`881e1fb`, build `9bda6025e610`) passed 231 of 231 checks.
Firefox and WebKit were installed for this run, so `netxengine` ("room physics identical in chromium, firefox, webkit
over 200 frames") and `rbengines` ran and passed instead of skipping. `main` had gained two commits meanwhile (notes and
`stressroom.mjs` only). After the rebase, `stressroom`, `netroomdeadline` and `netstate` passed again on the deployed
build. Deployed as `a748e76`: Vercel serves build `8de4175e19e7` and Cloudflare `e3d06f5c6e55`. Both have the same code
(`SIMCODE` `91c3e7a2bda8`) and differ only in the version label (HANDOFF open item 7, fixed later that day). Both loaded in headless Chromium
with no page errors.


### A late driver can no longer hold the room behind the clock (November 25, 2026)

Found while re-checking the November 22 note "a rollback room with 300-900 ms of input lag sometimes fails its shared-frame
check" (`J1_LAG=300-900 J1_RX_LAG=800 node tests/rbvariants.mjs dist 30 1`). With the previous day's deadline change, 6 of 7
runs failed: the host and the joiner ended 464-530 frames (9-11 s) behind the room clock, and the host had filled no
controls at all. The build before that change (`a6efabf`) passed 4 of 4.

The cause:
- A missing control ages from the host's first prediction of its frame, so a busy host that is itself behind the clock does
  not fill controls its peers have not reached yet.
- A joiner samples controls only up to its own head plus the input delay, and its head follows the host's frame. A host
  stopped at the prediction limit therefore sees the next controls only after one trip of the joiner's lateness.
- Each of those waits stayed under the doubled deadline (0.6 s), so nothing was filled, and the room moved about 15 frames
  per trip. It fell behind for good. The old 0.3 s deadline had cut those waits short.

The fix, in `netRoomDeadlines`:
- The extra wait is a budget per driver (up to twice the deadline in all, as before). It is used up only for the time one of
  the driver's controls is past the normal deadline, and comes back whole after 3 s with nothing past it. A driver that is
  late all the time is back on the normal deadline. A gradual refill (0.1 s per second) still left the room 17 frames behind
  in one of six runs, so it was dropped.
- The time the host is stopped at the prediction limit with a driver's control missing counts as that driver's wait, until
  the room is back within 2 frames of the clock. A busy host is not stopped there.
- `netroomdeadline.test.mjs` checks both. A driver late again right away is filled after 300 ms; after 3.5 s on time it
  gets 600 ms again. Controls that each arrive 240 ms after the host stopped for them (none past the deadline) are filled
  after 600 ms of holding. The previous day's code fails the first check.

The shared-frame check itself was a test artifact. Each page hashed its settled frames once at the end, and a page in the
middle of a replay has none. With constant replays the host often had none, giving "COMMON FRAMES 0" while no corrections
were in flight. `rbvariants` and `rbroom` now take another snapshot, 0.1 s apart for up to 3 s, until every page has settled
frames to compare.

Results with controls 300-900 ms late (`J1_LAG=300-900 J1_RX_LAG=800`, 30 s, one joiner):

| Build | Passed | Host frames behind the clock at the end | Mismatches |
| --- | --- | --- | --- |
| `a6efabf` (before November 24) | 4 of 4 | 0-11 | 0 |
| `a748e76` (November 24) | 1 of 7 | 8 in the passing run; 464-530 in the others | one run had 1 (recovered) |
| first fix (gradual refill) | 4 of 6 | 0-17 | 0 |
| this fix | 8 of 8 | 1-11 | 0 |

The host still fills about 1,300-1,500 of the joiner's 1,540 frames with neutral, as the old build did (1,400-1,480). With
controls that late a driver cannot really drive, but the room keeps time for everyone else. In 4 of the 8 runs the frames
were compared on a later snapshot (the 3rd to 19th).

Normal links (rbsync, 20 and 70 ms one way plus 15 ms jitter, 6 pairs against `a6efabf`): no mismatches in any of the
12 runs, and no neutral fills in either build this time. Frozen frames per page were 28.5 before and 23.8 after; the time
per simulated frame was 5.02 and 4.99 ms. All 61 Node unit tests passed.
The multiplayer browser checks passed on the final build: `netstable`, `netroomsix`, `rbroom` (2 pages, and 4 pages where
the CPU guard moves the room to snapshots), `rbmixed`, `rbversion`, `serverroom`, `rbsync`, `rbengines`, `netxengine`
and `rbvariants`.

### A room no longer changes a joiner's saved settings (November 25, 2026)

When a joiner loads the room (`rbBoot`), its own robot takes the room's copy of its settings, which is the host's for
everything but the driver's own driving setup (`netDrvOf`) and robot. Every page must simulate that robot the same way.
The boot then saved them, so a joiner kept the room's values after leaving. In practice that was the AUTO choice (a
single-player PathPlanner pick became "I drive", since online AUTO is manual) and a drill's aim-assist setting. The other
room-wide settings (brownout, battery, steering, tire wear and so on) are reset to their defaults on every page load, so
they never differed.

Now `netOwnKeep` keeps the driver's own value of each setting the room changes (not robot or alliance). `saveS` saves
those, and `netLeave` puts them back (`netOwnRestore`). A setting the driver changes while in the room is theirs and stays.
`tests/roomsettings.mjs` checks this: before the fix the joiner's saved AUTO choice became "I drive" and stayed after
leaving.

### The server room as referee of record for the team boards (November 25, 2026)

The 2v0 and 3v0 boards rank online practice matches with two or three drivers on one alliance. The host posts the team's
score. A server room never posted one: `tests/serverroomlb.mjs` (a local server room, two drivers on blue) showed two
faults.
- The team's names gave the first driver the host's own name (`c===C[0]?S.driverName`): the server's name ("Test server")
  in place of Alice's. On a server room, slot 0 is the server's own (a ghost), so `C[0]` was the first driver.
- The ranking checks were the host's own view and settings (`rankedViewSince`, `lbWhyNot`). A server page has no run,
  and its settings have the default mass and inertia (55 kg, 5.5), so every match was "not counted. Settings changed
  from the real robot: mass, rotational inertia". In a player-hosted room the other drivers were not checked at all.

The live 2v0 and 3v0 boards were empty.

Now every driver's own page judges its own run (`lbMine`): a driver name, the real robot, Driver station view and stock
settings for the whole match. At the end of the match the host asks each other driver (`lbq`) and waits up to 4 s for
every answer (`lba`). The first "no" ends the wait. A page that does not answer (an older page) means not counted. The
host judges its own run only if it is a driver; a server room has no run of its own, so it is only the referee. Names
come from each driver: the host's own from its settings, every other driver's from the room.

A page's moments (when the match started on it, when its view came back to Driver station, when a setting was last off)
are kept on its wall clock (`LBX.t0w`, `VIEW.backAtW`, `LBX.atW`). A joiner's game time is the room's and can go back
when a new match boots, which made a view change in the last match count against the next one. Single-player checks still
use game time.

`tests/serverroomlb.mjs` covers the server room. Both drivers clean: posted as "Alice, Bob" with their robots, and every
page is told. Bob leaving Driver station view: "not counted: Bob was not in Driver station view all match", nothing
posted. In the next match Bob counts again. Alice changing a robot setting during the match and putting it back: not
counted. Bob's page not answering: "not counted: Bob's page did not answer (reload it)". A player-hosted rollback room
(a scratch check, PeerJS) posted "Alice, Bob" and refused the host's own view change.

The test drivers' settings matter: with `_mv: 2` and no mass, a page keeps the default 55 kg and 5.5, and every run is
rightly "changed from the real robot". A real driver's mass and inertia come from its robot (the `_mv` migration, or
choosing the robot); `serverroomlb` starts its drivers that way. With real values, the robots in the room drive with
them (58.97 kg for 5829, 57 kg for 9995, on the server and on both pages).

### Cheaper re-runs of moving fuel: robot checks only within reach, the pair test inline (November 25, 2026)

A CPU profile of `fuelstep-bench`'s room (six robots, 456 fuel, late controls: 137 rewinds and 521 replayed frames in 160)
put the fuel step at 27.5-28.1% of the time, its own code at 13.8%. By line, inside the fuel step:
- the contact passes' cell loops and `fuelPair` calls: about 38%; nearly half of `fuelPair`'s own time is its first line,
  the distance test that rejects most neighbours;
- the per-ball checks against the robots (bumpers, intake bodies, intake mouths): about 25%, most of them for fuel no
  robot could touch.

Two changes, with the same physics (every skipped call would have returned at its own first test, with no side effect):
- Robot checks within reach. Each full fuel step takes, per robot, the largest of those checks' first tests (bumpers:
  `radius2`; intake body: `appRadius2`; intake mouth: the corner of its box) plus 1 cm (`fuelTouchReach`). Each loose ball
  then runs only the checks of robots within that distance of it, measured from where the robot is at that moment, and
  measures again after anything moves it. Robots move a little during the fuel step (`impulsePair` moves both bodies), so a
  coarse map built at its start could go stale; the distance from the robot's current position cannot. Moving intake parts
  keep their own 1.3 m box test, and every check runs if an intake is not one of the robots.
- `fuelPair`'s first test inline in the contact passes (`FUEL_PAIR_WAKE2` is its own expression, evaluated once). The
  differences are exact negatives either way round, so the squared distance is the same number.

`node tests/fuelstep-bench.mjs dist HEAD` (old and new fuel functions alternating in the same page): every row ended in the
same state, hash `4ad06167`. Per simulated frame, before against after, two runs: 14.98 → 14.62 ms (−2.4%) and 14.74 →
13.82 ms (−6.3%). The 95th-percentile replay batch: 131.5 → 121.2 ms (−7.9%) and 129.7 → 116.0 ms (−10.6%). Profiled again,
the fuel step was 23.5% of the time (from 28.1%), its own code 11.7%; `circleVsBot` and `circleVsApp` left the top of the
list, and the reach test costs 1.1%.

Still the largest costs in a re-run: the state copy for the rollback history (`clone` in `src/net_snapshot.js`, 14.2%), the
robots' physics (`stepSplit`, `physBot`, the field's depth lookups) and `stepHopper`. Not changed here (the copy was made
cheaper the same day: [rollback history](#cheaper-rollback-history-caches-kept-beside-the-robots-and-a-quicker-copy-november-25-2026)).

The fuel, intake and rollback tests of `run_all.sh` (38) passed except `rbsync`, on its clock bound only (a page's room
clock more than 40 ms off the host's, set from pings before the match): 2 of 3 runs on this build, and 2 of 2 on the build
without this change (`a3b0ad4`), with no mismatches in any run. It is not the fuel change; it was left as it is (explained
and fixed the same day: [the room clock at the start](#the-room-clock-at-the-start-of-a-match-on-the-test-machine-november-25-2026)).

### The room clock at the start of a match on the test machine (November 25, 2026)

`tests/rbsync.mjs` failed its clock bound now and then: a joiner's room clock was more than 40 ms off the host's at the
start of the match, with no mismatches. Four seeded runs per build on this machine:

| Build | Runs over the bound | Offsets over 40 ms (ms) |
| --- | ---: | --- |
| `f8a9c40` (November 23, the day the bound came in) | 1 of 4 | −64.6 |
| `ffb3e3b` (November 24, before the pre-match warm-up) | 2 of 4 | −92, −77.7 |
| `a422fb1` (November 24, with the warm-up) | 4 of 4 | −56.7; −57.5 and −75.9; −63; −42 |
| `2dfa2d2` (November 25) | 2 of 4 | −58.9, −52.3 |

So the November 25 changes did not cause it. A negative offset means the joiner started early. A copy of the test logged
every ping's three times (sent, answered, read; the pages' clocks agree on one computer) and each page's main-thread gaps:
- The joiners drew the lobby in software (SwiftShader). A lobby frame held the main thread about 235 ms for about 7 ms of
  the page's own work: 4-5 frames a second (60 a second with no drawing, 0.7 ms each). The match itself was already run
  without drawing.
- The test's delayed link (Playwright's `routeWebSocket` with `connectToServer`) runs the connection to the server
  through the page. A message the page sends leaves only when its main thread is free; a message it receives waits for
  that twice. Measured with a page that sends and then stays busy, round trips to a local server with no added delay:

  | The page is busy with | Real WebSocket: out, back (ms) | Test link: out, back (ms) |
  | --- | --- | --- |
  | 200 ms frames | 0, 200 | 200, 400 |
  | chunks that yield with `scheduler.yield()` for 2.5 s (as the warm-up does) | 0, up to 2,262 | up to 2,283, 135 |

- The pre-match warm-up yields with `scheduler.yield()`, which runs its next chunk ahead of the page's other tasks, so
  messages and timers wait until it ends: 1.5-1.8 s on each joiner here, 1.0 s on the server room's page.

So every ping before the match was held on its way out by part of a 235 ms frame. In six logged starts the fastest round
trip before the start took 108-464 ms (the link itself: 80-110 ms), and the clock was off by half the difference between
its way out and its way back (up to 41 ms there; 40-92 ms in the failing runs above). The joiner's clock then follows the
host's within a few seconds, as designed, but the test checks it at the start.

Changes:
- `tests/rbsync.mjs`: the joiners do not draw in the lobby either. The lobby runs at 60 frames a second here, as it does
  on a computer with a graphics card. The bound stays 40 ms.
- `src/net_rollback_room.js`: during a room a joiner's ping is stamped when it is sent (`performance.now()`), not with the
  frame's start time. That time was earlier by whatever the frame had done before, so the trip out looked longer by that
  and the clock was set early by half of it. Lobby pings were already stamped when sent.

Six runs afterwards (this build, which also has the history-copy change below): all passed. Joiner clocks −4.4 to −12.1 ms
(12 starts), no mismatches, no neutral fills, 7-15 frozen frames of about 2,000. The test's own figure reads 7.5-10 ms
lower than the pages' clocks show (it takes the host's start from frame stamps, which leave after their frame is
simulated), so about −8 ms is on time.

Not changed (for the netcode work):
- The test link holds a joiner's messages until its main thread is free (up to one frame during the match here), so the
  link is slower than the delay it is set to. A delaying proxy outside the page (a real WebSocket) would remove that, but
  would also change the test's other figures. (Done the next day, with the figures compared:
  [rbsync's links](#rbsyncs-links-a-delaying-proxy-instead-of-playwrights-route-november-26-2026).)
- The warm-up holds a page's messages and timers until it ends. Ping answers read then are left out by the fastest-trip
  rule, and the match waits for every page's warm-up anyway.

### Cheaper rollback history: caches kept beside the robots, and a quicker copy (November 25, 2026)

After the fuel change above, the copy of the whole state that the rollback history saves every simulated frame (`clone`
in `src/net_snapshot.js`) was the largest single cost of a re-run (14.2% in the profile). A six-robot full-field frame
copied 5,870 objects (the arena's own count). Most were not game state but caches of points the physics samples, and one
piece of fixed field data. By the key that holds them, points only:

| Holder | Objects per frame | What it is |
| --- | ---: | --- |
| `player._ep` | 2,112 | each robot's 352 bumper sample points; a cache of the body's size |
| `player._appPoints` | 717 | the intake's sample points; a cache of the intake box |
| `GAME.fuelLayout` | 456 | the field's starting fuel spots; fixed data |
| `player._wallPoints` | 330 | wall sample points; a cache of the robot's parts list (kept) |
| `RS.netPts` | 323 | `netField`'s scratch output, read only on the line that fills it |
| `player._tp` | 222 | terrain sample points; a cache of the body's size |
| `RS.hoodPoints` | 321 | the hood's sample points (its pool and points); a cache of the hood's profile and position |
| `player._outlinePoints` | 84 | outline points; a cache of the robot's parts list (kept) |

Changes, with the same physics:
- `edgePoints`, `terrainPoints` and `appPoints` keep their caches in WeakMaps keyed by the body, and `hoodPts` in one keyed by
  the robot state, as `TERRAIN_SCRATCH` and `NET_FIELD_SCRATCH` already did. Each is checked against the same key as
  before, which (except the terrain points', the body's size) is everything it is built from; the terrain points' other
  inputs are the robot's configuration, which restarts a room when it changes. After a rewind the cached points are those
  the physics would build again. A room's preparation no longer has to build the hood cache on every page so that their
  states match (it still calls `hoodPts()`, which now only warms the cache).
- `netField`'s points are a local variable; `RS.netPts` was not read anywhere else.
- The field's starting fuel spots are `FUEL_LAYOUT`, outside `GAME`.
- Kept in the state: the wall and outline points. Their key is the identity of the parts list, which a restore replaces;
  in the state they come back together with it.
- The copy itself: one lookup in the seen map per object (it never holds undefined); the external-reference check after it
  (an external reference is never a key of the seen map), with `NetState.referenceId` read once per copy; no Map lookup for
  an array or a plain object in an arena (their pool records are held in fields during a copy); a plain object goes
  straight to its copy instead of past the Map / Set / buffer / THREE tests. A plain object whose keys include
  `isQuaternion`, `isVector3` or `isMatrix4` still goes the THREE way if one of them is set, as before.

A frame now copies 1,658 objects (−72%): the fuel, the hopper's fuel, the wall and outline points, robot parts and modules.

Checked:
- The same physics in the build before this (`2dfa2d2`) and this one: a six-robot session with late controls (341 rewinds,
  1,312 replayed frames), and every one of its 399 confirmed frames had the same state checksum (the older build's states
  with the moved caches removed). The final robot poses, held fuel, scores and shots are the same. This is a scratch
  comparison, not part of the suite: a later build has nothing older to strip.
- `tests/netsnapshot.test.mjs` (new, in `run_all.sh`): the copy against the one it replaced (kept in the test), on random
  graphs with every kind of value the copy handles, changed between 12 rounds the way physics changes objects. Same
  graphs, same pool use, and the same failure for a plain object marked as a THREE value that cannot be copied. It fails
  for a reuse without the key-order check, the roof key copied, the external check skipped or the THREE mark ignored.
- `tests/snapshotclone-bench.mjs` (new, timing only, not in the suite): both copies in one page, on the same state.
  Every saved state must be the same graph (fresh, into a reused arena, and the whole history ring of a re-run), and
  every re-run must end at the same state.

Timing, same machine. Two builds' pages, trials alternating, medians of four:

| | `2dfa2d2` | This build |
| --- | ---: | ---: |
| Copy of one frame (`simCapture`) | 1.355 ms | 0.689 ms |
| Restore (`simLoad`) | 2.282 ms | 1.313 ms |
| Re-runs, per simulated frame | 13.82 ms | 13.02 ms |
| Re-runs, 95th-percentile batch | 109.8 ms | 111.5 ms |

The slow batches did not change beyond noise; they are physics. In one page with the same (smaller) state, the new copy
alone took 0.562 ms against the old copy's 0.783 ms (`snapshotclone-bench`). The copy is now about 5% of a re-run frame.
What is left of it is the per-object work on real state: reading and writing each key (35%) and each pooled object's
key-order check (18%). A copy generated per object shape (named instead of keyed property access) might save about 1% of
a frame; not done.

### rbsync's links: a delaying proxy instead of Playwright's route (November 26, 2026)

`tests/rbsync.mjs` delayed each joiner's link with Playwright's `routeWebSocket` and `connectToServer`, which runs the
connection to the server through the page ("The room clock at the start of a match" above). Each joiner now connects to a
delaying WebSocket proxy in the test's own Node process (`tests/support/delay-proxy.mjs`, one per joiner), with
`netJoinWs(code, 'http://127.0.0.1:<proxy port>')`:
- The proxy opens its own connection to the server room (`ws://127.0.0.1:8812` and the same path). The page's messages that
  are due before that connection is open wait for it.
- Each message goes on with the same ordered delay and seeded jitter as before (`orderedDelay`; `RB_ONE_WAY` plus up to
  `RB_JITTER`, the same seeds), as text or binary as it came.
- A close goes on after the messages before it, with its code and reason, both ways. A connection cut without a close frame
  is passed on as one.
- Everything else in the test is as it was. With no delay set (`RB_ONE_WAY=0 RB_JITTER=0`) the joiners connect directly, as
  before.

`tests/delayproxy.test.mjs` (new, in `run_all.sh`, under a second) runs the proxy against a server that takes 120 ms to
accept. The path is passed on. 60 messages up and 40 down keep their order, framing and bytes, and none arrives early; the
first 30 wait for the server side. Closes keep their code, reason and order both ways; an abnormal close stays abnormal;
`close()` leaves nothing running. It fails for a proxy that drops what comes before the server side is open, sends text as
binary, closes before the last messages or drops the close code.

The proxy against a real WebSocket, measured as in the table above (a page that sends and then stays busy, a local echo
server, no added delay):

| The page is busy with | Direct WebSocket: out, back (ms) | Playwright's route: out, back (ms) | The proxy: out, back (ms) |
| --- | --- | --- | --- |
| 200 ms frames, back to back | 0-1, 200 | 201-202, 1-402 | 0-3, 198-200 |
| 2.5 s of chunks that yield with `scheduler.yield()` | 0, 2,504 | 2,503, 2 | 2, 2,500 |

During a match the proxy sends each message within about 2 ms of its due time (99th percentile 1.6-2.1 ms, at most 15 ms;
about 2,250 messages per joiner in each of two logged runs, one with joiner stalls). After the match, while the test reads the pages'
records, its process is busy and messages wait up to 151 ms. That is outside the measured time, and the route's delays ran
in the same process.

**Comparison.** Alternating 30 s runs of the two versions on this machine. Copies of both also printed, after the match, the
driver-to-driver trip: from a driver's own sample of a frame to the other joiner accepting that frame's control, through
the host. A changed control goes on at once; an unchanged one waits for the joiner's and then the host's next periodic send
(each at most 18 ms apart). Medians over both joiners, [lowest, highest]:

| Link, one way (ms) | Version | Passed | Trip p50 / p95 (ms) | Clock offset (ms) | Frozen frames (of ~2,115) | Other robot's largest jump (cm) | Its largest picture error (cm) | Replayed frames a second |
| --- | --- | ---: | --- | --- | --- | --- | --- | ---: |
| 40 + 0-15 | route | 5 of 5 | 131 / 159 | −7.4 [−9.9, −2.7] | 9 [6, 22] | 1.55 [0.9, 1.9] | 3.45 [1.5, 6.9] | 4.15 |
| | proxy | 4 of 4 | 125 / 154 | −6.9 [−11.3, −2.0] | 7.5 [4, 11] | 0.8 [0.7, 1.0] | 1.35 [0.9, 2.1] | 3.7 |
| 20 and 70 + 0-15 | route | 2 of 2 | 140 / 171 | −5.7 [−9.6, −1.8] | 13 [12, 14] | 1.35 [1.0, 2.7] | 2.65 [1.8, 11.2] | 4.95 |
| | proxy | 2 of 2 | 135 / 163 | −4.1 [−9.8, −2.1] | 6.5 [4, 11] | 1.15 [1.0, 1.4] | 2.05 [1.9, 3.1] | 4.65 |
| 80 + 0-15 | route | 3 of 3 | 210 / 237 | −8.3 [−11.2, −4.5] | 13.5 [10, 21] | 3.1 [2.8, 5.0] | 12.7 [10.7, 27.5] | 10.55 |
| | proxy | 3 of 3 | 206 / 230 | −6.7 [−15.9, −4.4] | 14.5 [11, 19] | 3.05 [2.7, 4.1] | 10.7 [9.3, 16.9] | 10.05 |
| 40 + 0-15, joiners busy 200 ms every 2-6 s (`RB_STALL=200`) | route | 3 of 3 | 136 / 286 | −7.9 [−9.6, −3.5] | 30.5 [27, 38] | 4.75 [2.8, 5.5] | 19.4 [16.6, 28.8] | 5.1 |
| | proxy | 3 of 3 | 125.5 / 177 | −6.0 [−8.9, −2.2] | 28.5 [17, 34] | 4.15 [2.5, 4.7] | 22.6 [11.9, 29.4] | 4.5 |
| 40 + 0-15, host busy 200 ms every 2-6 s (`RB_STALL=200:4:host`) | route | 0 of 3 | 132 / 204 | −5.8 [−7.8, −3.8] | 93.5 [88, 98] | 3.5 [1.0, 5.3] | 11.4 [2.5, 28.3] | 5.1 |
| | proxy | 0 of 3 | 127 / 205 | −5.3 [−6.2, 1.1] | 92 [85, 99] | 2.95 [1.2, 4.4] | 7.6 [2.8, 20] | 5.0 |

In every run in the table, with either link: no checksum mismatch, no recovery, no neutral fill (in the first 3 s or the
match), an input delay of 3 frames, 1.4-1.6 rewinds a second, and 99.5-100 % of the other driver's controls late
(96.8-98.1 % with joiner stalls).
With joiner stalls the other robot's picture error at the 95th percentile went from 2.2 to 1.05 cm, and its jumps over 2 cm
from 14.5 to 8 per page.

Which bounds change, and why:
- None changed from pass to fail or back. The route added 4-7 ms to the trip's median while the joiner pages were idle (a
  joiner's room step takes about 2 ms at the median here, and nothing is drawn), and up to a stall when they were busy: it held a stalled page's
  messages on the way out and the ones it received a second time. With joiner stalls the trip's 95th percentile went from
  286 to 177 ms.
- The other robot's jumps (at most 8 cm): a later control means a deeper replay (the route had up to 13 % more replayed frames)
  and a larger correction on screen. The largest jump halved on the 40 ms link (1.55 to 0.8 cm) and went from 4.75 to 4.15 cm
  with joiner stalls. At 80 ms and on the 20/70 ms links it is the same within noise.
- Frozen frames (at most 3 %): the same within noise (0.3-1.5 % of frames), fewer on the 20/70 ms links (13 to 6.5, two pairs
  only). Nearly all are frames where a joiner waits at its head.
- The clock (within 40 ms): the same, −4 to −8 ms medians. The pages do not draw the lobby, so they read ping answers as they
  arrive.
- Neutral fills (at most 8): none with either link. The host's deadline is 300 ms.
- Late arrivals and rewinds were not pessimistic. Every trip through the host takes at least 80 ms on the link alone, more
  than the 60 ms input delay, so every control arrives after its frame with either link. A rewind follows each change of the
  other driver's controls, which the test makes 1.5-1.6 times a second.

The host stalls fail the frozen-frames bound with either link: 4.0-4.6 % of frames. A joiner runs at most ⌈rtt / 40⌉ + 2
frames past the host's last stamped frame (`netRoomFrame`; 5 frames at a 100 ms ping), so both joiners stop at their head
for about 150 ms of each 200 ms host stall (about 9 frames; nearly all their frozen frames were "at head"). That is the room's
design and is not changed here; whether a joiner should run further ahead through a host's hiccup is a question for the
netcode work.

Lobby drawing, checked again with copies of the test that drew the lobby (in software here, about 235 ms a frame):

| Link | Runs passed | Joiner start clocks more than 30 ms off |
| --- | --- | --- |
| route | 2 of 3 | 1 of 6 (−51.4 ms, early) |
| proxy | 3 of 4 | 3 of 8 (+31.4, +48.5, +56.6 ms, late) |

Through the route a ping left only when the page was free, so the clock started early. Through a real WebSocket a ping
leaves at once, but its answer waits for the frame to end, so the clock starts late. The test still does not draw the
lobby; its comment now says why.

`tests/rbtrace.mjs` and `tests/netmechlead.mjs` moved to the same proxy later that day (next section).

### rbtrace's and netmechlead's links: the same delaying proxy (November 26, 2026)

`tests/rbtrace.mjs` and `tests/netmechlead.mjs` still delayed each joiner's link with Playwright's `routeWebSocket` and
`connectToServer`. Both now give each joiner its own delaying proxy (`tests/support/delay-proxy.mjs`) and join through it,
as `rbsync.mjs` does:
- How they join. Both call `netJoinWs(code, <server room's address>)`. The page makes `ws://<address>/ws?room=CODE` of it
  (`netServerLinks`) and opens that WebSocket; its other links (the site's `/api/room-link`, pages.dev) are tried only if
  that one fails, and its other requests stop at the test's own route. So each joiner is given its proxy's address, and
  the proxy opens the same path on the server room.
- Which server. `rbtrace` talks to the server room on 8812, as `rbsync` does. `netmechlead` talks to the one it starts
  itself on 8798 (`server/dedicated.mjs` with `PORT=8798`; `tests/serverroomlb.mjs` uses the same ports), so its proxy's
  target is `ws://127.0.0.1:8798`. That relay passes on only binary frames from players, and the proxy keeps the framing.
  The room's own page reaches the relay through the server's own route to `wss://relay.local` (in the server's
  process), which is not changed.
- The same delays. `rbtrace`: `RB_ONE_WAY` (`RB_ONE_WAY_1` for the second joiner) plus up to `RB_JITTER` each way, from the
  same seeded streams. `netmechlead`: `SIM_TEST_ONE_WAY_MS` each way, and for messages from the page
  `SIM_TEST_INPUT_JITTER_MS` more on every fifth, each due at least 1 ms after the one before. The formula is the same; its
  count now belongs to the joiner's proxy instead of to one connection, and the page opens one.
- No delay, no proxy: with `RB_ONE_WAY=0 RB_JITTER=0`, or `netmechlead` without `SIM_TEST_ONE_WAY_MS` (as `run_all.sh` runs
  it), the joiners connect to the server room directly, as before. The proxies close at the end of a run.

**netmechlead.** Alternating runs of the two versions, three each, with the delays its notes above use: 21 ms each way,
and 21 ms with 55 ms more on every fifth message from the page. The test's own figures, median [lowest, highest]; the
acknowledgments over their three or four kinds in each run:

| Link | Version | Passed | Round trip (ms) | Drive, turn and brake acks (ms) | Key and mouse acks (ms) | Host's intake motion arrives (ms) | Local intake moves (ms) | Hood: buffered pose after the drawn one (ms) |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| 21 | route | 3 of 3 | 49.8 [48.4, 49.9] | 71 [69, 72] | 83.5 [81.7, 84.4] | 97 [80, 120] | 14 [4, 16] | 34 [17, 34] |
| | proxy | 3 of 3 | 45.8 [45.8, 46.8] | 71 [69, 72] | 73.6 [66.1, 83.5] | 95 [80, 124] | 15 [3, 16] | 16 [16, 17] |
| 21, and 55 more on every fifth up | route | 3 of 3 | 49.9 [47.7, 51.8] | 72 [70, 121] | 83.6 [82.6, 116.7] | 103 [96, 132] | 15 [3, 17] | 33 [18, 37] |
| | proxy | 3 of 3 | 46.1 [45.6, 46.7] | 70 [69, 72] | 83.5 [66.9, 116.7] | 112 [81, 132] | 14 [8, 15] | 16 [16, 17] |

Every run passed all 16 checks. In all of them the host sent a snapshot every 16.7 ms and the others were drawn 40 ms
behind.

Which figures changed, and why:
- None of the checks changed from pass to fail.
- The round trip (the median of the newest pings, `NetClock`) is 3-4 ms shorter. The route held each message the page sent
  until its main thread was free, and each one it received until it was free again. Through the proxy, 45.6-46.8 ms is
  the injected 42 ms plus the relay, the room's page and the joiner's own reading. The check (at least the injected
  42 ms) passes with 3.6 ms to spare.
- Key and mouse presses and releases are sent from the browser's event handler (the test dispatches them in a frame
  callback). Through the route all 24 were acknowledged 81.7 ms or more after the event. Through the proxy 8 of 24 were
  acknowledged at 66-67.5 ms, one snapshot (16.7 ms) sooner. Stick and brake changes, sent from the game's own frame,
  were acknowledged at 69-72 ms with either link. The 118 and 121 ms through the route are the burst's extra 55 ms
  landing on them; which message it lands on changes from run to run.
- The hood's lead. The buffered pose is drawn `max(40 ms, two snapshot spans + the 90th percentile of the last 2 s of
  lateness)` behind (`netInterpolationDelay`), and the test reads it once a frame. Snapshots read late through the route
  can lift that above 40 ms; its runs had the buffered hood one or two frames after the drawn one (17-37 ms). Through the
  proxy it was one frame (16-17 ms) in all six runs. The check (at least 10 ms) holds by 6-7 ms.
- The rest stayed the same within noise: the local intake moved 3-17 ms after the button (at most 60 allowed), before the
  host's motion arrived 80-132 ms after it.

**rbtrace.** Alternating 60 s runs of copies of both versions that also printed, after the match, each joiner's ping,
rewinds and replays, the host's neutral fills, and the driver-to-driver trip as in the section above. The copies differ
from each other only by the link. Medians over the runs and both joiners, [lowest, highest]; the longest trip as a range
over them:

| Link, one way (ms) | Version | Passed | Substeps compared, all identical | Trip p50 / p95 (ms) | Longest trip (ms) | Ping (ms) | Replayed frames a second | Host's neutral fills |
| --- | --- | ---: | --- | --- | --- | --- | ---: | --- |
| 40 + 0-15 | route | 3 of 3 | 243,920 [243,600, 244,400] | 141.3 / 192.1 | 306-462 | 111.9 [108.8, 124.4] | 5.55 | 0, 0, 0 |
| | proxy | 3 of 3 | 243,920 [243,520, 245,200] | 132.7 / 165.7 | 243-536 | 106.2 [99.3, 110.6] | 4.75 | 0, 0, 20 |
| 40 + 0-15, fuel (`RB_FUEL=1`) | route | 2 of 2 | 243,840 [243,120, 244,560] | 145.1 / 241.9 | 410-467 | 110.1 [106.0, 113.5] | 7.15 | 136, 0 |
| | proxy | 2 of 2 | 244,040 [243,840, 244,240] | 132.7 / 174.7 | 283-336 | 101.0 [96.6, 104.8] | 5.0 | 0, 0 |
| 20 and 70 + 0-15 | route | 1 of 1 | 240,800 | 146.8 / 188.0 | 263-297 | 62.0 and 173.7 | 6.1 | 0 |
| | proxy | 1 of 1 | 242,320 | 140.2 / 173.1 | 318-337 | 57.8 and 165.9 | 5.65 | 0 |

In every run: no differing substep (the trace's one check), no checksum mismatch, no recovery, an input delay of 3
frames, 1.7-1.8 rewinds a second, and 97.7-100 % of the other driver's controls late.

Which figures changed, and why:
- The trace cannot depend on the link. A late control changes which frames are replayed, and the comparison reads only
  frames that are final on all three pages. It passed in every run, and the two versions compared within 1 % as many
  substeps on each link.
- The route cost more here than in `rbsync`. It added 6.6-12.4 ms to the trip's median and 15-67 ms to its 95th
  percentile, and 4-9 ms to the ping. The likely reason is that `rbtrace`'s pages do more in each frame: they record and
  hash every robot's state at every substep, on top of the room's own work, and the route waited for that.
- Later controls mean deeper replays: the route replayed 5.55 frames a second against 4.75 (7.15 against 5.0 with fuel)
  for the same rewinds, one for each change of the other driver's controls.
- The host's neutral fills (controls that missed its 300 ms deadline): 136 in one fuel run through the route, and 20 in
  one 40 ms run through the proxy; none in the other runs, nor in the four timed runs below. Their longest trips were 438
  and 536 ms. `rbtrace` has no bound on them (`rbsync`'s is 8), and its trace passed in those runs as well: the host's
  neutral controls reach every page. They were not looked into further.

**The proxies beside rbtrace's comparison.** `rbtrace` compares the three pages every second, in the same Node process as
the proxies. Four more proxy runs (two on the 40 ms link, two with fuel) used a timed copy of the proxy that logged how
late each message left. With 9,040-9,230 messages a run, the median was 0.4 ms, the 99th percentile 13.5-15.6 ms, and the
most 46-143 ms. The first messages more than 15 ms late came in bursts at 1.1, 2.2-2.4 and 3.4-3.6 s into the measured
minute, while the comparison's first calls ran (80-217 ms each). The route's delays ran in the same process, so this was
there before. All four passed (241,040-244,320 substeps), with no neutral fills. During `rbsync`'s match its process only
waits (about 2 ms at the 99th percentile, above).

The committed tests, run as they are: `node tests/rbtrace.mjs` (40 + 0-15 ms) passed with 242,400 identical substeps, and
`RB_ONE_WAY=0 RB_JITTER=0 node tests/rbtrace.mjs` (direct links, no proxy) with 242,640. `node tests/netmechlead.mjs` with
no delay (direct, as `run_all.sh` runs it) passed 15 of 15 checks with either version: round trip 3.1 and 2.8 ms, every
acknowledgment 32-38 ms. The delayed `netmechlead` proxy runs in the table are the committed test itself.
`tests/delayproxy.test.mjs` passes; the proxy itself is unchanged.

Not changed: `netmechlead` does not check that its port is free before it starts its server room (`rbsync` and `rbtrace`
check 8812), so a server room left running on 8798 by an interrupted run could answer instead of its own.
