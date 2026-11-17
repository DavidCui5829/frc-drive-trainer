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

On `codex/multiplayer-fuel-piles`, follow the owner's session instructions: implement fixes and leave
gameplay/browser/performance testing to Claude. Build/syntax checks only. Commit/push this separate
GitHub branch with `[CI Skip]`; do not merge main or deploy Vercel/Cloudflare. Preserve Claude's latest
main fixes and record implementation, unverified behavior and validation targets in the handoff.

