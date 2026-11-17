# Rollback resume fix and collision hot paths — 2026-11-17

Branch: `codex/rollback-hotpath`, based on Claude's main `0628ce0`.
Delivery: GitHub only. Do not merge main or deploy Vercel/Cloudflare from this branch.
Keep Claude's resume fix, normal snapshot mode, and rollback's opt-in default.

## Confirmed resume bug

Claude's `netRoomResume` stored its latest input frame in `c.rbRow`. A driver context survives
`netRoomStart`, while the new room epoch restarts input frame numbers at zero. After reaching
frame 9000 in one match, that driver could no longer request a resume from frame 0 in the next.
`rbRow` also belongs to the snapshot-mode predictor, where it is an array rather than a counter.
The pre-fix behavior is reproduced against main `0628ce0` in the saved receipt.

The watermark now lives in `R.resumeRows`, keyed by driver ID and owned by that epoch.
Malformed, oversized, expired or impossible future rows cannot advance it. Snapshot prediction
state is untouched. No transport, input delay, physics parameter or host authority is changed.

The numeric regression covers two successive epochs, existing numeric and array predictor state,
and malformed/future packet rows. The live two-page protocol test now repeats the blackout and
resume after starting another epoch with the same driver contexts. It passes with 1-in-7 loss,
jitter/reordering and matching confirmed robot/fuel/shooting hashes. One checkpoint recovery
occurs after the long blackout, as expected when it exceeds retained history; no natural
mismatches or recoveries occurred before fault injection.

## Scope and evidence

The owner asked whether we could fix an issue after reviewing Claude's progress. A Chromium CPU
profile of the actual six-driver / 456-fuel scenario found repeated field-grid coordinate calculations
inside actuator sweeps, unnecessary distant bumper distance calculations, and significant state-copy/GC
cost. The change targets redundant work, preserving all original physics substeps and collision samples.

- `fieldPointDepth` locates a grid cell once per swept point and samples the terrain, minimum height,
  obstacle top and signed distance layers there. It retains the previous interpolation arithmetic,
  boundary values and short-circuit height checks.
- Other robot orientations and fallback part bounds are computed once per actuator sweep. The point
  checks retain their order and exact arithmetic; no other robot moves during this synchronous sweep.
- `circleVsBot` rejects a point when its local separation along either axis is already at least the
  ball radius, before evaluating the Euclidean distance. Contacts use the original solver and normals.
- `simLoad` removes only fields absent from the saved state instead of deleting and rebuilding
  every property. Extra/missing fields and live root/fuel aliases are checked; no state is discarded.

No motors, tire grip, masses, actuator rates, friction, fuel counts, sleep rules, geometry density,
contact passes, timestep, render options or network delay have been changed. No service or dependency added.

## Verification

`tests/collisionhotpath.test.mjs` compares against the pre-optimization equations from `0628ce0`:
120,000 field samples plus 160,000 bumper queries, including grid edges, missing top layers,
terrain readiness, tangent contacts, centres, orientations and varying dimensions/radii. It checks
contact presence and every returned number exactly (including signed zero), not with a tolerance.
There are 32,548 actual contacts in the deterministic corpus.

The six-driver regression still performs 217 rewinds / 1,041 replayed frames and reaches **`e51b11cd`**
in both the on-time and late-input runs, matching the original main baseline. It intakes fuel and fires
nine shots. The separate two-page room-state regression also matches through a mid-run restore, 16 shots,
missing/extra root fields and live fuel ownership.

The dedicated WebSocket room passed with 472 fuel and a ghost host, zero spontaneous recoveries,
and successful checksum detection/repair after deliberately corrupting the world. Twelve numeric
checks passed, covering drivetrain, intake, hopper, fuel, robot contacts, snapshots and rollback.

The normal snapshot-mode multiplayer regression also passes straight/offset pushing and opposing
drivers under packet loss/jitter, with its original spin, correction and final-pose thresholds.

The intake obstacle browser regression checks driver/auto actuation, disabled state, a field wall,
release after clearing the obstacle, and another robot blocking deployment without chassis movement.

Results and timing receipts are under `docs/research/rollback-hotpath-2026-11-17/`.
Read `receipt.json` for the final test ledger and source hashes.

## Performance method and limits

`tests/rollbackhotpath-bench.mjs` compares main's original functions with the candidate in the same
browser, from the same six-driver / full-fuel saved state. Each variant is warmed before timing;
three trials per variant alternate their order. Every result must have the same complete-state hash.
Timing is reported without a flaky pass/fail speed threshold. It requires git history for baseline
`0628ce0`, and is run explicitly rather than as a shallow-checkout regression.

These are CPU-only local measurements. They do not establish hardware FPS, input-to-display latency,
cross-engine determinism, or six-driver rollback readiness. The existing replay time budget is still
soft; a costly physics frame can exceed it. Keep rollback opt-in. Large replay cost, state allocation/GC,
and real-device/cross-browser validation remain work for subsequent passes.

### Actual measurements

In the warmed alternating A/B (three trials per variant), median six-driver on-time frame cost
was **15.15 ms baseline / 15.08 ms candidate**: this is effectively unchanged within local timing
noise, and is **not evidence of an overall FPS or input-latency improvement**. Median restore
cost was **1.895 / 1.710 ms**. A queries-only variant was also measured (15.53 ms/frame).

An earlier CPU sampling profile found actuator-sweep inclusive time **2616.6 / 2290.0 ms** and
bumper-query inclusive time **1101.5 / 779.5 ms** across the same test workload. Those are targeted
profile totals, not per-frame times. Separate profiled whole-run timings were noisy; all raw summary
logs, including slower candidates and the initial less-warmed A/B, are preserved rather than selecting
only the favorable result. This pass fixes the reproducible restart/resume bug and trims redundant
work; it does **not** solve the 90–180 ms six-driver replay budget problem reported by Claude.

## Reproduce

```sh
python3 build.py
node tests/collisionhotpath.test.mjs
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/rollbackhotpath-bench.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netroomsix.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netroomstate.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/intakeobstacles.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netrollbackroom.mjs dist
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs tests/netrollbackserver.mjs dist
```

Run browser tests serially. Dedicated rooms need installed `server/` dependencies; a skip is not a pass.
