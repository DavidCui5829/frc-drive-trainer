# Codex / Claude verification split

Owner's latest instruction: **split testing half and half**. This supersedes the earlier instruction that Codex perform implementation/build checks only. No merge or deployment is authorized for Codex; continue GitHub-only `[CI Skip]` commits on `codex/multiplayer-fuel-piles`.

Testing target: branch fuel-contact changes atop Claude main `4d4d7e5`, production source through `432cbc9`. Do not test only old main and report that as validating this branch.

| Owner | Assigned work |
| --- | --- |
| Codex | Shared-physics numerical checks; wake-chain/final-grid regressions; drive/coast; intake/hopper/shot/feed cycles; fuel/robot/field contacts; trench; single-player modes, match/reset/results, control/settings, score-view eligibility/replays; local CAD import checks. |
| Claude | Rollback codec/state ownership/determinism/recovery; live browser/server rooms and snapshots; loss/jitter/blackout/rejoin/roster changes/spectators; remote community robot rooms; host/joiner moving-pile visual regression; 4–6 player performance, Firefox/Safari and real laptops. Also remaining backend/UI/import tests outside Codex's recorded inventory. |

The split is by systems and workload, not a claim that identical numbers of tests cost the same. Claude's live multi-browser/performance cases are heavier. **Claude has not been launched or notified by a tool from this session**; this file is the GitHub handoff, not proof that his half is running.

## Codex's inventory and execution

Reproducible inventory: [run_codex_gameplay_half.sh](../tests/run_codex_gameplay_half.sh), 25 numerical/CAD cases and a serial browser batch. `straightcoast.mjs` is recorded separately before that batch. Raw logs and the actual pass/fail/blocked ledger will be linked here when complete.

Managed runtime: `/usr/bin/chromium`, `CHROME_PATH=/usr/bin/chromium`, `SIM_TEST_PRELOAD=$PWD/tests/support/browser-runtime.mjs`. The existing adapter serves local build files over loopback and selects system Chromium; it does not patch production physics. Shell needs the managed network permission to bind a loopback port. Default Playwright browser downloads were unavailable; no dependency upgrade was made.

```bash
python3 build.py
SIM_TEST_LOG_DIR="$PWD/work/gameplay-half-2026-11-17/browser" \
CHROME_PATH=/usr/bin/chromium \
SIM_TEST_PRELOAD="$PWD/tests/support/browser-runtime.mjs" \
SIM_TEST_TIMEOUT=300 bash tests/run_codex_gameplay_half.sh dist browser
```

Initial numerical sweep passed except the fuel-grid reference still encoded the old schedule; it was updated to recompute cell order/frozen membership each pass, and a direct sleeping-neighbour wake-chain regression was added. The corrected grid test passes all 60 exact reference comparisons and final-position-index assertions. One invocation used the nonexistent name `posediff.test.mjs`; corrected invocation `posediff.mjs` passed. Neither of these initial harness failures is being hidden as a gameplay pass.

Initial browser check: `straightcoast.mjs` passed for 5829/9995 at three headings, including acceleration and coasting. Remaining browser batch: **in progress**. No all-game sign-off yet.

## Claude: avoid duplicate work

Read the exact results here after Codex pushes them. Concentrate on the multiplayer items in [the fuel-pile handoff](CLAUDE_FUEL_PILES_HANDOFF_2026-11-17.md), particularly cap6 compatibility, default rollback and fallback snapshots, small correction projection against a bumper/pile, and missed-contact/performance regressions. Codex's local numerical passes do not substitute for a host/joiner video/measurement under latency.

Code outside Codex's inventory remains with Claude. Tests depending on live community data, private imports, real hardware or unavailable browsers must be listed as unverified unless actually run. A skipped fixture is not a pass. Record tested commit/source hashes and retain failure logs; mark each genuine failure, stale fixture and environment blocker separately.
