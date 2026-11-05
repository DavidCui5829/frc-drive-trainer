> **Production authorization:** the owner now requires direct deployment to the main Vercel and Cloudflare sites
> after testing, with no further previews. The previous preview gate is superseded. The tested multiplayer update
> is being released from this branch to `main`; production details will be recorded after verification.

# Multiplayer interactions — 2026-11-05

## Historical preview release status (superseded by production authorization below)

- **Preview READY and verified:** https://drive-trainer-5829-multiplayer-review.vercel.app/
- Deployment `dpl_wvqctcBXaHFkssFuiXYh49pFwrv1`, target **preview** (`null`), build **`5b11d9161f31`**, app **1.310**.
- Deployed source **`54bcce345e8c99f02dbc640930804a713de5389c`**, branch **`codex/multiplayer-interactions`**.
- Unique URL: https://drive-trainer-5829-osm3ofwec-davidcuizhh1-2945s-projects.vercel.app/
- Verified live alias `/version.json` HTTP 200 and matching build; fetched live HTML HTTP 200 with the new timing
  and world-handoff helpers. The deployment contains 27 normal application files; no old CAD preview fixtures.
- Final focused tests (`netinteractions`, `contactflow`, `netstable`) pass after the respawn/contact-speed edge fixes.
  Latest stress: 421 frames, **0 frozen**, max step **1.34 cm**, **46 dropped packets**, **218 exact fuel snapshots**.
- Code/changelog/tests committed and pushed. A later handoff-only commit records these deployment details; it does
  not change the deployed simulation. Full test/benchmark details and environmental limits are below.
- **Production unchanged:** deployment `dpl_A2EqheTZaFQkB8YEcWVQheTvKuDQ` still owns drive-trainer-5829.vercel.app;
  main was `7908182` at preview verification. The owner subsequently authorized direct production deployment.


## Active request

Owner: review the changes made by others while this agent was off, then optimize smooth and accurate robot–robot
and robot–fuel multiplayer interactions. Preserve features/graphics and add no hosting/service costs. Save work
and keep handoff notes. Do not resume the stale Nov 2 CAD release over newer work.

## Starting point / review

- Fresh `origin/main`: `7908182` (Nov 5), 115 commits beyond the old `2dab2b9` baseline.
- New work branch: `codex/multiplayer-interactions`, based exactly on `7908182`; clean tracked checkout.
- Old work remains saved on `codex/intake-plane-preview` (`33b872b`) and fixture preview branch (`98f77c7`).
- Read current CLAUDE.md, DEVELOPMENT_STANDARDS.md, HANDOFF.md, ONLINE_MULTIPLAYER.md,
  MULTIPLAYER_FIX_CHECKPOINT.md and the current dedicated server code/tests. HANDOFF is dated Nov 3 and some
  deployment/open-item statements are stale. Current git/code take precedence.
- Major newer behavior to preserve: server rooms (`server/dedicated.mjs`, WebSocket framing/ghost slot), control
  changes sent immediately and host jitter buffering, full CAD hopper contacts, flopper nets, stronger intake,
  cooperative team leaderboards and community replay boards, owner-requested removal of heading hold.

## Release validation (latest summary)

- All targeted interaction/codec units pass. Serial browser checks pass for contacts, fuel/owner transitions,
  snapshot jitter, replay seeking/file roundtrip/video/splitscreen, custom draft/community model transfer under
  slow join, continuous intake/conservation, local real WebSocket server rooms, and deterministic loss/jitter.
- Latest completed stress batch: 421 movement frames, **zero frozen frames**, largest step **1.33 cm**,
  **47 dropped fast packets**, all **215 checked fuel snapshots identical to the host**; neutral controls and
  reconnect/cleanup pass. Transport is emulated; this is not native school Wi-Fi/TURN verification.
