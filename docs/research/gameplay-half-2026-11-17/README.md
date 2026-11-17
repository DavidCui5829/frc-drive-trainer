# Gameplay verification evidence — November 17, 2026

This folder retains the actual case output, including failed attempts, for the Codex half of the shared test pass.
Read [the current report](../../CODEX_TEST_RESULTS_2026-11-17.md) before interpreting totals.

- `results.json`: case commands, process exits, status, test hashes where recorded, source/build hashes and lane mapping.
- `logs/<lane>/results.tsv`: original execution order and outcome, with paths made relative to this folder. The second
  column is runner failure (0/1); the third is process exit. A diagnostic can exit zero without asserting its measurements.
- `final-build-receipt.json`: historical cap7 build; its 82-case lane is called `final` because that was its original name.
  It has 73 checked passes, seven completed diagnostic traces and two genuine failures. Do not relabel it as cap8.
- `cap8-build-receipt.json`: current implementation `61180c9`, built before commit and matched by exact source hashes.
- `stack-regression-before.log`: resting-stack regression fails before position-to-velocity feedback is removed.
- `intake-guide-escape.json`: sampled false channel escape before the guide fix, after the stack-only diagnostic change.

`hopshoot`, `intk`, `shoot`, `hopret` and `appcol` are diagnostic traces plus runtime-error checks. Their numerical
output is not a behavioral assertion. Other passes establish only the checks implemented in those tests; mode smoke
checks, for example, do not validate all game rules.

The first lanes are historical development attempts. Their failures include an outdated grid reference, a mistyped
filename, a restricted loopback launch, the real 9995 channel escape, and the cap7 imported handoff jump/feeder rate.
The report distinguishes harness failures, fixed defects and open evidence. A later pass never deletes an earlier failure.

Browser cases ran serially using system Chromium, SwiftShader and the existing browser-runtime adapter. No device FPS,
host/joiner shimmer improvement, physical calibration or production readiness is established by these VM checks.
No deployment was made. The affected-system and integration lanes completed without failure. The controlled feeder lane failed identically
on cap8 and old main; preserve both failures. Only entries present in the ledger have run. The focused lane repeats two of the numerical tests; do not count them as unique cases.
