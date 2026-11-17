# Claude handoff: rollback netcode and blocky robot shadows

> **Done by Claude, 2026-11-17:** the resume failure is fixed, six-driver correctness and cost measured, the checksum
> made ~2x cheaper, and the work merged to main and deployed on the owner's request (rollback stays opt-in).
> Current status: the end of [NETCODE_REWRITE.md](NETCODE_REWRITE.md). The text below is Codex's handoff as written.

**Owner requested this checkpoint now. This is not a production release.**

## Latest resumed checkpoint — read before older results below

**Owner stopped this resumed implementation and asked Claude to take over. Do not call this complete.**

- Integrated current main through **`a6dca99`** in merge commit **`9a859bc`** and pushed it to
  `codex/frs-netcode-integration`. Preserved the upstream `PINNED` fuel work-list snapshot fix,
  changelog and late-input regression coverage. There is one production rollback scheduler;
  the imported `tests/lockstep.mjs` drives `NetRollback.Session` instead of keeping a duplicate LS engine.
- Added `Session.correct()` for host-authoritative corrections while ordinary submissions stay immutable.
- Added `netRoomDeadlines()`: ping-aware 300–1000 ms grace, measured from actual prediction
  rather than nominal wall time, then neutral input for a stalled open connection; reliable
  `rbOverride` corrects the sender's already journalled input too. Capability is **`rb:3`**.
- Removed an unnecessary PathPlanner startup veto. **PathPlanner was already single-player-only**:
  `autoModeNow()` returns manual AUTO for every SPLIT/online context. A saved single-player
  setting does not execute PathPlanner online. No new PathPlanner feature was added.
- Removed the unconditional five-second debug interval in `netrollbackroom.mjs`; added an
  open-socket input blackout and resume regression. **This new regression currently FAILS.**

### Latest actual results

- Build passed after the final runtime edits (local generated version 1.518; no deployment).
- `netrollback.test.mjs` passed, including replacing a locally known input with host neutral
  and replaying to the exact reference world.
- `netroomdeadline.test.mjs` passed: busy-host grace, one timeout followed by continuous
  neutral, no resurrection of old commands, fresh-input resume in the small deterministic world.
- `netstate.test.mjs` and `snapshotphysics.test.mjs` passed.
- Integrated `lockstep.mjs` passed: **197 rewinds / 1,057 replayed frames**, controls 1–9 frames late,
  final full-state checksum **`5f95a985`** equals the on-time reference and a separate page.
  All final retained frame hashes match; a changed control produces `4658e8c3`. `ERRORS []`.
  This synchronous stress test intentionally removes the time budget: worst replay call 146.5 ms,
  so it is correctness evidence, not a frame-time performance claim.
- Latest real two-page RTC-protocol test: before blackout, 1-in-7 loss + jitter + reordering,
  **24 fuel / 16 shots**, confirmed frame **277** hashes **`ff7b006d` / `ff7b006d`**,
  zero spontaneous mismatches or checkpoint recoveries on both pages. `ERRORS []` at that point.
- During the new 1.6 s input blackout the host continued to frame **367**, inserted **82** neutral
  frames, and remained `running`. **After input delivery resumed, the driver stayed suspended:**
  `waitForFunction` at **tests/netrollbackroom.mjs:53** timed out after 15 s. Do not label this
  test passing, disable it, loosen its timeout, or enable this mode by default.

### Claude's first task: repair the real resume failure

Likely mechanism to investigate (not established by an instrumented diagnosis yet): the host
fills neutral through `head + NET_ROOM_DELAY`, while a lagging client's sampling frontier is
`client.head + NET_ROOM_DELAY`. The client's fresh controls may continually land on frames
already neutralized by the host, so `netRoomAccept()` never sees an accepted frame beyond
`R.neutralUntil`. Design an explicit resume/frontier handshake or otherwise let fresh input
reach an agreed future frame without resurrecting old actions. Preserve host authority,
replay correctness, bounds and the busy-host grace; test both RTC and dedicated WS routes.

The failing test closes its pages in `finally`; no test process was left running. Detailed
passing/failing logs and runtime hashes are checked into
[`research/validation-2026-11-17-resumed/`](research/validation-2026-11-17-resumed/).
The older receipt directory below refers to the earlier e6128e7 checkpoint, not these latest edits.

**Continue on the GitHub branch only. Do not merge main or deploy Vercel/Cloudflare.**
After repairing resume, rerun dedicated full-field recovery and the remaining six-driver,
mixed/imported-robot, full-match effects, spectator/roster and cross-browser checks below.

## Delivery and checkout

- Branch: **`codex/frs-netcode-integration`**, originally based on **`b4022ed`**, now includes main **`a6dca99`**.
- Worktree: **`/workspace/frc-frs-netcode`**. `/workspace/frc-drive-trainer` is an older checkout.
- **GitHub only. Do not merge/push main or deploy Vercel/Cloudflare.** The owner's latest
  instruction overrides old automatic-deployment directions in `CLAUDE.md`; see `AGENTS.md`.
- Vercel configs disable Git deployments for this branch only. Keep **`[CI Skip]` at the
  start of push commit messages** to skip Cloudflare Pages builds too.
