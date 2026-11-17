# Rollback implementation handoff — 2026-11-17

> **Validated and merged by Claude (2026-11-17):** results, the replay-slowdown fix and what remains untested are in
> [NETCODE_REWRITE.md](NETCODE_REWRITE.md) ("Claude validation of codex/rollback-state-performance"). Text below is Codex's.

**Implementation only: NOT gameplay, browser, network, or performance validated. The owner explicitly assigned testing to Claude.** Codex ran build and syntax checks only. Older hot-path receipts do not validate these new changes.

Branch: `codex/rollback-state-performance`, based on `codex/rollback-hotpath` at `1d08627` (includes main `0628ce0`). GitHub only: no main merge/push or Vercel/Cloudflare deployment. Commits use `[CI Skip]`; both Vercel configurations disable this branch. Rollback remains opt-in; normal snapshots remain the default. No paid services or reduced physics steps/contact samples were introduced.

## Implemented

| Commit | Change |
| --- | --- |
| `68eeecf` | Exclusive snapshot arenas and scheduler release ownership. History, published states and presentation pins prevent recycling a graph still in use. |
| `4d72b0b` | Full mutable-state capture/restore reuse; copy Matrix4 and Map keys; use robot-local CAD matrices. Query is `rest * inverse(local)` (`invert().premultiply(rest)`). |
| `1878ca1` | Canonical external references for immutable imported geometry; checkpoint envelope v2 and rollback capability 4. Missing assets reject explicitly. |
| `8cec28b` | Private robot wire IDs, net/base capacity normalization, per-driver mutable profiles, canonical stowed geometry preparation, cooperative task yielding. |
| `9e500f9` | Authority revisions, deferred ACKs, safe recovery frames, timeout/desync fallback, roster lifecycle handling, published-state pins, data-only referee display state. Airborne fuel survives driver departure. |
| `ac7474d` | Compare normalized shared private profiles while retaining runtime physical checks. |
| `914a52a` | Reuse terrain/hopper-net scratch buffers and same-point contact normals. Reset scratch inputs; preserve contact samples and substeps. |
| `6275c1a` | Direct context saves and cached room ordering instead of repeated temporary objects/sorts. |
| `2f602cf` | Shared geometry identity independent of each page's incidental object allocation/sharing. |
| `8ba9ba5` | Restore fuel lists, grid buffers, hub map and balls array while preserving live aliases. Stage entries before clearing live containers. |

`src/net_snapshot.js` is included by `build.py`. Each checkpoint owns an exclusive arena; restore uses another arena. `R.snapshotArenas`, `R.snapshotReuses`, arena counters and scheduler `stats.released` support allocation measurements.

Immutable assets are rebound per prepared room. Raw physical geometry/configuration is fingerprinted at preparation rather than copied into every checkpoint. Cameras/connections are excluded from dynamic state. `REF.show` stores driver IDs and small records; names resolve in presentation.

Recovery carries a host revision. Clients defer ACKs until the reliable neutral correction for that revision arrives. Safe checkpoint selection accounts for dirty/partial replay. Missing recovery after 8 seconds or repeated genuine checksum divergence falls back visibly to normal host snapshots. Capability 4 prevents mixed rollback codecs; older pages should negotiate normal snapshot mode.

## Checks completed by Codex

- Final `python3 build.py`: passed.
- `node --check` on all six generated inline scripts and edited standalone JS modules: passed.
- `git diff --check`: passed during implementation.
- **No unit suites, browser/gameplay tests, live rooms or benchmarks run. No measured six-player speedup or determinism claim.**

## Claude's validation targets

1. **Ownership/aliasing:** old/present/pinned graphs across overwrite, trim, partial replay and reset must remain immutable while retired arenas reuse storage. Check cycles, fuel Map keys, Matrix4 copies, grid/list/hub/root aliases and long-running memory bounds. Distinct typed views sharing a backing buffer have no new alias guarantee; inspect actual state usage before extending that contract.
2. **Codec/protocol:** v2 round trips, unknown external IDs, size limits, cap4 and older-cap fallback. Update malformed-node test fixtures from v1 to v2 so they test node validation; retain explicit v1 rejection.
3. **Six drivers:** mixed robots, 456 fuel, delayed/changing inputs and long runs. Measure frame/replay p50/p95, allocations, retained arenas and heap against warmed main. Earlier 90–180 ms replay ticks identify the problem; they do not prove this pass fixed it.
4. **Imports:** 2910/1706/private draft IDs; same robot with different nets; capacity not expanded twice; extended host vs stowed joiner at boot; equal physical fingerprints despite different object sharing.
5. **Recovery:** fast ACK before reliable override, dirty checkpoints, partial rewinds, revision gaps, long blackout, repeated epochs, stale messages, timeout and repeated checksum fallback. Verify inputs and one-time effects.
6. **Lifecycle:** join/leave/robot replacement during preparation/replay, spectators and safe confirmed rebootstrap. Airborne fuel survives departure, launch recapture immunity/fouls remain correct, departed CAD graphs are not retained.
7. **Gameplay/presentation:** pin count/names, full matches/results/replays/audio/effects exactly once; cached draw graphs remain stable during replay. Trench/intake/hopper/terrain and CAD contacts stay invariant under field position, heading and camera changes.
8. **Engines/hardware:** Chromium, Firefox, Safari and real laptops. Cross-engine deterministic math remains unproven; recovery fallback is not proof of determinism.

## Remaining limits

No physics-worker migration or deterministic transcendental shim was implemented. No sleeping/physics-rate reduction was used to hide replay cost. Full six-driver real-time operation is **unverified**. Keep rollback opt-in pending Claude's results. These are implemented fixes requiring review/testing, not a production-readiness certificate.
