# Codex shared-gameplay verification — 2026-11-17

**Cap7 broad sweep finished: 80/82 invocations passed. Cap8 fixes the imported intake continuity failure; affected-system and compatibility checks are in progress. Do not count planned cases as passes.**

Branch: `codex/multiplayer-fuel-piles`. Includes latest main `73ab024` (Claude's settings/camera and published results), plus `7ec6026` (pressure-safe intake guide, passive stack projection) and the cap8 position-preserving intake handoff fix. GitHub only; no branch merge into main or deployment by Codex.

The owner split testing between Codex and Claude. [Claude's published report](CLAUDE_TEST_RESULTS_2026-11-17.md) records multiplayer passes on the prior cap6 build and the 9995 intake blocker. The separate [test split](GAMEPLAY_TEST_SPLIT_2026-11-17.md) defines current ownership. His earlier passes do not validate later physics changes automatically.

## Blocking regression reproduced and fixed

- Same seeded `intakebounce` fixture: old main `4d4d7e5` passed; the fuel-pile branch counted 17 rising-air samples for 9995, with 53/54 held. This is the same blocker Claude reported.
- Trace: admitted fuel at channel progress 0.24584 m (length 0.39098 m) was pushed 0.03519 m below the guide. `RobotIntake.near()` rejected it before the next channel solve, releasing it halfway up the intake. Subsequent pile contact redirected its motion upward.
- `RobotIntake.confine()` reapplies the physical lower/upper guide after loose-fuel and channel/hopper pair contacts. It projects only normal penetration and removes only blocked normal velocity; progress and tangential velocity stay unchanged. Fuel genuinely outside the mouth remains free. The fix is universal, including imported robots.
- Separately removed horizontal velocity made from stack position repairs after contact impulses. A new regression fails on the previous implementation because a resting pile gained velocity without a force. It passes now; a gravity-driven roll-off check ensures supported fuel still rolls naturally.
- Direct fixed-fixture result: **5829: zero rising-air samples, 61/61 held; 9995: zero rising-air samples, 53/54 held.** Existing assertions remain. No upward-speed clamp, ball-count reduction or roller-speed reduction was added.
- Capability **7** prevents rollback with pages using the earlier contact physics.

## Current checks

Initial broad run (before these last fixes): 25 numerical/CAD cases passed, plus straight/coast; 54 of 55 browser cases passed. The failing bounce fixture was not hidden. Initial helper failures (old grid reference, wrong `posediff.test.mjs` filename, restricted loopback launch) are preserved separately from game failures.

Post-fix focused checks passed: intake channel/pressure/passivity, intake integrator, fuel pair physics and the actual two-robot intake-bounce scenario. The new stack-energy regression is red on the previous code and green on the new code. Final build succeeded.

The cap7 combined sweep completed: **80/82 passed** (25 numerical/CAD, 57 browser invocations). The two failures are retained: the feeder rate outlier below and imported 2910 intake continuity. Of the 80 successful runner invocations, seven (`hopshoot`, two `intk`, two `shoot`, `hopret`, `appcol`) only record diagnostic traces and absence of runtime errors; they do not assert the reported mechanics. The other 73 include behavioral or smoke checks. Covered cases include drive/coast, camera, intake pressure, hopper/shot cycles, supports/contacts, trench behavior, match/results/reset, controls/settings, DS-only stock eligibility/replays, six robot/field mode-smoke combinations and both start alliances.

### Cap8: imported handoff continuity

`importinterior` on cap7 measured a 0.5320 m single-step jump. `intakeStow()` chose an empty remote hopper slot, or relocated rejected fuel to the mouth. Cap8 transfers ownership only when the fuel is already inside usable storage, preserving its position. Failed stows also preserve position. Ordinary release over storage keeps own-hopper collision eligibility; genuine outtakes/rejections retain their existing exit handling. Release uses the existing full body transform so tilted robots preserve world position too.

The focused cap8 lane passed all seven checks: in-place stow/release unit, intake integrator, real imported 2910 CAD, two-robot intake pressure, intake flow, release and fuel support. Imported 2910 maximum step is **0.03970 m** (limit 0.0424 m), conservation is true, shooter overlap is zero, all tested calibrated ranges score. Both built-in pressure cases record zero rising-air samples (5829:61/61 held;9995:52/54 held). No assertions were relaxed.

Capability **8** prevents mixing these transitions with older rollback physics. All 26 current-source numerical/CAD checks pass. Affected-system browser checks and two shared-state/six-driver determinism checks are running. The full cap7 sweep is historical coverage, not an 82-case cap8 pass.

The cap7 sweep recorded a `feed9995` failure: 324/324 loaded fuel fired, zero left, no off-path feeding,
0.4 cm maximum plate penetration, but pooled rate 11.13/s was below the 11.4/s test bound. Reported seed
3954888869 did not control `simSeed`, only `Math.random`; `f57f0f5` repairs that fixture's seed propagation.
The original failure is retained. Controlled branch/main comparison is still pending; do not label the
outlier resolved just because an unrelated rerun passes. Claude also recorded a feeder flake on the prior build.

`tests/start.mjs` and `tests/full.mjs` now print explicit verdicts and return failure on failed checks. The mode smoke test additionally verifies requested mode and finite state. This prevents exit-zero output alone from being mistaken for behavioral validation; smoke coverage still does not prove every rule in a mode.

## Raw evidence

[Case ledger and source hashes](research/gameplay-half-2026-11-17/results.json),
[cap7 build receipt](research/gameplay-half-2026-11-17/final-build-receipt.json),
[cap8 build receipt](research/gameplay-half-2026-11-17/cap8-build-receipt.json),
[logs and interpretation](research/gameplay-half-2026-11-17/README.md).
Historical failures are retained. The current affected-system lane is still running; missing entries are not passes.

## Remaining scope

Host/joiner moving-pile video/jerk measurements, 4–6 real computers and Firefox/Safari remain unverified, as Claude also reported. These automated checks cannot establish physical calibration against a real on-carpet robot. Keep this branch undeployed under the current owner instruction.
