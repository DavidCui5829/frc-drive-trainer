# Netcode rewrite: rollback (started 2026-11-16)

The owner asked for FRS-style netcode. Today one browser (the host) runs the match and everyone else sees a delayed copy with
prediction on top (`docs/ONLINE_MULTIPLAYER.md`). FRS runs the same simulation on every computer and sends only controls; a
late control makes that computer rewind a few frames and re-run them. This file is the plan and the record of what is done.
The current mode stays the default until the new one is measured better; the new one arrives behind a setting.

## What rollback needs, and where we are

| Need | State |
| --- | --- |
| The whole match state can be saved and restored exactly | **Done (stage 1), single player.** `simSave()` / `simLoad()` |
| Same state + same controls = same result, bit for bit, on one computer | **Done (stage 1).** `tests/determinism.mjs` |
| The same on two different computers (browsers, CPUs) | Not yet. Risk: `Math.sin/cos/atan2/exp/pow/hypot` may differ in the last bit between engines (FRS ships its own math for this). Stage 3 |
| Every lazily built table exists before the match starts | Not yet. Found in stage 1: the first shot of a page builds shot tables, and a run before and after that differ. Stage 2 |
| Re-running N frames fits in one frame | Measured, stage 1: 5 s of match with 456 fuel takes 1.04 s here (no GPU), so 100 ms of rewind costs ~21 ms. Too slow for the full field every frame: stage 4 limits what is re-run |
| Late-input rewind: predict, load, re-run | **Done (stage 2), one page.** `tests/lockstep.mjs` |
| Controls relayed with a frame number; input delay; same start on every page | Stage 2, to do |
| Desync detection (state checksums) and recovery (resend state) | Stage 3 |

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

## Stage 3: fuel, checksums, different computers

- Fuel inside the rollback. Re-run budget: only awake fuel near robots, the rest held (it is asleep and does not change).
- A state checksum every second; on a mismatch the host's state is sent and loaded (never a silent desync).
- Deterministic math: replace the transcendental functions used by the simulation with fixed implementations if two different
  browsers disagree (to be measured first: Chrome on two CPUs, then Firefox / Safari).

## Stage 4: make it the default

- Measure against the current mode with the existing probes (drawn error, fuel jerk, input-to-motion delay) and in real rooms.
- Server rooms: the dedicated host becomes a relay and referee of record.
