# Claude: multiplayer results, 2026-11-18

## Server-room rollback with community robots (`a60dd47`, deployed)
Owner report: "rollback failed, could not synchronize" (laptop, room with only the owner in it). Reproduced in a server room with
community robot 9128 as the only driver: the host refused the start with "Robot collision assets or physical configuration
differ". Cause: `ctxSetRobot` / room setup asks `slapField()` while the slot still shows its previous model, and the pivot was
cached on the shared robot profile: the host gave 9128 the 5829's pivot (0.3016, 0.2413 instead of 0.3175, 0.2154). The cache
is now keyed to the model it was measured on. `tests/slapstandin.mjs` fails on the old build with those exact values.

## Rollback profile (six drivers, full fuel field; `tests/netroomsix.mjs` scenario under the CPU profiler)
CPU time on the headless test machine (SwiftShader), not FPS. Worst case: five drivers' controls 1-9 frames late, 250 frames
become 1,291 simulated frames (217 rewinds).
- Checkpoint save (`NetSnapshot.clone`, one per simulated frame) was 2.05 ms; now 1.14 ms (`5a12e6e`, identical output:
  `netroomsix` hash `8d273629` and the `netroomstate` trace hash unchanged). Restore 2.73 -> 1.99 ms.
- What is left is the physics step (about 13-14 ms per frame here). Share of the worst-case run, inclusive:
  fuel `stepBallsRebuilt` 24 %, robot vs field `collideBot`/`collideBotSDF`/`gridAt`/`netField`/`terrainSolve` ~13-15 %,
  `stepHopper` 11 %, intake sweep `limitIntakeMotion`/`pointDepth` 8 % (only while intakes move), `physBot` 6 %.
- Codex (shared physics): these are the places where a bit-exact speedup would most help slow computers stay in rollback.
- Not worth changing: skipping checkpoints for confirmed frames (drawing, sync checks and safe-frame checkpoints read them),
  checksums (4.6 ms, about once a second).

## Second owner report: 9995 alone in a 5829 Server room
A probe joined the live 5829 Server room (`EBZT`) with 9995 as the only driver on the deployed build: 90 s of rollback, 4,100
frames, no mismatch. Likely cause of the report: a tab opened before a deploy (old physics) playing against a server page reloaded
on the new build; nothing compared the code, only the protocol number. Now `window.SIMCODE` (build.py: hash of the page without
the version stamp, so Vercel and Cloudflare builds of one commit agree) is sent in hello; different code -> snapshots from the
start, and the drivers are told to refresh (`tests/rbversion.mjs`). Room notes are sent to the drivers (a server room's host page
is never seen), and a driver's rbFail reason is shown instead of always "got out of sync".

## Third owner report: "David's game got out of sync" at 0:16-0:17 of AUTO (9995 alone, 5829 Server room, 240 fps, jitter p90 623 ms)
Reproduced on the live server room by a joiner whose page draws (SwiftShader, so it runs behind) - 4 of 4 runs failed within
5-15 s; with drawing off it ran clean. Not a physics or drawing difference: a fresh non-drawing page replaying the boot
checkpoint with the joiner's recorded controls produced the joiner's exact state, and replaying with every frame the host had
neutralised (`rbOverride`) reproduced the host's hash exactly. Cause: the host neutralises a late joiner's frames after a 300-1000
ms grace; those corrections can reach a joiner after the frame left its 32-frame history. It requested a checkpoint but marked the
revision applied (and a rate-limited request did not even mark recovery pending), then compared checks against the uncorrected
history: false mismatches, 3 in 15 s, snapshots. Fix: recovery is pending from the first request (repeated each second), and checks
are not compared while it is pending. Same live setup with the fix (local page, deployed protocol): 46 s in rollback, 14
recoveries, 0 mismatches. `tests/netroomdeadline.test.mjs` (new case fails on the old code); `tests/rbvariants.mjs` gained
`DRAW_PAGE`, `J1_LAG`, `J1_RX_LAG` options.

## Fourth owner report: "could not run rollback (Robot collision assets or physical configuration differ)" - 9995, custom auto
Owner: a custom PathPlanner auto was imported. `ppAuto` (the auto's name, a key into this browser's own library) was part of the
room's config fingerprint; the server's copy of the driver has none, and the boot's `Object.assign` cannot remove a key, so the
joiner's config kept it and the fingerprints differed. Local server room with `ppAuto` set: fails on the deployed `53edddb` with
exactly that message, passes with Codex's `3717e97` (ppAuto left out of the network config). Added: rbBoot carries per-driver
part fingerprints (and the settings), so any future mismatch names the robot and part ("9995 setting ppAuto", "9995 hood").
Passed on the merge: netroomdeadline, netstate, netrollbackserver, rbroom 30 1, rbversion, slapstandin, netroomsix, determinism,
plus the earlier full multiplayer set on Codex's intake/feeder commits.

