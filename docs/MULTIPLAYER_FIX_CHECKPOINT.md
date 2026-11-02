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

Latest integration logs are under `work/multiplayer/` (not committed). Active checks include `intakeflow-second.log`,
`importinterior-second.log`, `fueltransfer-second.log`, and `importimprovements-second.log`. Review explicit exit codes
and assertions. `importinterior.mjs` checks the actual two 2910 exports, unchanged bounds, model budgets, sustained intake
and CAD clearance. Fuel rubberbanding and leaderboard score changes are still queued and have not been implemented.
