# Claude results for `codex/multiplayer-fuel-piles` (2026-11-17)

Tested: `430991e` + `0c79bf4` + `4cc4cd8` (Codex fuel-pile branch) merged with Claude's settings commit. Build 1.551.
**Not deployed.** Main got only the settings cleanup (`fc0dddc`); the fuel-pile physics waits for the failure below.

## Claude's half (multiplayer / network) - passed on this branch
`netroomstate`, `netrollbackroom` (loss/jitter, blackout + resume), `netrollbackserver` (472 fuel, ghost host,
forced desync repaired), `netroomsix` (six drivers, late inputs, identical hash), `lockstep`, `determinism`,
`netbumperfuel`, `netbumperwire`, `snapshotfuel`, `fuelrubberband`, `airfuel`, `fuelhit`, `fuelsupport`, `pin`.
Unit: `fuelgrid` (Codex's per-pass reference, wake chain) and `fuelphysics` (pair passivity) pass.

## Blocking failure (shared physics, Codex's half)
`tests/intakebounce.mjs` **with Codex's new fixture** (`4cc4cd8`, HP reset, seeded):
- this branch: `FAIL 9995: 17 flying up, 0 above the net, 53/54 held` (5829 passes).
- main `4d4d7e5` with the same new fixture: `PASS`.
So the fixture change is not the cause: the new pair passes launch fuel out of 9995's intake channel at full speed.
(Old fixture on this branch: 5829 29-29 and 9995 67-120 flying up; main passed.)
`feed9995` failed once in the batch and passed on rerun (it was flaky on main earlier too).

## Not run here
Host/joiner moving-pile video measurement, 4-6 real computers, Firefox/Safari.