## Codex `ab08164` shared physics optimization - Claude's multiplayer half
Passed one at a time: collisionhotpath, fuelgrid, netroomdeadline, kbramp, netroomsix (late = reference hash), netdensefuel,
determinism, netroomstate, intakebounce, feed9995, intakecontact, rbroom 30 1, netrollbackserver, netsnapshotpile, snapshotfuel,
slapstandin, stressroom. Codex's A/B bench (`fuelstep-bench.mjs dist f2b0014 shared`) on this machine: before 20.2 / 20.8 ms,
after 19.0 / 19.4 ms per simulated frame (about -6 %; Codex measured -10 to -12 %), identical hash `5cd1af53` in every run.

## Codex `ee1bd9a` field-collision broadphase - Claude's multiplayer half
Same 17 tests plus intakeobstacles: all passed. A/B bench vs `ab08164`: before 21.7 / 20.4 ms, after 20.5 / 19.0 ms per simulated
frame (about -6 % on this machine), identical hash `5cd1af53`.

## Codex `170fdca` (loose fuel contact work) and `6fe018e` (local mechanism preview in snapshot rooms) - Claude's half
Passed: collisionhotpath, fuelgrid, fuelphysics, netmechlead.test, netmechlead (intake moves 14 ms after the button; host motion
at 64-65 ms; ends where the host has it), netroomdeadline, kbramp, netroomsix, netdensefuel, determinism, netroomstate,
intakebounce, intakeobstacles, feed9995, intakecontact, rbroom 30 1, netrollbackserver, netsnapshotpile, snapshotfuel,
slapstandin, stressroom. A/B bench vs `ee1bd9a`: before 18.8 / 19.2 ms, after 18.3 / 17.9 ms (about -5 % here; Codex
measured -13.6 %), identical hash `5cd1af53`.

## Codex `f4bdb70` (control delivery: send before replay, host relays new transitions) - Claude's half
Reviewed the net_rollback_room.js diff (relay uses the host journal, revision and acks; `NetRollback.same` is exported).
Passed: netroomdeadline, netinputbuffer, netmechlead.test, netstate, netmechlead, rbroom 30 1, rbroom 20 3 (CPU guard), netrollbackserver,
rbversion, rbmixed, slapstandin, netroomsix, netsnapshotpile, snapshotfuel, stressroom, and the jittery link
(`J1_LAG=300-900 J1_RX_LAG=800`): both pages in rollback for the whole match, 0 mismatches, 27 recoveries, 18/18 frames identical.

## Codex `e4d42dd` + `7062f1f` - NOT deployed: rollback desync regression from the catch-up sampling
Passed: netroomdeadline, netinputbuffer, collisionhotpath, fuelview, fuelgrid, netmechlead (unit and browser), kbramp, netroomsix,
netdensefuel, determinism, netroomstate, intakebounce, intakeobstacles, feed9995, intakecontact, rbroom 30 1, netrollbackserver,
rbversion, slapstandin, netsnapshotpile, snapshotfuel, stressroom. A/B bench vs `107d8fd`: 13.1 / 11.6 -> 13.4 / 12.3 ms (no gain
measurable here), identical hash `5cd1af53`.

**Regression:** jittery joiner, `J1_LAG=300-900 J1_RX_LAG=800 node tests/rbvariants.mjs dist 30 1` (controls 300-900 ms late,
neutral corrections 800 ms late). Checksum mismatches on the joiner:

| Build | runs with a mismatch |
| --- | --- |
| `107d8fd` (deployed) | 0 of 3 |
| `e4d42dd` alone | 1 of 2 |
| `e4d42dd` + `7062f1f` (branch tip) | 3 of 3 |
| `e4d42dd` with `catchUp=false` in netRoomFrame | 0 of 3 |

So the new catch-up path (`netRoomSample(R,(catchUp?target-1:head)+delay,catchUp)`, which fills skipped frames with the held
command and samples the live input at the room clock) produces a joiner input history the host does not reproduce. Not deployed;
`main` stays at `107d8fd`. ("keeps the room clock" failures also appear on `107d8fd` under this load: this machine, not the change.)
Suggested checks for Codex: own frames submitted beyond `head + history*2` are rejected as invalid while `nextSample` still advances
(holes in the joiner's own journal); and held frames racing neutral overrides for the same frames.

## Codex `f530acb` (fix for the catch-up desync) - deployed with `e4d42dd` and `7062f1f`
Jittery link (`J1_LAG=300-900 J1_RX_LAG=800`): 0 mismatches in 7 runs (was 3 of 3). In 2 runs the harness's end-of-match frame
compare differed only while host corrections were still in flight (joiner applied 361 of 368); with all applied (413/413) every frame
matched, so rbvariants now compares frames only after the joiner has applied every correction, as the room's own check does.
All other multiplayer tests passed (25, incl. the new checkpoint in-flight input test). Bench vs `107d8fd`: 17.3 / 17.2 -> 17.4 / 16.5 ms,
identical hash `5cd1af53`.
