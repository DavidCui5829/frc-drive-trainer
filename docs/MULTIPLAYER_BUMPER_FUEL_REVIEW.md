# Multiplayer moving-bumper fuel contact — November 6, 2026

Base: main9b142f1, preserving the approved UI and recent physics/network fixes. Owner reports fuel sinking into a moving bumper before coming back out online. Authorized scope is a targeted fix and the standing direct-main Vercel/Cloudflare release; no new service/cost or feature reduction.

## Confirmed root cause and fix

The client predicts its own drivetrain immediately while loose fuel is interpolated from delayed server snapshots. The previous synchronized remote-robot/fuel timeline did not account for the driver's own predicted bumper. The real `netDraw` browser regression reproduced32.5–33.5cm of overlap at four headings with a32cm local lead. A nearest-face pushout alone can expel that delayed ball through the back after the predicted bumper passes its centre.

The snapshot renderer now records the local robot's buffered reference pose, carries contact along the same actual bumper face, and resolves positional contacts against displayed bumpers and existing field solids. A bounded local pair relaxation prevents a row of delayed balls stacking at one point on the bumper. Offsets settle back onto the host samples, reset across ownership/discontinuities/seeks and are not predicted on stale (>250ms) latest packets. Only low loose fuel is adjusted; held fuel, shots/flight, scoring and intake ownership stay host-owned. A wall-pinned ball can hold the local predicted bumper off positionally, with no speculative friction, impulse or spin. Prediction history records those positional contact corrections.

Host drivetrain, bumper geometry/material coefficients, fuel momentum/flight/hopper/intake simulation, snapshot packets, server relay, controls and all UI modules remain unchanged. Strict reversible source gate is now based on9b142f1 and allows only these reviewed client contact hunks; the previous UI fixture is retained as historical evidence. Tests assert host sample buffers and distant flight are unchanged.

## Verification

17 distinct targeted suites pass (some were re-run after candidate fixes):

1. `netbumperfuel.test.mjs`: pre-ack approaches, rotated faces/corners, respawn separation, clearance/flight, release/ownership reset, wall-pinned contacts and open/wall-backed3-ball rows. Positional contacts do not modify velocity/spin.
2. `multiplayer-scope.mjs`: three exact reversible client-contact hunks against9b142f1;83 existing source/server modules unchanged; mutation controls reject unrelated edits.
3. `fuelphysics.test.mjs`: energy, gravity, bounces, momentum, raised-body contacts.
4. `snapshotphysics.test.mjs`: authoritative floor, flight, intake, held/feed and hub coordinates.
5. `netcontacts.test.mjs`: host-only momentum and bounded robot contact proxies.
6. `netinterpolation.test.mjs`: bounded curves, loss-aware delay, cache reuse.
7. `netinputbuffer.test.mjs`: bounded scheduling, neutral and reordered controls.
8. `hopperphysics.test.mjs`: packing, gravity, wall and passive grip.
9. `intakephysics.test.mjs`: inertial forces, blocked-inlet continuity, ownership.
10. `drivephysics.test.mjs`: load/current/braking/rest invariants.
11. `netbumperfuel.mjs`: actual built renderer, four headings, unchanged snapshot buffers/distant flight; respawn leaves unrelated fuel exactly at its host sample (10.02m in the fixture).
12. `netinteractions.mjs`: shared timeline, ownership, score visibility, stop curves, historical corrections and respawns.
13. `snapshotfuel.mjs`: noisy snapshots, held coordinates, fast flight, catches and replay seek.
14. `netstable.mjs`: real protocol/codec with emulated loss, jitter and reordering;214 accepted fuel snapshots exactly match the host, neutral input and reconnect cleanup pass. Final sampled remote frozen fraction0, original limit12%.
15. `netcollisions.mjs`: straight/offset pushing and opposing drivers; original contact-motion, spin and convergence limits pass.
16. `netbumperwire.mjs`: two isolated clients with real host physics and snapshot codec under loss/jitter push3 fuel into a wall, then stop. Final controlled run: free-motion bumper penetration below1e-15m, pinned penetration3cm (the existing foam allowance), minimum displayed fuel separation0.1374m, largest fuel movement0.0695m per60Hz interval, final local/host position difference0.014m and fuel differences under8cm. These are fixture results, not universal network guarantees.
17. `serverroom.mjs --ws-only`: actual dedicated server and local WebSocket transport,456 fuel, failed-first-route recovery, movement, leader-only match start, leadership handoff and empty-room reset all pass. External native PeerJS fallback is excluded.

New tests are included in the standard runner. Browser suites run serially. The final build is checked against the tested artifact outside version/build metadata before release.

### Failed candidates and performance

The initial actual renderer test fails with0.325–0.335m overlap; the fixed controlled case passes with residual below1e-15m. A naive first row correction bunched fuel at a wall. The final solver propagates blocked contacts through the row, uses the existing3cm bumper foam allowance, and converges adaptively instead of treating compressed fuel as coincident points. The new wire fixture distinguishes free movement from the existing pinned-foam allowance; its free-motion bound is15mm, pinned bound45mm including quantization.

An early network candidate missed the existing frozen-motion threshold (18.05%, limit12%); unchanged main passed. Optimizations add broadphase rejection before trigonometry, share the decay factor per frame, avoid unnecessary terrain lookups and end settled pair passes early. The optimized build passes the original smoothness limit with sampled frozen fraction0. Logs retain the initial failures. These observations do not establish a universal causal latency/FPS improvement.

Latest numerical CPU fixture:100,000 standalone contact samples193.0ms, compared with306.6ms for the initial candidate. It is local CPU time, not rendered FPS, and does not replace the two-player/room checks. Arrays/field-point storage are reused, and work runs on clients only; there is no added server packet or paid service.

## Release handoff and limits

Runtime change: `src/sim_src.html` client presentation only. Test additions: netbumperfuel numeric/browser, netbumperwire, strict scope fixture and standard-runner entries. Driver notes: `src/changelog.json`. All UI source, host physics, mechanism code, packet format and dedicated relay are preserved.

The source commit/build and provider verification are recorded in `work/bumper-fuel-2026-11-06/production-release-state.json` and `RELEASE.md`. Include that folder with this committed review when transferring to another AI. A push to main invokes existing Cloudflare deployment; the matching static artifact is deployed to existing Vercel production. No preview or extra approval is needed under the owner's standing instruction.

Real school-browser/physical-controller behavior and native external PeerJS routes remain unverified. Direct Cloudflare HTTP probes are blocked by this environment; exact-commit provider checks are used, alongside the Vercel canonical version. No test writes real public room or score data. The local fuel prediction is intentionally bounded to fresh packets; a prolonged stalled connection still needs recovery from authoritative snapshots.
