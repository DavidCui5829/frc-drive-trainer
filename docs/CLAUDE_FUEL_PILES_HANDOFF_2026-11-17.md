# Multiplayer fuel-pile handoff — 2026-11-17

> **Current verification supersedes the original implementation-only status below:** the owner split testing between Codex and Claude. See [Codex's latest results](CODEX_TEST_RESULTS_2026-11-17.md) and [Claude's published results](CLAUDE_TEST_RESULTS_2026-11-17.md). Capability is now 8 after the pressure-guide/stack fix in `7ec6026` and position-preserving intake transitions in `61180c9`; keep older cap6/cap7 receipts distinct.

**Implementation only. The owner assigned testing to Claude. Codex ran build and syntax checks only: no unit, gameplay, browser, network or performance tests. No measured FPS, latency or shimmer improvement is claimed.**

The owner reports ball-vs-ball lag/shimmer in moving fuel piles touching a robot, including on the **host's screen**. Reviewed Claude main `4d4d7e5`, including `66adb8d` (fresh restore objects and shape-stable snapshot reuse). Those changes, default rollback, adaptive input delay and CPU/snapshot fallback are preserved.

Branch: `codex/multiplayer-fuel-piles`. **GitHub only; no main merge/push or deployment.** Commits use `[CI Skip]`; both Vercel configurations disable this branch. No added services/dependencies or reduced physics cadence, solver iteration counts, fuel counts, modes or graphics options.

## Atomic implementation commits

| Commit | Change |
| --- | --- |
| `d190f20` | Shared host fuel solver: frozen awake membership per pass, refreshed grid when positions cross cells, final grid matching separated positions, closing-velocity correction on later passes without additional restitution. Capability 5 → 6. |
| `e3b5020` | Snapshot fallback: unique pair visits, include predicted bodies beyond the host-position bubble, height-aware pair distances, refreshed moving membership/grid in local re-runs. Draw separation uses displayed positions and a spatial grid; tolerance crossings are continuous. |
| `5e05ad7` | Rollback host/joiner view: rebase small ground-fuel corrections at the previous draw timestamp after replay/recovery. Critically damped offsets with ball/bumper/field constraints; ordinary movement keeps its existing clock. |
| `432cbc9` | Elevated fuel stays on its exact trajectory. Reject an unresolved extra visual overlap instead of publishing it. |

## Code-level defects addressed

- `GAWK` was built once per step, while duplicate suppression read mutable sleep timers. A sleeping ball earlier in grid order could wake during a later ball's contact, then be skipped as though it had already had a turn, despite being absent from `GAWK`. Membership now rebuilds before each pass and remains frozen for duplicate suppression in that pass.
- The spatial grid remained at pre-contact positions while contact passes moved the balls. Floor contacts and subsequent airborne queries could search through stale buckets. Changed cell keys are reindexed between passes and at the end.
- Only pass 0 changed normal pair velocities. Later iterations separated positions while leaving inward velocity introduced by neighbours unresolved. Later iterations now use an equal/opposite normal impulse with restitution zero; first-pass restitution is preserved.
- Snapshot display separation ignored overlap below 1 cm, then corrected the full penetration in one jump. Bumper-only separation also switched rounding tolerance abruptly at 1.2 cm. Corrections now grow continuously beyond the tolerance; the bumper allowance fades continuously.
- Completed rollback history replaced the displayed pile without correction offsets. Small ground corrections now rebase both trajectories at the same previous timestamp rather than filtering normal movement.

These are static code findings, **not an instrumented reproduction** of the owner's room. Confirm their contribution to the reported symptom in testing.

## Implementation details and boundaries

`fuelGrid(n,reuse)` preserves deterministic cell/index order and rebuilds buckets only when keys change (the first build each step is unconditional). `GLP` retains the actual floor objects. `GWAKE` is scratch, overwritten before every pass and intentionally outside checkpoints. Three contact passes and the existing simulation cadence remain.

