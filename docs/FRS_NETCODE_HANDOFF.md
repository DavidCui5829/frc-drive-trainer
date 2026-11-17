# FRS netcode integration — 2026-11-16

**Superseded by the [2026-11-17 Claude checkpoint](CLAUDE_NETCODE_HANDOFF_2026-11-17.md).**
That file records the original rollback implementation, blocky shadows, actual passing
receipts, remaining verification and the owner's GitHub-only/no-deployment instruction.

Branch: `codex/frs-netcode-integration`. Base: `b4022ed` (latest main when started).
Delivery: GitHub only; no site deployment or main merge.

The uploaded `rebuilt-frsim-com.zip` is a downloaded Next/Turbopack client, not the
original source tree. Read it statically; do not execute its code or analytics.
Its worker loader references additional chunks and the rollback engine is absent.
Claude's `docs/FRS_REVIEW.md` describes an earlier, fuller static review.

Main already has Claude's stage 1 `simSave` / `simLoad`, optional other-robot
rollback and own-robot visual correction, plus recent prediction, spectator,
fuel-contact and rendering improvements. Preserve these.

Current work: recover numbered input history under loss/reordering; extend exact
state restoration to room contexts and live fuel ownership; use a saved simulation
random stream; test real room physics replay rather than just pose extrapolation.
Do not describe the snapshot-based online path as full FRS input-only rollback.

Validation and remaining work will be recorded below before the branch is pushed.

## Follow-up direction from owner

The owner has no additional FRS repository. Reconstruct missing pieces from visible
interfaces and published architecture. Do not wait for its WASM. An independent
implementation is underway, with full-room rollback off by default:

- `src/net_rollback.js`: fixed frame scheduler, bounded prediction/history/work,
  late-input replay, atomic presentation while replay yields. Numeric test passes.
- `src/net_state.js`: bounded, alias-preserving checkpoint graph codec and checksum;
  typed arrays, maps/sets and IEEE special values. Numeric test passes.
- `src/net_rollback_room.js`: room transport/startup, original 80 physics substeps
  per 20 ms frame, input redundancy/acks, delayed side effects, state checks/recovery,
  background ticking. **Integration test is in progress. Do not call it verified.**
- Added a full-room option for hosts/server-room leaders. PathPlanner runs currently
  retain existing snapshot mode: its separate execution state needs checkpointing.
- No runtime mode was deployed or published to main.

Current verification: all 48 numeric/API checks from the existing runner eventually
passed after installing existing `cf/` dependencies and repairing an already stale
protocol-constant extraction in `snapshotphysics.test.mjs`. Initial failures are
kept in `work/units.json`, reruns in `work/units-retry.json`. Existing network checks
passed: bumper/fuel wire loss+jitter, driving sync (130 ms RTT + 350 ms stall),
spectators, shared fuel/robot timeline, and exact room state (two independent pages,
16 shots). The pushing test's original sample used `performance.now()` *after*
variable frame work to normalize motion and falsely reported >8 cm/60 Hz from a
2 cm step. Sampling the actual requestAnimationFrame clock fixes the measurement;
the corrected test passes without changing its motion/spin/convergence bounds.

Vercel configs block this branch's automatic deployment. Use a `[CI Skip]` prefix on
the final push commit to omit Cloudflare Pages builds too. Main and other branches
retain their current deployment behavior.
