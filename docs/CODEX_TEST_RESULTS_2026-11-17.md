# Codex shared-gameplay verification — 2026-11-17

The November 18 feeder update resolves the seeded 9995 jam recorded below. See the [new results](NETCODE_REWRITE.md#9995-feeder-and-field-fuel-reset-november-18-2026).

**Assigned sweep completed; not an all-game sign-off.** The intake regressions are fixed and their tests pass.
A reproducible 9995 feeder jam remains; it fails identically on old main and the updated branch.

Branch: `codex/multiplayer-fuel-piles`. Integrated main: `73ab024`, preserving Claude's settings/camera fixes.
Current physics: **`61180c9`, capability 8**. GitHub only; Codex has not merged this branch into main or deployed it.
[Claude's published report](CLAUDE_TEST_RESULTS_2026-11-17.md) records multiplayer passes on the prior cap6 build and
the 9995 intake blocker. His earlier network passes do not automatically validate later physics changes.
[Testing split](GAMEPLAY_TEST_SPLIT_2026-11-17.md).

## Fixes and root causes

1. **False mid-channel release:** With the corrected seeded pressure fixture, main `4d4d7e5` passed and cap6 counted
   17 rising-air samples for 9995. Captured fuel was pushed 0.03519 m below the guide at progress 0.24584 m of
   a 0.39098 m channel, then rejected by `near()` before the next channel solve. `7ec6026` reapplies the physical
   lower/upper guide after ball contacts. Only normal penetration and blocked normal velocity are removed;
   progress and tangential speed stay unchanged. True escapes stay free. The fix applies to imported robots too.
2. **Artificial stack energy:** The same commit removes horizontal velocity made from stack position repairs after
   impulses. A resting-stack regression fails on the previous source and passes now; a gravity-driven roll-off
   check ensures fuel still rolls naturally. The stack-only change did not fix the channel escape; that failed
   diagnostic is retained separately.
3. **Imported hopper teleport:** The cap7 broad sweep found a 0.5320 m jump in imported 2910 intake travel.
   `intakeStow()` selected a remote free hopper slot, or moved a failed stow to the mouth. `61180c9` transfers only
   fuel already inside usable storage and preserves local position on both success and failure. Ordinary release
   over storage keeps own-hopper collision eligibility; real outtakes/rejections retain their exit handling.
   Release uses the existing full body transform so tilted robots preserve world position too. New unit checks
   cover these transitions. The real CAD test now measures **0.03970 m maximum step**, within its unchanged
   0.0424 m limit, with conservation true and zero shooter overlap. Its calibrated-range shot cases all score.

Current pressure fixture: zero rising-air samples for both robots; 5829 holds 61/61, 9995 holds 52/54. No test
assertions, roller speeds or fuel-count limits were reduced. Capability 8 rejects mixed rollback physics versions.

## Execution and actual results

| Build / lane | Checked passes | Diagnostic completions | Failures |
| --- | ---: | ---: | ---: |
| Cap7 broad sweep (`final`, 82 invocations) | 73 | 7 | 2 |
| Cap8 numerical/CAD | 26 | 0 | 0 |
| Cap8 focused intake/hopper | 7 | 0 | 0 |
| Cap8 affected systems | 16 | 1 | 0 |
| Cap8 shared-state/six-driver integration | 2 | 0 | 0 |
| Cap8 controlled feeder seed | 0 | 0 | 1 |
| Old main controlled feeder seed | 0 | 0 | 1 |

The focused lane repeats two numerical tests. These totals count invocations, not unique tests. `hopshoot`,
`intk`, `shoot`, `hopret` and `appcol` record diagnostic traces and runtime errors without asserting the reported
mechanics; they are explicitly separated in the ledger. All cap8 affected browser checks passed, including speed,
moving/turning capture, universal imported intake, transfer/conservation, agitation, jam scenarios, move-stop shooting,
trench shooting, airborne contacts, CAD recovery/build/test drive, rolling collisions and actuator obstruction/release.
These are targeted checks after the last physics change, **not a repeated full 83-case cap8 sweep**.

The cap7 broad pass also covered drive/coast, camera, single-player modes, match/results/reset, control/settings,
DS-only stock eligibility/replays, six robot/field mode combinations and both start alliances. `start.mjs` and
`full.mjs` now give explicit verdicts and fail on failed checks; mode smoke verifies requested mode and finite state.
A mode smoke pass still does not establish every game rule.

Current integration results:

- `netroomstate`: two isolated pages, exact restore/mid-match replay, live ownership and identical trace hash.
- `netroomsix`: six drivers, 456 fuel, 217 rewinds/1041 replayed frames, no expired input; reference and delayed-input
  final hashes both `cdc8ca81`. This validates deterministic replay under this fixture, not live multiplayer smoothness.

Build, six generated inline script syntax checks, edited standalone script syntax, shell syntax and diff checks pass.
Source hashes match committed `61180c9`. Actuator responsiveness check (200 mechanism ticks) measured 16.2 ms for 5829
and 10.7 ms for 9995 on this VM. These are CPU checks, **not device FPS or a claimed performance improvement**.
The six-driver fixture deliberately uses unlimited replay budgets: its call timings are batch timings, not a measurement
of the production frame scheduler. No rendering/latency/shimmer benefit has been measured here.

## Remaining feeder failure — reproducible on old main too

The original cap7 failure fired 324/324, with no off-path feeding and 0.4 cm plate penetration, but pooled rate 11.13/s
was below the 11.4/s bound. Its reported seed 3954888869 controlled only `Math.random`; `simSeed` was not recorded.
`f57f0f5` fixes the test to seed both RNGs. The original failure remains archived and cannot be exactly reconstructed
from its incomplete seed record.

The fully controlled **seed 3954888869, phase 0** finds a separate, stronger failure on both cap8 and old main
`4d4d7e5`: **271/324 fire; load index 1 fires 1/54 and retains 53** after 12 seconds. The complete JSON results are identical
across builds. Pooled rate 12.18/s, no off-path feed and 0.4 cm plate penetration; conservation/clearance alone do not prove
feeding works. Keep the failed verdict. This is not evidence of a new branch regression, and it is not resolved.

At the failed end state, shooting is ready and feeding, rollers run, feed queue is empty, pushout is 0.30078 m and
agitation phase 1. A back-wall ball nearest the feed is elevated at z 0.52162 m; another at x 0.035, y -0.12561, z 0.275 m has
not reached the pickup radius. Investigate the full-pile bridge around the back-wall/diagonal-plate outlet and whether
the load-limited agitation stroke can relieve it. Do not bypass collisions, teleport fuel or loosen assertions.

Reproduce using the **current test fixture** against either build:

```bash
CHROME_PATH=/usr/bin/chromium node --import ./tests/support/browser-runtime.mjs \
  tests/feed9995.mjs dist 3954888869 0
```

The managed shell needs loopback network permission. This fixture preloads through `hopAdd`; distinguish any fixture-only
packing problem from a naturally intaked pile before changing gameplay. The passing `jam9995` scenarios do not cover
this exact seeded pile. Claude has the exact reproducer and full final fuel coordinates in the linked raw logs for the
next shared pass; no claim is made that his session has already acted on it.

## Evidence and handoff

[Case ledger/source hashes](research/gameplay-half-2026-11-17/results.json),
[cap7 receipt](research/gameplay-half-2026-11-17/final-build-receipt.json),
[cap8 receipt](research/gameplay-half-2026-11-17/cap8-build-receipt.json),
[raw logs and interpretation](research/gameplay-half-2026-11-17/README.md).
Historical failures are retained: stale grid reference, mistyped test filename, blocked initial loopback launch,
pressure-channel regression, stack-only diagnostic, imported handoff jump and both feeder failures.

Claude's remaining half: current-cap8 network/recovery and snapshot fallback checks, host/joiner moving-pile video/jerk
measurements, 4–6 real computers and Firefox/Safari, plus other backend/UI tests outside Codex's inventory. On-carpet
physical calibration also remains unavailable. Keep this branch undeployed; no all-game or production-ready claim.
