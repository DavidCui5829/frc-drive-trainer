# FRC Drive Trainer: notes for AI assistants

Follow **docs/DEVELOPMENT_STANDARDS.md** for every change (understand first, fix root causes, test, no fabricated
results, end each task with the five-point report).

Project specifics:

- Core simulation is in `src/sim_src.html`; scoped menu, panel and showcase modules live beside it. Prefer those
  presentation modules for UI-only work. `node tools/local-build.mjs` resolves bundled/available Python and runs
  `build.py`, which writes `dist/` (`dist/vercel` is the local preview output). `python3 build.py` remains supported.
  Run relevant tests in `tests/` (`bash tests/run_all.sh`, or `node tests/<name>.mjs dist`).
  Run browser tests one at a time: SwiftShader is slow, and parallel runs time out.
- Robot models come from `pipeline/build_robot.mjs`; after a rebuild, check them with `node tests/robotcheck.mjs`.
- Every deployed change gets a line in `src/changelog.json` (the site's What's new page): plain words for drivers,
  newest entry first; start a new entry (date + title) for a new day.
- Current work is local on `codex/ui-redesign`. Do not commit, push or deploy without explicit user instructions,
  except for the authorized usage checkpoint below. Never push this work to `main`. Future authorized pushes go to
  a `codex/` branch in the original `DavidCui5829/frc-drive-trainer` repository; deployment is separately authorized.
- Usage checkpoint: when the user or an available quota tool confirms remaining five-hour usage is at or below 15%, update this file and the handoff with completed work, unfinished tasks, tests and limitations, then commit and push a checkpoint to a `codex/` branch. The user authorizes that checkpoint push; it does not authorize deployment. Never invent the remaining percentage. If quota information is unavailable, state that limitation and ask the user to report the threshold. Read `mcp__codex_app__get_usage_limits` when available: the primary window with `windowDurationMins: 300` is the five-hour limit; remaining percentage is `100 - usedPercent`. Discover this tool before claiming quota is unavailable. An agent usage-limit error is evidence of unavailable agent capacity, not a measured percentage.
- Include a relevant performance/responsiveness check with every change; optimize affected hot paths and avoid
  blocking gameplay with import/calibration work. Report measured results and distinguish them from FPS claims.
- Optimization must add no hosting/service costs and must preserve the game's existing features, controls, graphics
  options and simulation behavior unless the owner explicitly requests a behavior change. Improve the implementation;
  do not achieve performance targets by removing functionality or silently reducing gameplay quality.

## Required context

@README.md

Read [README.md](README.md) and [docs/DEVELOPMENT_STANDARDS.md](docs/DEVELOPMENT_STANDARDS.md) before changes. README describes architecture and commands; this file governs collaboration.

## Delegation

For requests containing multiple independent actionable tasks, use a subagent for each coherent task. Assign exclusive file ownership, run bounded waves within available capacity, and integrate and verify every result in the main agent. Run browser suites sequentially. If subagents fail due to account limits, report it and continue safe independent integration; do not claim delegated work was completed.

## Secrets

Never hardcode private credentials, API secrets, access tokens or signing keys in application source, client bundles, generated dist files or Git. Use server environment/secret bindings for private credentials. Keep local `.env` files ignored and example values as placeholders. Do not print secret values in logs, tool output or documentation. Public service URLs and explicitly public client configuration are not private credentials. Audit before a checkpoint push; report redacted findings and never claim a scan passed without evidence.

## Current handoff — 2026-11-04

- Original repository fetched into the project root; branch `codex/ui-redesign`. The five-hour usage tool reported86% used (14% remaining), triggering the authorized checkpoint to this branch. No deployment is authorized. Consult the actual tool for future usage checkpoints.
- UI only: simulation physics, robot behavior, scoring, match timing, driving mappings and original in-match HUD source remain protected. The sole original-inline-script exception removes the startup name-prompt timer.
- Completed integration: compact opaque14px/8px/6px concentric home card, shared home submenu transitions, Settings-family panels with slight desktop perspective, neutral update dialog, and fixed-header/footer Import wizard. Narrow/reduced-motion panels flatten.
- Latest showcase: actual3D robot and field in one depth-tested scene, true metre scale, alliance-zone closeup. Incoming robot approaches from upper right, performs one12-second360-degree turn, then exits lower right. Entry/exit last1.3seconds. No2Drobot image. Bare MK5n is omitted from the home cycle but remains playable. Visible-model validation fixes the inherited hidden-preview bug.
- Presentation field: woven carpet, repaired trench sideplates, removed upper hub nets/funnel and remaining net supports,32closed blank tag-holder infills. Original CAD and collision maps unchanged.
- Pre-match: section tabs adapt Singleplayer, Splitscreen and Online to small/short screens without page scrolling. Online rooms paginate three per page; room/network diagnostics have their own sections. Popcorn presets configure starting positions only; existing practice-match line rules remain.
- Verification: current results and screenshots are under `dist/ui-review`; acceptance is in `CONSISTENCY-GATES.md` and `SHOWCASE-GATES.md`. Historical `GATES.md` / `HOME-GATES.md` describe earlier visual directions and are not the current authority.
- Build: `node tools/local-build.mjs`. Browser: `node tests/redesign.mjs dist`. Geometry: `node tests/menu-field.mjs`. Scope: `node tests/ui-scope.mjs`. Credentials: `node tests/secrets.mjs`. Run browser suites sequentially. The credential scan is heuristic and does not certify Git history, remote deployment secrets or binary content.
- Physical controllers and live remote multiplayer peers are not certified. Browser gamepad routing, actual launch/pause flows, six-seat layout fixtures and representative viewport fit are checked.
- Preview: `node tools/preview.mjs`, http://127.0.0.1:5829; LAN listener port5829. No firewall change was made. Cross-PC reachability remains dependent on the user's network/firewall; automatic review rejected the persistent all-profile inbound rule.

## Current refinement checkpoint

The latest user request supersedes the spin and perspective notes above: no robot spin; fixed heading through2.8-second entry and exit, with an8-second stationary hold. Holding skips WebGL redraws. All workspaces and update dialogs are flat to the screen. `src/loading.css` replaces the oversized split-fill title with a compact, readable neutral loading composition while preserving real loader progress.

Build4a31a2fc2c62 and protected-source/secret checks passed. The prior full browser suite passed40layout cases. REFINE-GATES.md is complete: all7gatesmet, including the full browser/controller/layout suite. Current screenshots are in dist/ui-review. Earlier CONSISTENCY/SHOWCASE visual notes are historical where they mention rotation or perspective. Quota-triggered source checkpoint0905379 was pushed to codex/ui-redesign. The final verification follow-up is also on that branch; never deploy from this instruction.
