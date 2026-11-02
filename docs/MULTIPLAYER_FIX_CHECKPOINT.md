# Intake, multiplayer and performance work in progress

Production stays on the user's rollback until the affected regressions pass. This checkpoint is not a release.

Requested order: finish intake/CAD shooter boundaries, robot contacts, custom robots online/splitscreen and gameplay
performance; then fix multiplayer fuel rubberbanding; finally change future single-player leaderboard submissions to
own alliance score, without subtracting the opponent. Preserve the existing 2910 hopper dimensions.

The working branch starts at `5eba6d1`. Remote main was observed at `a1531b8` (full rollback of that CAD release).
There is a separate local worktree `work/rollback-v187` with an unpushed restoration/selective-intake rollback; do not
push it or undo the user's production rollback. The Vercel rollback flag may require an explicit promotion when a
fully tested fixed release is eventually deployed.

Implemented but still under integration testing:

- `robot_contacts.js`: SAT/clipped contacts, separate thin hopper walls, height-aware field contacts and kinematic
  client prediction. Node tests and browser `contactflow` pass: no stationary fling, rotated contacts, pushing,
  folded intake with extended hopper, snapshot pushout, and client contact without moving the remote robot.
- `robot_room.js` / `robot_room_browser.js`: private content-addressed model transfer over existing reliable peers,
  bounded chunks and decode-ready acknowledgments, all four robot pickers and custom drive bases, bounded private
  browser cache for replays. Core Node and browser `custommulti` pass using an ordered mock connection between isolated
  browser contexts; live school networking has not been tested. No new paid service or public draft upload.
- `robot_interior.js`: local CAD surface distance fields, compressed into new built models, plus local migration of
  existing draft/community GLBs. Shooter, hopper and mechanism geometry participate in held-fuel contacts. Solid
  surface/codec tests pass. Actual 2910 test initially failed intake (0 held): its CAD front wall blocks the functional
  intake opening. A narrow fuel entry port and dynamic roller handoff are being tested; do not declare this fixed yet.
- Shared intake baseline reproduces early jams at 19/61 (5829) and 13/54 (9995). FIFO/finite roller force and storage
  conveyor improvements fill 5829 but the original fixed endpoint still jams 9995. A dynamic entry collar is now under
  test. Intake remains an explicit blocker: do not weaken conservation, spacing or continuous-travel assertions.
- Exact-order sparse fuel contact grid and cached hood/intake outlines preserve numerical results. Sixty dense-grid
  equivalence cases pass. Frozen seeded browser A/B states match exactly, including all fuel and driver states.
  Sampled median CPU per simulated second: single 132.6 to 109.9 ms, six drivers 262.9 to 245.0 ms. Samples are noisy;
  these are local CPU results, not guaranteed frame rates. Private profile caches are pruned before JSON cloning.

Latest validation (2026-11-02):

- Shared sustained intake now reaches 60/61 (5829) and 52/54 (9995), with all captured fuel conserved and travel
  bounded to 1 cm per 4 ms guide step. The rollers transmit contact force and fuel can slide around a pile instead
  of freezing every axis. Handoff checks the receiving walls/ceiling before changing ownership. Storage conveyors
  run while intaking; feeder routing remains specific to shooting.
- Imported intake plates retain CAD contact and now provide load-limited roller friction. The cached actual 2910
  reaches 48 held plus five on the intake, without changing its hopper dimensions. Its non-port CAD surfaces retain
  over 7 cm of fuel-centre clearance. This is a sustained stationary intake check, not proof of filling every CAD
  configuration to its advertised capacity. Editable hopper floor/roof planes remain authoritative; vertical CAD
  hopper walls and the fixed shooter remain solid. Only the deployed functional intake aperture is open.
- CAD preloads search free space rather than spawning inside shooter plates. The twin-turret fixture now models a
  hollow hopper, since its former solid box deliberately had no usable CAD interior. Both turrets shoot all 16 fuel.
- Browser tests pass: `intakeflow`, `fueltransfer`, fresh actual `importinterior`, `robot2910` (338,339 triangles,
  3.17 MB, preview 82 calls, build maximum UI timer gap 751 ms), `robotedit`, `robotmulti`, `feed9995` (324/324 shot),
  `hopshoot`, `intk`, `contactflow`, `custommulti`, `snapshotfuel`. Node core tests listed above pass again.
- Fuel rubberbanding reproduced with variable 120–250 ms latency compensation: the old renderer overshot a host
  collision by 1.35 m and reversed by 0.90 m in a rendered step. Fuel now interpolates buffered host snapshots,
  without robot latency extrapolation. Its collision test reports zero overshoot and maximum step 3.5 cm. Fast-flight,
  ownership changes, replay seeking and slow-fuel jitter regressions pass. Host physics/scoring is unchanged.

Local artifacts and detailed logs remain under `work/multiplayer/` (not committed). Live school/PeerJS networking
remains unverified in this restricted environment. Leaderboard scoring is next and must be implemented last.
