# Full regression run, 2026-11-22 (Claude)

Base: `main` at `7974a65` plus branch `claude/monetization-readiness` (delete account, licenses page, monetization
readiness audit, three test fixes). Fresh cloud container, Chromium 157 (SwiftShader).

## Environment first

The first run failed 168 of 218 entries with `ERR_MODULE_NOT_FOUND`: the container had no `node_modules`, and ES module
imports do not see the globally installed Playwright. Fix (not committed; saved as the environment's setup script):

- `npm ci --ignore-scripts` in the repository root, `cf/` and `server/`;
- `node_modules/playwright` and `playwright-core` (root and `server/`) linked to the container's preinstalled Playwright
  (`/opt/node-tools/node_modules`, 1.63) so the installed browser is used, instead of downloading the pinned 1.56 build.

## Second run: 218 entries, 212 passed, 6 flagged

| Test | Cause | Action | Re-run |
| --- | --- | --- | --- |
| `netrollbackserver`, `roomrules` | Ran before `server/` dependencies were installed (`SKIP: run npm install in server/ first`) | Installed | PASS, PASS |
| `rbmixed`, `rbversion` | `rbvariants.mjs` snapshot-expectation branch printed PASS without the runner's `ERRORS` line | Branch now reports and requires no page errors | PASS, PASS |
| `serverroom` | Looked for a separate `netStats` setting; since 2026-11-17 Performance stats also turns on the connection stats (the stats themselves passed) | Checks for `perfStats` | PASS |
| `aimhold` | Rolling phase (drive +x from 2,2) ended on the bump since the motor/gearing drive model (~4 m/s in 1 s); the rebound made "no hold while rolling" depend on the bounce. Failing since mid-November, old builds too | Rolls along the alliance wall on open floor: 4.77 m/s, no hold while moving, held once stopped | PASS |

The imported-robot section at the end (build with imported 9995/5829 profiles, shoot, intake) passed.

## New and changed checks (all pass on the final build)

- `tests/licenses.mjs`: What's new → Licenses opens the full notices on the deployed build and the single-file build.
- `tests/auth-server.mjs`: account deletion (POST only, same origin, signed in; every account row removed, other
  accounts untouched; the next sign-in starts a new account).
- `tests/account-ui.mjs`: Delete account asks first, Cancel sends nothing, Delete sends a same-origin POST, the dialog
  shows sign-in again (exit 0; not part of `run_all.sh`).
- Also re-run on the final build: `broadcast-home` PASS, `menu-cleanup-review` INTEGRATION PASS (exit 0), `drawcalls`
  PASS (258 draw calls, 433,733 triangles).

## Performance

No per-frame code changed. The deployed page grew 2,640 bytes (1,913,908 → 1,916,548; 680,987 gzipped); the 29 KB
notices file loads only when Licenses is clicked.
