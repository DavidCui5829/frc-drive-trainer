@CLAUDE.md
@README.md

# Owner delivery instructions

- Work from current main and preserve newer gameplay changes.
- The owner asked (2026-11-17) for the rollback work to be merged into main and deployed; the standing
  CLAUDE.md rule applies again: test, then commit, push and deploy every change.
- No added hosting/service costs or removed gameplay features.
- Keep `docs/NETCODE_REWRITE.md` and the task handoff current, including test results
  and what remains unverified. Follow `docs/DEVELOPMENT_STANDARDS.md`.

## Current fuel-pile pass

On `codex/multiplayer-fuel-piles`, the owner's latest instruction assigns testing half to Codex and half
to Claude, superseding the earlier implementation-only instruction. Codex owns shared physics and
single-player gameplay checks; Claude owns multiplayer, recovery and multi-device performance. Record
the exact split/results in the handoff. Commit/push this separate GitHub branch with `[CI Skip]`; do not
merge main or deploy Vercel/Cloudflare. Preserve Claude's latest main fixes and distinguish passed checks
from unverified behavior. Run browser suites serially.