- Final Chromium collision microbenchmark: **26.7 ms -> 23.5 ms** median (~12% reduction), six compound robots,
  15 pairs, 1200 steps, seven repetitions; maximum pose/velocity difference **8.9e-16**. Warm-up/sample variation
  is in `browser-contact-bench-final.json`. These are collision CPU measurements, not overall game FPS.
- Local WebSocket server check: two drivers, 456 fuel, other client sees 2.07 m movement, match leadership and
  transfer correct, host rate **0.998**. The real WebSocket path and framing are exercised with `TUNNEL=0`.
- Native `refsync.mjs` timed out during page initialization in this environment's proxied browser setup. Its
  end-to-end referee/WebRTC behavior remains unverified here. The native PeerJS fallback in `serverroom.mjs`
  remains asserted in the original test, and is excluded only in the explicitly scoped local-server diagnostic.
- Final edge coverage also checks tilted robot/world handoffs, stale acknowledgment after a hard correction,
  and respawns. Discontinuous remote poses switch at the snapshot boundary with zero kinematic velocity; they
  cannot sweep a collider across the field. Interpolated contact speeds are bounded by the host's reported speed,
  so a position correction cannot launch a touching driver. The final focused rerun passes, including zero velocity from position-only corrections.
- `origin/main` re-fetched and still `7908182`; no newer work overwritten. Production has not been changed.
- Source checkpoints `4878dd4` and `54bcce3` pushed; verified preview details are at the top of this file.

## Initial findings (implemented and validated below)

- `netClientTick` extrapolates remote robots up to 250 ms ahead of their buffered pose. `netDraw` keeps loose fuel on
  the buffered timeline. At contacts the two displays can disagree even though host physics is correct. Goal:
  keep remote robots and free fuel on the same authoritative timeline, preserve immediate local prediction, use
  bounded interpolation for smooth robot motion. Avoid extrapolating through stops/collisions.
- `netDraw` switches to snapshot B's fuel owner immediately even when u<1, so capture/release/disappearance can
  happen before the rendered timestamp. Fix coordinate-frame/ownership transitions coherently; never invent scores,
  duplicate fuel, or mutate authoritative snapshots. Held fuel must still follow its rendered owner.
- `snapBuild` reads free-fuel positions and visibility from GPU instance matrices, rather than simulation objects.
  Decouple snapshots from rendering; this also permits avoiding purely visual transforms for hidden server hosts.
  Need regression for stale/missing ball mesh and all held/feed/intake/hub states, plus replay/codec compatibility.
- CPU review: `RobotContacts.collide` repeats shape transforms/trig for every component pair at 1 kHz. Consider
  cached prepared shapes and exact AABB rejection ahead of SAT, preserving contact order and all physics. Measure
  before/after and verify momentum/energy/contact invariance with existing tests.

## Baselines / environment

- Current baseline build: `python3 build.py` -> `dist/`.
- Running serial baseline tests in exec session 18144: contactflow, then netstable. Logs:
  `work/multiplayer-contact-baseline.log`, `work/multiplayer-network-baseline.log`.
- Original source copies: `work/mp-2026-11-05/{contacts-before.js,sim-before.html}`.
- Browser adapter: `SIM_TEST_NO_DRAW=1 node --import ./work/use-system-chromium.mjs tests/<name>.mjs dist`.
  Always serial browser tests. Chromium `/usr/bin/chromium` is installed. `server/node_modules` is absent; install
  locked server dependencies if needed for local WebSocket end-to-end checks.
- Managed runtime skill/status read Nov 5: connected, network policy enforced, no configured secrets.
  Native WebRTC UDP was blocked in this environment previously; do not bypass browser policy. Deterministic
  protocol and localhost WebSocket tests are useful but not proof of school TURN latency.

## Release

Implementation checkpoint (not deployed): shared buffered robot/fuel timeline, bounded velocity-aware interpolation,
world-space ownership-transition interpolation, timestamp-correct spawn/despawn, simulation-based snapshots,
skipped visual transforms for hidden/server hosts, cached compound contact poses and exact AABB rejection.