- No extra hosting/service cost; preserve gameplay, physics fidelity and school-browser access.
- Existing dependencies installed in root (symlink), `server/` and `cf/`. Chromium: `/usr/bin/chromium`.

## Owner intent / source

The owner uploaded `rebuilt-frsim-com.zip` and requested its multiplayer approach. We first
inspected Claude's current main: exact single-player save/restore, optional approximate
remote rollback, recent fuel/contact/renderer improvements. Preserve those newer changes.

The archive is a downloaded client; its simulation worker dependencies and rollback WASM
are missing. The owner has no source link and explicitly authorized **inferring and building
the missing pieces**. This implementation is independent, not a copy of unseen FRS code.
Do not execute the uploaded bundles/analytics. See the archive/chunk hash review in
[`research/FRS_UPLOAD_REVIEW_2026-11-16.json`](research/FRS_UPLOAD_REVIEW_2026-11-16.json).

The owner also requested **simple blocky robot shadows**, and a rendering/delay comparison.

## Implemented

### Existing mode

- `net_inputs.js`: bounded acknowledged control history (12 samples / one second), original
  timestamps, ordered recovery inside the host playout buffer. Expired inputs do not reactivate
  old controls. This alone cannot rewind a control arriving after physics has advanced.
- Joiner prediction carries fractional 0.25 ms ticks. Previously 144 Hz ran 4,032 ticks/sec
  instead of 4,000. Tests cover 30–240 Hz and fractional host pace.
- Established snapshot mode remains available. Prior `netRollback` / `netSnapCorr` defaults
  are unchanged. New **`netRoomRollback` is off by default**.

### Independent full-room rollback prototype

- `net_rollback.js`: 32-frame history, 12-frame prediction window, last-input prediction,
  late-input rewind/replay, bounded work and atomic presentation. Each 20 ms frame contains
  **all 80 original 0.25 ms physics substeps**; no fuel counts/contact passes were reduced.
- Replay targets the last **published** frame, not a moving wall-clock goal. Incoming inputs
  preserve a valid replay prefix. Partial replay never appears as the live world.
- Nominal budget: **8 ms / max 12 frames per call**. An atomic frame, save/load or GC can
  exceed 8 ms; do not claim a hard deadline or hitch-free performance.
- `net_state.js`: bounded graph checkpoints preserving live aliases, maps/sets, typed arrays,
  ArrayBuffers, Quaternion/Vector3/Matrix4 and IEEE special values. Constructor allowlist,
  size limits and state checksums. Cosmetic quaternion values are excluded from the checksum.
- `net_rollback_room.js`: capability negotiation, startup/readiness, common frame numbers,
  one-frame input delay, redundant controls/acks, existing RTC/WS route, host relay/referee,
  confirmed checkpoints, checksum mismatch detection and recovery.
- **Protocol `NET_V=9`; rollback capability `rb:2`.** Input rows include an edge-triggered
  heading-reset command. Everyone in a test room must use the same build.
- All physics contexts/contacts run in network-ID order, while each page keeps its own driver
  and camera. Sampling journals controls without mutating live physics before the stamped frame.
- Effects (audio/rumble/referee UI/results notifications) queue per frame and commit once after
  host acknowledgement. Full-match terminal-event coverage is still pending.
- Separate coherent draw clock interpolates robots **and fuel together** between complete states.
  Temporary view contexts never overwrite physical contexts; real contexts are restored before
  snapshots/recording. Hidden clients have a worker tick.
- Host / server-room leader can choose **Full-room rollback (experimental)** in Settings for
  the next match. PathPlanner currently uses the existing snapshot mode because its execution
  state is not checkpointed. Supported drive-setting changes go through the host and bootstrap;
  broader client physics-setting changes retain the existing mode.

### State correctness / performance

- `simSave` / `simLoad` now cover every room driver. Saved roots bind to **live** player,
  RS, battery and stick objects before child cloning; fuel ownership no longer points to a
  detached hopper clone. Incompatible roster/config states are rejected.
- Simulation has a saved integer PRNG separate from graphics, audio and room IDs.
- **Important cache fix:** `RS._roofP` points to an entire immutable robot profile, including
  multi-megabyte CAD voxel fields. The generic clone copied it into every saved frame. We now
  omit that pointer, save a small `roof` identity flag, and bind it back to the actual profile
  on load. Keep the saved numeric roof cache: simply invalidating/recomputing it can change replay.
- `robot_coordinates.js`: local matrix products replace `inverse(world) * world` for collision
  sampling. The old cancellation error made the same CAD depend on its rendered position,
  including the dedicated ghost at x = -40. Fixed slapdown/hood sampling and flopper rim
  transforms. This eliminated a measured same-Chromium full-field desync.
- Shadow proxies are excluded from CAD/contact/support sampling. They must never become
  fake collision geometry in the hopper or hood.

### Shadows

- Default **Robot shadows → Blocky (faster)**. A few low solid boxes cover the chassis and
  moving mechanism groups, including swerve modules, on the existing shadow-only layer.
