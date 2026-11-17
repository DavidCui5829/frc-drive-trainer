@CLAUDE.md
@README.md

# Owner delivery instructions

- Work from current main and preserve newer gameplay changes.
- The owner asked (2026-11-17) for the rollback work to be merged into main and deployed; the standing
  CLAUDE.md rule applies again: test, then commit, push and deploy every change.
- No added hosting/service costs or removed gameplay features.
- Keep `docs/NETCODE_REWRITE.md` and the task handoff current, including test results
  and what remains unverified. Follow `docs/DEVELOPMENT_STANDARDS.md`.

## Current optimization branch

For `codex/rollback-hotpath`, follow the owner's GitHub-only instruction from this conversation:
commit and push this separate branch, with `[CI Skip]` messages. Do not merge/push main or
deploy/promote Vercel or Cloudflare. Preserve current main gameplay and Claude's resume fix.
