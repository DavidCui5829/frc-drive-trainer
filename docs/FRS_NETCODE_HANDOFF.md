# FRS netcode integration — 2026-11-16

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