- Runs on the **finished robot**; simplifying just the body left the four modules expensive.
- Low blocks give broad ground shadows without blacking out the upper CAD. Visible robot
  detail, fuel shadows and shadow-map resolution are preserved.
- **Detailed** retains the former mixed representation (clustered body / full modules), built
  lazily, so the owner can compare. Shadow metadata remains JSON-safe for model cloning.

## Verification and receipts

Committed passing receipts/images: [`research/validation-2026-11-17/`](research/validation-2026-11-17/).

| Test | Actual result / limit |
| --- | --- |
| Current `python3 build.py`, `git diff --check` | Passed; no deployment |
| Current quick numeric checks | `netrollback`, `netstate`, `robotcoordinates`, `netinputhistory`, `netinputbuffer`, `netpredictionclock`, `snapshotphysics`: passed |
| Dedicated real WebSocket room, **472 fuel**, driver + ghost host | **Passed on the final combined runtime. Zero spontaneous recoveries before fault injection.** Forced 25 cm corruption was detected and repaired from a confirmed checkpoint; checkpoint hashes matched. `ERRORS []` |
| Two-page controlled RTC wire, 1-in-7 loss + jitter/reordering, 24 fuel / 16 shots | Passed earlier in this session with matching full-state hashes and actual rewinds. **Rerun against the final geometry/shadow/cache changes** |
| Exact room restore / mid-match replay | Passed in two isolated Chromium pages, 16 shots, after unrelated `Math.random` calls. Rerun final version |
| Legacy network regressions | Bumper/fuel wire loss/jitter, shared timeline, drive sync at 130 ms RTT + 350 ms stall, spectators and pushing passed earlier; not all rerun after final changes |
| Existing numeric/API checks | All 48 eventually passed earlier; full final sweep remains. Missing `cf/` dependencies and stale snapshot-test declaration extraction were repaired |
| Shadow A/B | Visible triangles unchanged: **410,047**. Total render calls **354 → 307**, total triangles **552,494 → 465,288**. SwiftShader median **2.3 → 2.2 ms**, p95 **7.2 → 5.4 ms**. Small local timing sample, not a hardware FPS/network-RTT promise |

The pushing test formerly normalized motion with `performance.now()` after variable frame
work, reporting >8 cm/60 Hz from a 2 cm step. It now uses the actual RAF clock; existing
motion/spin/convergence limits remain unchanged. No threshold was loosened.

New tests are registered in `tests/run_all.sh`. Dedicated tests need `server/` dependencies;
check for a `SKIP` rather than counting it as coverage.

## Next steps / remaining risks

1. **Keep experimental / off by default. No deployment authorized.** Fetch and inspect any
   intervening main changes before integrating. Do not overwrite newer work.
2. Run final regressions: mixed 5829/9995, intake/hopper/shooting, complete matches/results,
   replays, spectators, join/leave/reconnect and all numeric/API checks.
3. Exercise six drivers + full fuel and continuously changing controls. A connected driver
   that stops providing input can stall bounded prediction until timeout/drop. Add/test
   authoritative neutral-input timeout handling before default rollout. Hidden-tab worker
   and long-blackout behavior need stress testing.
4. Test Chrome on other CPUs, Firefox and Safari. **No deterministic math shim yet.** Do not
   round away checksum differences or weaken checks to conceal a physics desync.
5. Validate imported CAD. Unsupported runtime classes safely fall back to snapshot mode;
   a stable immutable-asset reference registry may be needed. Stock same-browser evidence
   is not proof for all community models.
6. Include per-driver PathPlanner libraries/execution state before removing its fallback.
   Check deferred effects through complete auto/teleop/end phases.
7. Measure real-device GPU time, input-to-visible latency and frame p95. Rendering improvements
   are separate from network RTT. Profile further worker/snapshot work without reducing fidelity.

## Run locally

```sh
cd /workspace/frc-frs-netcode
python3 build.py
node tests/netrollback.test.mjs
node tests/netstate.test.mjs
node tests/robotcoordinates.test.mjs
CHROME_PATH=/usr/bin/chromium node tests/robotshadows.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netroomstate.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netrollbackroom.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netrollbackserver.mjs dist
XDG_CONFIG_HOME=/tmp/frs-xdg CHROME_PATH=/usr/bin/chromium \
 SIM_TEST_PRELOAD="$PWD/tests/support/browser-runtime.mjs" \
 SIM_TEST_LOG_DIR="$PWD/work/final-regressions" bash tests/run_all.sh dist
```

Research used: current [GGRS](https://docs.rs/ggrs/latest/ggrs/),
[sparse saves](https://docs.rs/crate/ggrs/latest/source/docs/sparse-saving.md),
[SnapNet input delay vs rollback](https://www.snapnet.dev/docs/core-concepts/input-delay-vs-rollback/),
[simulation vs presentation](https://snapnet.dev/docs/core-concepts/simulation-vs-presentation/),
and the [2025 OPODIS rollback paper](https://drops.dagstuhl.de/storage/00lipics/lipics-vol361-opodis2025/html/LIPIcs.OPODIS.2025.11/LIPIcs.OPODIS.2025.11.html).