Tests so far: `snapshotphysics`, `robotcontacts`, `contactcache`, `fuelview`, browser `netinteractions` and
`contactflow` pass. Current two-page loss/jitter test passes: 156 matching fuel snapshots, 42 dropped fast packets,
413 movement frames, maximum step 9.29 cm, frozen 11.14%. Baseline on latest main failed the same test with a 3.79 m
jump; the test was already documented as unreliable in this environment. Further buffer/packet-gap investigation
is warranted; do not weaken thresholds or claim universal network stability.

Diagnostic contact benchmark (`work/mp-2026-11-05/contact-bench.mjs`), both implementations in matching VM contexts:
six compound robots, all 15 pairs, 1200 steps, median of five: 3634.9 ms before, 493.0 ms after; maximum final
pose/velocity difference 8.9e-16. This is a synthetic CPU/contact workload, not whole-game FPS. Repeat in-browser
before the final performance report. Original sources in `work/mp-2026-11-05/` remain available for comparisons.

`server/node_modules` installed from lockfile using `npm ci --ignore-scripts --cache /tmp/frc-server-npm-cache`.
Added optional `CHROME_PATH` to the server launcher to test with installed system Chromium. Need document it and
run `CHROME_PATH=/usr/bin/chromium ... tests/serverroom.mjs dist` serially after other browser tests.

Remaining: local WebSocket server integration; repeat protocol/buffer checks; replay/ownership, draft/community
regressions; browser CPU measurements; changelog and final docs; build/diff check, commit/push and verified preview.
Production unchanged. Prior conversation requested preview/manual testing before physics release; do not force
push or overwrite main with old fixture branches. Root branch must continue to include all of `7908182`.

## Follow-up implementation / diagnosis

- Added packet-gap-aware buffer sizing, cached until a new snapshot arrives. Buffer growth is capped so it cannot
  move the render clock backward. Own input prediction still runs immediately.
- Bounded slow-fuel smoothing lag to 1 cm while retaining the existing idle-noise filter.
- Found a real reconciliation bug: a fallback position correction left history in its old coordinate frame;
  a later valid input acknowledgment could apply the same multi-metre correction again. Both hard-correction paths
  now restart prediction history. `netinteractions` reproduces the stale-ack case and verifies no second jump.
- The ~3.79 m *remote* jump in the stress test was its intentional setup placement arriving after a fixed sleep.
  The test now waits for that placement to reach the displayed remote before timing continuous motion. Movement
  thresholds remain unchanged. Further diagnostic run: 421 frames, zero interpolation-edge frames or frozen frames,
  max step 1.94 cm; 203 authoritative fuel snapshots identical, 45 fast packets dropped. Other timing-sensitive
  runs failed the frozen-frame threshold; keep those logs and do not claim universal network stability.
- Actual local WebSocket server test passed: two players, 456 fuel, movement seen by the other player (2.06 m),
  leader-only match start, leadership transfer, host simulation rate 0.999. Native PeerJS fallback was explicitly
  excluded from this diagnostic because of managed ICE policy. The original serverroom test remains intact apart
  from waiting for the remote context before measuring; its native fallback assertion is not weakened.
- Chromium contact microbenchmark before the last manifold-allocation optimization: median 31.4 -> 23.0 ms for
  1200 steps of 6 compound robots/all 15 pairs; final pose/velocity difference 8.9e-16. Use the final rerun in
  `browser-contact-bench-final.json` for the release numbers. This measures collision CPU, not overall FPS.
- Full relevant serial regression batch is running via `work/mp-2026-11-05/run-regressions.py`. It records every
  exit code in `regressions.json` and continues independent checks after a failure. No thresholds are weakened.
- Current implementation also reuses collision manifolds internally; public contact calls still return independent
  results. All momentum/energy/terrain/geometry-edit unit checks pass.
