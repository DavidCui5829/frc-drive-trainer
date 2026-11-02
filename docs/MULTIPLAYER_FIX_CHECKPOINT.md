# Intake, multiplayer and performance validation

The requested order was intake/CAD boundaries, robot contacts, custom robots online/splitscreen and gameplay
performance, then multiplayer fuel rubberbanding, then single-player leaderboard scoring. The original 2910 hopper
bounds are preserved. These changes restore the CAD build and preview improvements from `5eba6d1` alongside the fixes.

- `robot_contacts.js`: clipped SAT contacts, thin hopper walls independent of intake deployment, height-aware field
  contacts and kinematic client prediction. Core and browser contact tests cover rotated overlap, pushing, conservation
  of momentum, stationary contacts, folded intake with extended hopper, snapshot pushout and client contact.
- `robot_room.js` / `robot_room_browser.js`: private content-addressed model transfer over reliable room peers,
  bounded chunks, decode-ready acknowledgments, custom robots in all four pickers, and private replay model caches.
  Core and browser tests pass between isolated contexts using an ordered mock connection. Models are not published
  or uploaded to a new service to play in a room.
- `robot_interior.js`: bounded compressed CAD surface fields for new builds and local migration of existing GLBs.
  Moving mechanisms use the same transforms for rendering and fuel contacts. The editable hopper planes define its
  floor/ceiling, with actual CAD vertical walls and shooter surfaces; the deployed intake has a narrow functional port.
- Sparse occupied-cell fuel broadphase and cached hood/intake outlines preserve exact seeded simulation results.
  Sixty dense-grid equivalence cases pass. Local median CPU per simulated second: single driver 132.6 to 109.9 ms,
  six drivers 262.9 to 245.0 ms. Samples are noisy; these are CPU timings, not guaranteed FPS. No paid service added.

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
remains unverified in this restricted environment. Future solo matches now post their own-alliance total with score revision 3. Both active Worker and legacy Vercel
leaderboard handlers refuse older match revisions; past bests and recordings stay intact. Splitscreen and online
matches remain unranked. Worker score/replay/rank/room integration, atomic-best edge tests and the legacy API tests pass.
The browser check verifies blue, red and zero-score submissions through actual match completion and HTTP requests.

The public `netloss` test could not complete its initial page load in this environment. Local ordered-peer transfer,
client contacts and snapshot rendering are tested; live school network latency remains a deployment verification limit.
