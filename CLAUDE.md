# FRC Drive Trainer: notes for AI assistants

Follow **docs/DEVELOPMENT_STANDARDS.md** for every change (understand first, fix root causes, test, no fabricated
results, end each task with the five-point report).

## Approved UI integration — owner authorization, November6,2026

The owner approved the latest UI preview and explicitly requested putting it in main. Integrate the approved
codex/ui-redesign548cdce visual UI onto latest main5af1214, preserving all newer physics, imported-robot behavior,
mouse bindings, countdown, server-room/relay/PeerJS networking and game rules. Test the combined artifact, then push
main and deploy the main Vercel and Cloudflare sites. This supersedes UI-branch preview-only/no-main instructions
in historical review notes. Do not create another preview or request another approval for this authorized release.

Approved appearance: Singleplayer, Multiplayer and Robots as three equal primary choices; genuine5829left/9128right
static artwork; Awty green/gold and ITKAN navy/blue; medal leaderboard;1000×80px desktop HUD and matching reference
arena scoreboard. Keep all original modes, controls and graphic options. Private browser rooms remain unlisted;
server-room directory/hosting and modern fallbacks must work. DS-only stock ranked runs remain required.

Use UI-MAIN-INTEGRATION.md for exact integration/validation/release status. Original main deployment instructions
below remain authoritative. Older UI preview receipts describe historical branch builds, not production approval.
Multiple independent implementation/audit tasks use exclusive-file agents where helpful; browser suites run serially.
Never print credentials or commit share links/auth state. Add no hosting/service cost, dependency or feature cut.

Optional accounts (Luq's `oauth` branch, merged into main 2026-11-10): Google/GitHub/Discord sign-in via `cf/auth.mjs`,
D1 migrations in `cf/migrations/`, UI in `src/account-ui.*`. Guest play is unchanged. Each provider stays disabled until
its server credentials are set on the Worker; see `docs/OAUTH_SETUP.md`. Never put credentials in the repo or chat.

Project specifics:

- The whole sim is one file, `src/sim_src.html`; `python3 build.py` writes `dist/` (`dist/vercel` is what gets
  deployed). Run the headless tests in `tests/` (`bash tests/run_all.sh`, or one script: `node tests/<name>.mjs dist`).
  Run browser tests one at a time: SwiftShader is slow, and parallel runs time out.
- Every FRC game, 2026 REBUILT included, is a game mode: one file each in `src/games/` (registered with `registerGame()`,
  inlined by build.py), never edits in the core; follow `docs/GAME_MODES.md`. Each game's field comes from FIRST's
  official field CAD (`pipeline/fields/<id>.mjs` + `build_game_field.mjs`), not hand-drawn shapes. Same-line comments are
  `/* */`, never trailing `//`.
- Robot models come from `pipeline/build_robot.mjs`; after a rebuild, check them with `node tests/robotcheck.mjs`.
- Every deployed change gets a line in `src/changelog.json` (the site's What's new page): plain words for drivers,
  newest entry first; start a new entry (date + title) for a new day.
- Owner's standing instruction (2026-11-05): after testing, deploy directly to the main Vercel and Cloudflare sites.
  Do not create preview deployments or wait for preview approval. This supersedes older preview/manual-acceptance
  gates in historical checkpoint files. Preserve the no-extra-cost/no-feature-cuts requirements.
- Always commit, push and deploy changes for this simulator (the owner asked for every change to be deployed). A push to
  `main` deploys Cloudflare by itself; then deploy the Vercel copy (the address that works on the school network):
  `python3 build.py`, then `npx vercel deploy --prod` from `dist/vercel-cf` (project `drive-trainer-5829`), and check
  that https://drive-trainer-5829.vercel.app/version.json matches `dist/vercel-cf/version.json`.
- Include a relevant performance/responsiveness check with every change; optimize affected hot paths and avoid
  blocking gameplay with import/calibration work. Report measured results and distinguish them from FPS claims.
- Optimization must add no hosting/service costs and must preserve the game's existing features, controls, graphics
  options and simulation behavior unless the owner explicitly requests a behavior change. Improve the implementation;
  do not achieve performance targets by removing functionality or silently reducing gameplay quality.
- `server/` is the 24/7 server-room host (`server/dedicated.mjs`, README there): it runs the site in a hidden browser with
  `?serverRoom=CODE&relay=...` (the page hosts with no driver of its own, a "ghost" slot 0) and relays players over a
  Cloudflare quick tunnel. The sim's WebSocket link (`wsPack`/`wsUnpack`, `wsConn`, `netHostServer`, `netJoinWs`) and
  the relay framing must stay in step with it; test locally with `TUNNEL=0` (see `tests/serverroom.mjs`).

## Keeping Claude Code usage down (from github.com/inevolin/claude-code-usage-analysis)

Usage comes from re-sending a long conversation, not from typing. In practice:
- Start a new session for each separate job. The state lives in `docs/HANDOFF.md`, `docs/NETCODE_REWRITE.md` and the
  changelog, so a new session needs only a 3-line note: goal, done, next.
- Before a long break run `/compact`; after one, prefer `/clear` plus that 3-line note over resuming.
- Keep command output short (`tail`, one-line summaries); do not read whole large files when a `grep` will do.
- Pick tools and model at the start of a task instead of switching mid-task.
- `.claude/settings.json` lowers the idle-compact minimum to 100k (subscription, terminal left open over a break).
- `/claude-code-usage-check` (`.claude/skills/`) scores your own logs; it reads summary numbers only, never chat text.
