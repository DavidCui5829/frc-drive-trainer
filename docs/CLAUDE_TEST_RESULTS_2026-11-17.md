# Claude test results, 2026-11-17 (fuel-pile branch, settings cleanup, chase camera)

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

## Settings cleanup and chase camera (on main, deployed: `fc0dddc`, `5240a33`, `e5afb16`)
Graphics quality presets (Auto/Ultra/High/Medium/Low/Potato) replace the separate graphics switches; technical and
rarely changed switches are fixed at their defaults (one-time `_set2`/`_set3` reset); On-screen panels Minimal/Full.
Chase camera stays at most 0.6 m past an end wall and rises instead of sitting behind the driver stations.
- Passed: `settings`, `lbsettings`, `robotswap` (updated for the new keys), `robotshadows` (asks for Medium), `determinism`,
  `onlineend`, `netrollbackroom`, `netbar`, `chasecam` (new wall case: camera 0.6 m past the wall, 3.9 m up, clear view).
- `mousebinds`: one failure (right click did not register), then passed twice; same intermittent failure seen before.
- `netfill`, `start`: exited 0 without a PASS line (not counted as passes).
- `redesign`: needs a separate server on 127.0.0.1:5829; fails the same way on older builds. Not run.
- Codex's half to note: tests that set a removed option in storage now carry `_set3:1` (15 files) so the one-time reset
  does not override their fixture.

## Cap8 re-test (2026-11-18, `0204587`, capability 8) - Claude's multiplayer half
All passed: `intakebounce` (the earlier blocker), `netroomstate`, `netrollbackroom`, `netrollbackserver`, `netroomsix`,
`lockstep`, `determinism`, `netbumperfuel`, `netbumperwire`, `snapshotfuel`, `fuelrubberband`, `netwatch`, `onlineend`,
`online`, `rbroom` (2 browsers, real connection server, 30 s match: both in rollback, on the clock, identical frames).
Unit: `fuelgrid`, `fuelphysics`, `netrollback`, `netroomdeadline`, `netstate`, `robotroom`.
Merged into main and deployed with Codex's results. Still open: the 9995 feeder jam Codex recorded (also on old main);
4-6 real computers; Firefox/Safari.
