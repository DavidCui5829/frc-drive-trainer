# Multiplayer interactions — 2026-11-05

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

## Findings and intended targeted changes (not yet implemented)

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