Contact outcomes intentionally change: identical old-main hashes are not expected. Identical inputs on two instances of this branch must still produce identical results. Rollback **capability 6** prevents mixing these physics with cap5. Snapshot wire formats remain unchanged; old-cap fallback needs testing.

Snapshot ownership, intake and scoring remain host-authoritative. Existing claim/history bounds remain. Local planar prediction respects sample heights; it remains an approximation rather than a full 3D room simulation. Local/display pair loops visit each moving pair once per pass; spatial queries replace the quadratic display scan. This reduces candidate work by construction, **not a measured frame-time result**.

Render correction state belongs to `NETROOM`, never checkpoints. The view compares corrected and prior trajectories at the same past timestamp and preserves the drawn linear slope. It rebases only after a rewind/recovery generation; ordinary movement receives no new low-pass filter or playout delay. Existing snapshot pins still protect source state lifetime.

Offsets are bounded to one fuel radius. Large changes, long draw gaps and ownership/state transitions drop them. Elevated floor fuel remains an exact anchor; airborne shots, held/feed/intake/hub trajectories receive no new filtering. Ground offsets decay with an exact critically damped update (`24/s`), independent of render-step Euler stability.

Only bodies with an active draw offset move during projection; untouched fuel stays anchored. Existing physical overlap/foam give is allowed. If the bounded passes leave over 1 mm of additional pair overlap, the view rejects the correction and draws the exact trajectory. Physical positions/velocities, scoring and ownership are not changed by projection.

## Checks completed

- Final `python3 build.py`: passed.
- `node --check`: all six generated inline scripts and `src/net_rollback_room.js` passed.
- `git diff --check`: passed.
- Source-hash/build/syntax receipt: [fuel-piles-checks.json](research/fuel-piles-2026-11-17/fuel-piles-checks.json).
- **No unit/gameplay/browser/network/performance tests run. Nothing deployed.**

## Claude: required validation

1. Reproduce on host and joiner: push, turn and stop in dense floor and multilayer piles; intake open/closed/full; open field, wall-backed piles and simultaneous robot pushes. Compare rollback, forced snapshots and single player.
2. Numerical regressions: sleeping neighbour earlier in grid order, waking mid-pass and contacting another neighbour; movement across cell boundaries; final-grid airborne queries; pair momentum/passivity and no duplicate restitution.
3. `tests/fuelgrid.test.mjs` models the **old** frozen grid/awake schedule. Update its independent plain reference to the new per-pass membership/cell rules. Keep independent ordering/contact assertions; do not just bless a new hash. Tests extracting the old inline grid may need extraction changes for `fuelGrid()`.
4. Exact restore/replay/determinism at cap6: `netroomstate`, `netroomsix`, `netrollbackroom`, `lockstep`, `determinism`, `netrollbackserver`. Compare timely/delayed instances of this branch, not main's old contact hash. Explicitly test cap5 normal fallback.
5. Draw correction at 30/60/120/144 Hz, partial replays and recovery: same previous timestamp, no extra lag without revision, no double decay, pinned-state immutability and no stale offsets across room/roster/reset. Replay/seek, hidden tabs and spectators must still work.
6. Measure physical and displayed fuel separately: extra overlap, reversals and per-frame jerk. Force repeated small corrections against bumpers/walls/piles; verify impossible corrections use exact state, elevated supports stay exact and shots/catches/releases inherit no ground offsets.
7. Snapshot regressions: `netbumperfuel`, `fuelview`, `snapshotfuel`, `fuelrubberband` and pile probes. Check threshold continuity, height-separated fuel, claim/hand-back boundaries and local bodies outside the old host-position bubble.
8. Profile warmed main vs this branch with 456 fuel / six drivers: fuel-step and draw-projection p50/p95, replay budget/CPU fallback rate and allocations. Grid refresh and render projections add work too; no FPS promise follows from syntax checks.
9. Shared-physics regressions in single player and online: intake/hopper/stack support, outtake, trench, shooting, pinned fuel, scores/results/replays and imported robots. Real laptop and cross-engine checks remain needed.

Update this handoff with exact tested commit, outcomes and remaining failures before any separately authorized release.
