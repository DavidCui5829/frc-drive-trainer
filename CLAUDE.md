# FRC Drive Trainer: notes for AI assistants

Follow **docs/DEVELOPMENT_STANDARDS.md** for every change (understand first, fix root causes, test, no fabricated
results, end each task with the five-point report).

## Latest home priorities and compact HUD — 2026-11-06

Owner requests exactly three dominant home categories: Singleplayer, Multiplayer, Robots. Original Robot handler is
now labeled Robots and remains Choose robot/Import/Autos. Three equal desktop primary columns, three quieter utilities;
portrait primary stack and matching spatial input. Keep5829 render left; right is authentic9128, replacing9995.
See HOME-THREE-ACTIONS-REVIEW.md and ITKAN-RENDER-REVIEW.md. Genuine native-bumper9128 export captured as static PNG;
no runtime model or robot profile was added. Capture helper hit account limits after finishing; parent verified receipt.
Owner also says HUD too large: cap actual HUD at1000CSSpx and80px main height (104px with a status caption), no scale
transform trick. Arena display proportions/painter/data stay unchanged. See SCOREBOARD-SIZE-REVIEW.md.
Impeccable cloud skill4.3.1 is now available and used for layout guidance. Local context/detector scripts still absent;
source/render fallback used honestly. No open-ended polishing: one batched desktop/mobile inspection passed.
UI branch + refreshed Vercel preview only, with saved notes/commits. No main push, production promotion or Cloudflare
release. Previous DS-only ranking, genuine scoreboard data, names-only news credits and other gameplay features stay.
Final sourceec51448/buildd7d59593e9b2 (v1.325) is READY in preview dpl_CGFBWLKuXSXAmMV9rmy6HVf1uY2z:
https://drive-trainer-5829-k08dgv50f-davidcuizhh1-2945s-projects.vercel.app/ . Share link is in chat only, valid7days.
All scoped checks pass; full source/build/receipt and handoff are in HOME-THREE-ACTIONS-REVIEW.md. Latest receipt
commit is docs-only; do not rebuild just for the notes. No main push or production/Cloudflare release.

## Latest scoreboard and review follow-up — 2026-11-06

Owner confirmed BOTH on-screen match bar and hanging arena scoreboard should use the supplied RED-left / white-clock /
BLUE-right reference. src/broadcast-hud.* changes presentation only; original score/team/fuel/clock ownership and arena
video/render-target/cadence stay. Actual fuel count is shown; no configurable240 target exists, so do not invent rules.
Review refinements: readable stacked mobile teams, higher-contrast red, meaningful scoring/final/free-drive captions,
semantic alliance groups. No changes to core physics, match rules or leaderboard policy. See SCOREBOARD-REFERENCE-REVIEW.md.
Owner requested Impeccable review. Native plugin/launcher unavailable; official published guidance was applied through
independent visual/technical agents, with actual browser evidence. IMPECCABLE-DESIGN-REVIEW.md records findings, fixes,
pre-fix scores and missing-detector limitation. Home320px collisions, tracking and arrow/focus cascade corrected; narrow
utilities form two rows and D-pad follows them. UI branch + one combined Vercel preview only; no main/production rollout.
Combined source41145d0/build83ca7b453bc1 (v1.323) is READY in preview dpl_6udq1f27kimHeSgLes9F1jLEwfNR:
https://drive-trainer-5829-4v2cm66vk-davidcuizhh1-2945s-projects.vercel.app/ . Seven-day share link is in chat only.
All scoped checks pass; full receipt is in HOME-GRAPHICS-REVIEW.md. Latest receipt commit is docs-only; bundle stays41145d0.
No main push, production promotion or Cloudflare deployment. Latest main/server integration remains separate.

## Latest graphics follow-up — owner feedback, 2026-11-06

The quiet centered home was too bland. Add actual robot CAD artwork around the existing simple launcher, keeping the
small amount of text, all actions and two-team credits. No return to a full-arena backdrop/left menu. Wide screens use
two stock robot renders flanking controls; narrower screens use one compact render above the title. Use static, cached
transparent assets captured from the original assemblies (tools/capture-home-robots.mjs), not a runtime WebGL showcase.
Decorative graphics must not intercept input, add focus targets, obscure controls or gate loading; failure leaves the
launcher usable. Retain reduced-motion/forced-colors support. UI branch + Vercel preview only; no main/production change.
See HOME-GRAPHICS-REVIEW.md for final evidence and preview receipt.

## Latest home correction — owner feedback, 2026-11-05

The owner rejected the cinematic home: too similar to the attached other game and too much information. This overrides
that home direction below. Use the quiet centered launcher: small REBUILT/2026 identity, Drive Trainer title, two
side-by-side Singleplayer/Multiplayer actions and a secondary row of Robot/Leaderboard/Replays/Settings; Resume stays
conditional. No field backdrop, hero slogan, field measurements, selected-robot card, name chip or ranked note on home.
Keep the team palette, authentic logos, all features and modes. Setup/ranking details remain on their relevant screens.
Robot → Choose robot uses the original chooser and returns home; setup-origin selection returns setup. First-visit
name/Skip remains; later name editing is in Settings. Keyboard and D-pad follow the actual two-/four-column geometry.
What's new footer must say AwtyBots · ITKAN at bottom right, with names only. This supersedes its older ITKAN-only credit.
See QUIET-HOME-REVIEW.md for implementation, test results and final preview receipt. Delivery remains UI branch only,
origin/codex/ui-redesign and Vercel preview; no main merge, no production promotion. Gameplay/server lineage caveat below
still applies. An attempted independent footer helper failed due to account usage limits; parent completed both tasks.
Final source0b05fc2/build0d7f3b605487 is READY in Vercel preview dpl_3CBmiSdANMFkg7mgFJcE76yMpsiq; all scoped checks pass.
URL: https://drive-trainer-5829-7ve3dvpm5-davidcuizhh1-2945s-projects.vercel.app/ . Share link is in chat only, valid seven
days. QUIET-HOME-REVIEW.md has the receipt and limitations. Receipt commit is docs-only; no main push/promotion.

## Latest main-menu workflow — owner direction, 2026-11-05

Cinematic competition-broadcast home, laptop-first1366x768, with the supplied seven-part process brief. The main loop
is pick robot → practise/play → review results → improve. See BROADCAST-HOME-REVIEW.md and UX-FLOW-REVIEW.md.
The authentic team palette/marks remain. Static field only: no new renderer, fake Live status or fabricated room counts.
Home keeps all six actions plus Resume. Actual selected-robot/name summaries reuse original handlers; welcome/name
appears after first real load (Skip retained), home robot choices return home, setup choices return setup. Keyboard,
controller, Back, focus, reduced motion and image/storage-failure fallbacks are covered by actual browser checks.
Private rooms are now unlisted in both APIs and UI; private hosts do not publish heartbeats. Known-code approval stays.
This supersedes older private-directory instructions. See PRIVATE-ROOM-REVIEW.md. Current main's dedicated-server
selection is not present in this older UI branch and is not claimed by the visual preview; integrate main before a
production release. Do not invent Server online status to fill that gap.
DS-only ranking below stays authoritative. Delivery remains codex/ui-redesign + a refreshed Vercel preview only;
no main push/production promotion. Source/notes are saved on origin/codex/ui-redesign. READY preview source28ae253,
buildc089546c272c: https://drive-trainer-ui-c089546c272c.vercel.app/ . Seven-day share link is in chat only; full sanitized
receipt/verification/limits are in BROADCAST-HOME-REVIEW.md. This latest receipt is docs-only; preview source stays28ae253.
Main/production advanced concurrently in other work; this UI task neither pushed main nor promoted production.

## Latest leaderboard policy — owner direction, 2026-11-05

Only Driver Station view is eligible. Chase/Overhead use during a match or drill disqualifies the attempt even after
returning to DS. Direct submission/cached-best paths enforce DS too. Old unversioned local drill bests may include
Chase; retain that data but do not sync it as DS-qualified. New ranked drill cache: drivetrainer5829lbest-ds.
Both leaderboard handlers reject non-DS payloads; Cloudflare applies this to team boards as well. The host's team
submission path checks its DS history. These checks use reported camera metadata, as before; no anti-cheat guarantee.
This supersedes older Chase-eligible notes below. Preserve both cameras for unranked play and replay viewing.
Authorized delivery remains UI branch + preview only. Main/production must remain unchanged.
Validation: actual client browser flow, both API suites and exact source-scope check pass; see DS-LEADERBOARD.md.

## Current color follow-up — owner direction, 2026-11-05

The owner now requests a more lively, grounded palette: AwtyBots #075F31 green / #C6A648 gold; ITKAN #023375 navy /
#1AA7F7 blue, plus clear gold/silver/bronze leaderboard positions1/2/3. This supersedes the neutral-only/no-navy-gold
color guidance below. Preserve Luq's layout, static field, motion, accessibility, gameplay and all existing controls.
The owner specifically removed the proposed developer/partner role labels: display team names/numbers only.

Authorized scope: **update origin/codex/ui-redesign only and provide a preview link**. No main merge or production
promotion. Work is isolated on codex/ui-team-colors based on f0bf1e1; push the reviewed result as a fast-forward to
codex/ui-redesign after checking for concurrent upstream updates. Preview uses the existing Vercel project and no new
paid services. Read [TEAM-COLOR-REVIEW.md](TEAM-COLOR-REVIEW.md) for exact implementation and validation results.
Preview UI source a178bb1 is READY on Vercel, build92eaa40623ac; see that report for deployment URL and receipt.
The share link is in chat only, expires after7days. Production and main remain unchanged.

## Current authority — 2026-11-05

### Current follow-up — leaderboard medal colors

- `src/screen-leaderboard.css` restores gold, silver and bronze treatment for the existing first-, second- and third-place row classes. The neutral stylesheet previously overrode the simulator's medal tokens. Podium rows now have muted medal fills and colored rank text; the current driver's row gets a stronger matching fill. Fourth place onward remains neutral. Data, sorting and replay controls are unchanged.
- Normal local build passed. The focused browser fixture `dist/ui-review/leaderboard-medals-check.mjs` used the built CSS and original `lbLoad` renderer with mock entries at 1366×900 and 390×844. It passed medal colors, current-driver styling, neutral fourth/fifth rows, unchanged replay links, bounds and at least 4.5:1 podium text/rank contrast. Desktop screenshot visually inspected; captures are `dist/ui-review/leaderboard-medals-1366.png` and `leaderboard-medals-390.png`. Five thousand computed-style reads measured 10.5ms CPU, not FPS. This change adds no JavaScript, network requests or per-frame work.
- The owner explicitly authorized committing and pushing this medal-color follow-up to `origin/codex/ui-redesign`. The prior combined checkpoint authorization was already fulfilled; this is a separate authorization. No deployment or `main` push is authorized. The fixture mocks leaderboard entries and does not post live scores.

### Combined branch checkpoint — explicit push authorization

- The owner explicitly authorized committing and pushing **all current changes**, including the concurrent connection-form refinement and match-view/chase-leaderboard work, to `origin` (`DavidCui5829/frc-drive-trainer`), branch `codex/ui-redesign`. This authorization covers this combined checkpoint only. No deployment or `main` push is authorized.
- Earlier descriptions below saying these follow-ups are local or uncommitted record their pre-checkpoint state; they do not hold this newly authorized push. This checkpoint includes both completed follow-ups and their source, tests and documentation. Generated `dist/` artifacts remain excluded.
- Pre-push verification passed: approved-source scope, `git diff --check`, both match presentation VM tests, Vercel leaderboard API tests and the actual Cloudflare leaderboard handler fixture. The heuristic credential scan examined 452 text files including 32 generated files with zero candidate findings; it does not certify Git history or external deployment settings. Existing browser/build results for both follow-ups are recorded below; no production deployment is implied.

### Current local follow-up — connection form refinement

- Online and LAN automatically invoke the original Join handler on the fourth trusted user-entered letter. Their original inputs retain native paste, selection and correction; programmatic prefills and synthetic input events never auto-submit. Pending attempts suppress duplicate input/Enter/controller A; errors and edited codes permit retry. Driver names commit immediately before joining.
- Four square code cells now fill the card content width. The original Join buttons remain hidden handler targets. Separate visible Driver name captions are hidden at every breakpoint, with `aria-label` and placeholder retained. Online is bounded by 640px and actual header/bottom clearance; compact directory spacing preserves both complete room rows and pager/actions with the larger cells.
- Normal local build `560b9a090b14` passed. Native `tests/connection-controls.mjs`, built `tests/menu-polish.mjs` and five-room `tests/rooms-ui.mjs` passed, including three responsive sizes, exact-once auto-submit, error retry, native editing and programmatic-prefill suppression. Current `tests/multiplayer-scope.mjs` passed. Visually inspected `dist/ui-review/rooms-mobile.png` and `polish-lan-phone.png`; all code remains local, uncommitted and undeployed. Remote PeerJS reachability and physical controllers remain unverified. Concurrent match/backend edits belong to another follow-up and were preserved.

### Current local follow-up — match view and chase leaderboard

- Follow-up correction: Match configuration's separate leaderboard hint now names Driver station and Chase and says Overhead runs do not count. The earlier eligibility change missed this visible setup copy. Normal build `73dd3a3951a3` passed; `tests/lbview.mjs dist --copy-only` and `dist/vercel --copy-only`, source-scope and both focused API suites passed. HTTP `http://localhost:5829/` served the corrected hint and matching build ID. The full eligibility browser suite had already passed; this copy-only correction added no gameplay changes or expensive WebGL rerun.
- User requested removing seated spectators, sideline people and the small controls hint during actual matches, and counting chase-camera leaderboard runs. `src/match-crowd.js` hides only the two crowd instance meshes and persistent staff group; `src/match-controls.js` hides only `#hint`. Both use existing callbacks, preserve arena structures, scoreboard/countdown and explicit Controls, and restore people/hints after completion or in free drive. `build.py` bundles both modules.
- Chase and Driver station now share leaderboard eligibility in the client and both API backends. Switching between them remains eligible; any overhead segment still disqualifies that attempt. Existing robot/configuration/scoring checks and per-robot boards remain. The narrow camera-eligibility edit to `src/sim_src.html` is user-authorized; `tests/multiplayer-scope.mjs` allows only its exact replacements.
- Normal local build `baef81947241` passed. `tests/match-presentation.mjs` passed actual singleplayer and splitscreen launches, countdown, help, restart, match-completion and free-drive restoration with zero page errors. Its 100,000 real scene callback calls measured 3.8ms CPU, without changing match time/score; this is not an FPS measurement. Visually inspected captures: `dist/ui-review/match-no-crowd-countdown.png` and `match-no-crowd-teleop.png`.
- Updated `tests/lbview.mjs` passed DS, mixed DS/chase and full-chase submissions, sticky overhead disqualification, chase drill submission, per-robot tabs and podium rows, with zero browser errors. The leaderboard service is faked in that browser suite; no real score was posted. Relevant Vercel API unit tests and the focused actual Cloudflare leaderboard handler test passed. The full Wrangler-backed Cloudflare suite could not run because the local Wrangler dependency is absent.
- Work remains local, uncommitted and undeployed. Hosted leaderboard acceptance requires a separately authorized deployment of the updated client and backend. Live remote peers, physical controllers and cross-PC connectivity remain unverified. Unrelated concurrent connection-card edits are outside this follow-up.

Latest follow-up starts after the completed push `1711763`: connection-card actions/code slots/highlights, main-card-to-panel transitions, shade-based neutral panels and aligned loader team credits. Acceptance: `MENU-POLISH-PLAN.md`. The real quota tool reported 88% used / 12% remaining in the 300-minute window, triggering the owner's authorized branch checkpoint `519395e`, now pushed. The final pagination correction and completed verification below form its follow-up checkpoint on `codex/ui-redesign`; no deployment is authorized.

### Current usage checkpoint — menu polish

- Implementation is integrated in final normal static build `dfbdae400a33`: bottom Online/LAN action groups, original native code fields rendered as four slots, exact main-menu highlight ownership, icon refresh, panel expansion/return, 8px spacing (compact 4px), matching loader credits and Motion Craft rules/audit.
- Motion uses 280ms entry / 224ms exit, 240ms peer movement, bounded 30ms row stagger, immediate press feedback and instant reduced-motion navigation. Utility reveals/success feedback preserve original handlers. No frame loop, polling or simulation edits were added.
- Passed: local build; native connection-control browser fixture; panel-motion and utility-motion VM fixtures; protected-source check; heuristic secret scan across 445 text / 32 generated files with 0 candidates.
- `tests/menu-polish.mjs` passed six connection-card layouts, three initialized-loader layout fixtures, native editing/prefill/Enter join, exact pointer/keyboard highlight, shade-only Settings, actual forward/reverse/interrupted/reduced-motion transitions and unique IDs. Three navigation calls averaged 6.43ms CPU; this is not an FPS claim.
- The subsequent full room regression caught paginated desktop rows being squeezed. Pairing the bottom host actions and using 8px row padding (compact 4px) fixed the actual layout without weakening its assertions. Final `tests/rooms-ui.mjs` passed all three sizes and actual original approval/deny/expiry/session/match/capacity guards. Final `tests/multiplayer-review.mjs` passed six setup layouts, three viewports, input/Back/reduced-motion/code-dispatch checks and zero browser errors; navigation averaged 20.38ms CPU. No requested implementation or verification work remains pending.
- Preview remains on port 5829. Physical controller hardware, live remote peers and cross-PC reachability remain unverified. This checkpoint is not a deployment.

This section overrides the historical handoffs below. The checkout was fast-forwarded from the original repository
to `6bd83c9` before this update. The owner has now explicitly requested committing and pushing the verified changes
to `codex/ui-redesign` in the original repository. This authorizes this update only; no deployment or main-branch push.
The earlier push request, including `f558f00`, was already completed; the current request provides new authorization.
The separately documented usage-checkpoint rule still requires a real quota reading and yields to an explicit push hold.

- Home uses a static, field-only `assets/menu-field.png`, with carpet and both alliance hubs lit. No live robot cycle,
  venue, spectators, stands, rigging or officials belong in the production menu background. Capture works on a cloned
  presentation scene; original field assets, collision maps and simulation source remain protected.
- Latest field correction restores the original metal net frames and mounting brackets while removing black net cloth.
  Capture and all three geometry checks passed: 1,720 metal triangles retained, including 745 upper blue / 715 upper red,
  247 black net triangles removed, 0 holder removals and unchanged source-geometry hash. The normal static build was
  restored after capture. Final normal build: `dfb55857ce5b`.
- Multiplayer opens Splitscreen, Online or LAN. Multiplayer setup has no sibling/section tab strips. Original robot,
  alliance, station, input assignment, field, lobby and launch controls remain available.
- Online and LAN are opaque home-card extensions: Poppins, charcoal, 14px outer radius, 8px inset and 6px highlights,
  maximum width 440px, natural content height bounded by 70dvh/640px and the home-header clearance. Driver name is an
  inline sanitized 20-character textbox. LAN explains the existing internet-signaling and explicit microphone-permission
  requirements; permission opens/closes audio without recording.
- Online automatically shows the real room directory above connection actions in the same card. Public/private groups
  show one room each per page; pagination appears only when needed. Private rows omit visible codes and say host approval
  is required. `nav('rooms')` is a compatibility alias to this Online entry, not a second room page.
- Private admission is real: bounded pending peer connections get no seat, snapshots or robot transfers until the host
  approves. Denial, 90-second expiry, disconnect, match-in-progress and capacity/session checks are enforced. Listing access
  metadata exists in both room APIs; legacy listings default public. Existing game/robot protocol runs after admission.
  Each approved hello is bound to its host peer/code in a WeakMap and rechecked before every original `netSeat` retry,
  including after asynchronous robot loading. Records are cleaned on admission, connection close and leave.
- `tools/preview.mjs` serves `/api/rooms` through the actual Cloudflare rooms handler backed by memory-only SQLite.
  Listings reset when the preview server restarts. Other local APIs return 503. This is not a deployed or persistent service.
- `broadcast-hud.*` restyles existing broadcast data nodes. Teleop phase 1 displays Transition, 2–5 their numbered shifts,
  and 6 Endgame; AUTO has no shift strip. Labels and layout do not change phase timing, scoring or simulation state.
- `singleplayer-labels.js` changes visible Practice match terminology to Singleplayer, including the arena overlay.
  Internal `match`/leaderboard/network IDs, saved scores and user-authored names/inputs stay unchanged. The Settings hint
  refers to the first alternating shift instead of confusing that official rule reference with the UI's Transition phase.
- Current modules: `multiplayer-menu.*`, `online-card.*`, `lan-card.*`, `room-browser.*`, `room-access.js`,
  `home-overlay-fix.js`, `broadcast-hud.*` and `singleplayer-labels.js`. Admission initializes after the original robot-room
  editor bridge; the final home-overlay guard loads last. See `build.py` for the actual integration order.
- Final verification passed: normal build `dfb55857ce5b`; core/API, protected-source, home-overlay, local-rooms,
  Multiplayer review and broadcast review checks. `tests/rooms-ui.mjs` passed all three viewports with complete rows,
  focus retention, actual host admission and capacity/deny/expiry/disconnect/queue/leave guards. Delayed robot loading
  followed by match start or peer/code change creates no driver context or welcome and closes with a clear reason.
  The heuristic credential scan passed across 431 text / 32 generated files with 0 candidates; it does not certify Git history or
  external deployment settings. Browser suites were run sequentially. No requested implementation work remains pending.
- Physical controllers, live remote PeerJS peers and cross-PC reachability are not certified. Local directory storage does
  not eliminate PeerJS signaling/connection requirements. No firewall or network-permission settings were changed.

The remaining dated sections document earlier decisions and results, not the current visual or push authority.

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
- Earlier explicit push authorizations were fulfilled. They do not authorize committing, pushing or deploying the current November 5 local work.
- Include a relevant performance/responsiveness check with every change; optimize affected hot paths and avoid
  blocking gameplay with import/calibration work. Report measured results and distinguish them from FPS claims.
- Optimization must add no hosting/service costs and must preserve the game's existing features, controls, graphics
  options and simulation behavior unless the owner explicitly requests a behavior change. Improve the implementation;
  do not achieve performance targets by removing functionality or silently reducing gameplay quality.

## Required context

@README.md

@MOTION.md

Read [README.md](README.md) and [docs/DEVELOPMENT_STANDARDS.md](docs/DEVELOPMENT_STANDARDS.md) before changes. README describes architecture and commands; this file governs collaboration.

For UI animation, follow [MOTION.md](MOTION.md) and the motion-craft skill. Keep motion tied to actual state changes, with shorter exits, visible trigger origins, interruption handling and reduced-motion support. These rules never authorize simulation changes or decorative background animation.

## Delegation

For requests containing multiple independent actionable tasks, use a subagent for each coherent task. Assign exclusive file ownership, run bounded waves within available capacity, and integrate and verify every result in the main agent. Run browser suites sequentially. If subagents fail due to account limits, report it and continue safe independent integration; do not claim delegated work was completed.

## UI spacing

Use an 8px spacing scale for UI padding, margins, gaps and layout insets: 8, 16, 24, 32, 40, 48, 56, 64px and higher multiples of 8. Use 4px only where the layout must be compact. This rule concerns spacing, not font sizes, border widths, icon strokes or the established concentric corner radii. Apply it to each affected UI surface; preserve simulation dimensions and field coordinates.

## Secrets

Never hardcode private credentials, API secrets, access tokens or signing keys in application source, client bundles, generated dist files or Git. Use server environment/secret bindings for private credentials. Keep local `.env` files ignored and example values as placeholders. Do not print secret values in logs, tool output or documentation. Public service URLs and explicitly public client configuration are not private credentials. Audit before a checkpoint push; report redacted findings and never claim a scan passed without evidence.

## Historical handoff — 2026-11-04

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

## Historical refinement checkpoint

The latest user request supersedes the spin and perspective notes above: no robot spin; fixed heading through2.8-second entry and exit, with an8-second stationary hold. Holding skips WebGL redraws. All workspaces and update dialogs are flat to the screen. `src/loading.css` replaces the oversized split-fill title with a compact, readable neutral loading composition while preserving real loader progress.

Build4a31a2fc2c62 and protected-source/secret checks passed. The prior full browser suite passed40layout cases. REFINE-GATES.md is complete: all7gatesmet, including the full browser/controller/layout suite. Current screenshots are in dist/ui-review. Earlier CONSISTENCY/SHOWCASE visual notes are historical where they mention rotation or perspective. Quota-triggered source checkpoint0905379 was pushed to codex/ui-redesign. The final verification follow-up is also on that branch; never deploy from this instruction.

## Historical local follow-up — superseded

- Drills and Training plan now use Elastic-style Inter, blue widget headers and compact task groups. Plan shows one of five levels, keeps all original goals and handlers, and offers the full Session guide. Starting a task dismisses the covering menu. New modules: `screen-drills.*`, `screen-plan.*`.
- Menu and neutral panel typography is now self-hosted Poppins (400/500/600/700); main card text is24–29px. Elastic retains Inter. The AwtyBots logo asset uses an SVG grayscale wrapper everywhere, including the favicon. ITKAN monochrome logo and FRC9128 credit are restored; original9128 tooltip attribution is no longer redacted. The import page/menu now says Robot Builder; workflow is unchanged.
- Showcase entry/exit is4.5seconds with brief360ms acceleration/braking and steady travel between;8second fixed-heading hold, no spin. Necessary visual bump clearance remains, with no physics queries or pitch/roll.
- `update-defer.js` hides both update notices during an active match; the original one-second checker shows the required reload afterward, respecting saving/video guards. No new polling, reload or simulation behavior.
- Current checks: `node tests/training-ui.mjs`, `node tests/update-defer.mjs`, `node tests/redesign.mjs dist`, `node tests/ui-scope.mjs`. Verify their actual run results before claiming completion. Screenshots: `dist/ui-review/*elastic*`, `home-poppins-monochrome.png`, `settings-poppins.png`.
- These follow-up changes remain local, uncommitted and undeployed. Latest quota reading was68% used (32% remaining), so it does not trigger a checkpoint push. Server listens on0.0.0.0:5829; current Wi-Fi address192.168.5.30. Other PCs use that address, not localhost. Network/firewall/VPN settings were not changed.

Latest steering: ITKAN's monochrome logo sits beside AwtyBots at top left (home and loader). Bottom-left ITKAN/FRC9128 is plain text styled like AwtyBots/FRC5829, with no card, footer logo or role restriction. `robot-builder-gate.*` runs after the original editor: step1 asks for fully retracted GLB; step3 requires successful parsing and the existing moved-pose comparison of a declared fully extended GLB before mechanism edits/picking unlock. Failed/same-pose uploads stay locked; repeated valid files work; a new retracted source requires its own comparison. No geometry model can certify physical extension limits; the uploader declares the fully extended export. Original editor/simulation source remains unchanged. Focused checks: `tests/robot-builder-gate.mjs` (parser plus bounded comparison fixture) and `tests/builder-integrated.mjs` (built app with original CAD comparison). Run browser suites sequentially.

Follow-up verification passed: local build; existing `redesign.mjs` regression suite; `training-ui.mjs` with3viewports,15level views,6real drill launches and actual `pollInput` gamepad routing; `builder-integrated.mjs` with real MK5n GLB, original comparison worker,12cm slide and40-degree module turn, source identity preserved and repeat-upload dedup; focused GLB gate/update tests; protected-source and credential scans. Real CAD comparison measured3652ms; plan open averaged0.37–0.42ms in the targeted run (not FPS claims). Training Plan restores keyboard/controller focus after the legacy global blur handler; repeated A activations are checked. Physical controllers, physical CAD extension limits and cross-PC network reachability remain unverified. Nothing in this follow-up has been committed, pushed or deployed.

## Usage checkpoint — latest showcase/menu fixes

Quota tool confirms86% used /14% remaining in the300-minute window. Owner then explicitly said "dont push it yet though", revoking the checkpoint push permission for now. Keep this work local on `codex/ui-redesign`; no commit, push or deployment has been made for this follow-up.

- `showcase-camera.js` fixes field framing to the approved5829 metre envelope, independent of robot size. Switching models never changes camera matrices; resizing still reframes. Robots retain their true dimensions. Tests cover104size switches and desktop/compact framing;100switches measured about5.4msCPU, notFPS.
- `home-showcase.js` exits along a grounded curved path into the front trench lane y=.6425, then across x4.03–5.22. Removed fake bump lift. Stock bumper/perimeter clearances passed11002samples; field/physics assets unchanged. Arbitrary imported tall robots are not certified for visual trench height clearance.
- Main card now naturally collapses to submenu contents with240msheight/row transitions. Back reverses and restores category focus; interrupted transitions cancel safely; reduced motion is instant. Verifieddesktop heights348primary/292singleplayer/236multiplayer-or-robot, plus compact layout.
- Footer team numbers are white, weight500, with a restrained dark text shadow; no card or scene overlay.
- Build, focused camera/route/menu tests, protected-source and heuristic credential checks passed. Full `redesign.mjs` passed with camera-matrix, trench-route and no-blank-card-height assertions, no browser errors, controller/settings/launch/pause and compact layout coverage. Final local build30aa1fd1e528. Nothing committed or pushed after the owner revoked push permission. The actual trench crossing is near the cropped lower-right edge in the approved closeup.

## Historical push authorization — fulfilled

The owner explicitly requested pushing that verified follow-up to `DavidCui5829/frc-drive-trainer`, branch `codex/ui-redesign`; that request was completed. Its pre-push heuristic credential scan found0candidates across389text files. This historical authorization does not cover the current local changes or any deployment.

## Historical UI cleanup and required CAD intake — 2026-11-04

Latest user direction supersedes the earlier live robot-showcase and placement-toolbar notes above.

- Home uses `assets/menu-field.png`: a 1920×1080 still rendered from the simulator's actual field, carpet and venue, with no robots and both alliance hubs lit. The lower elevated view follows the supplied MoSim reference. `src/static-home.*` displays it; production creates no menu WebGL renderer or background animation. `MENU_FIELD_CAPTURE=1` builds the authoring scene for `tools/capture-menu-field.mjs`; return to a normal build after regenerating the image.
- `src/home-input.*` gives the home card one highlight owned by pointer, keyboard or controller. Pointer leave clears its highlight. Keyboard/controller focus remains visible when that input method takes over.
- `src/workspace-ui.*` unifies setup headers, tabs and actions. Practice, Drills and Training plan are sibling destinations; Splitscreen and Online are siblings. Switching tabs replaces the workspace history, and one Back returns home. Detail pages keep their return route. Short, interruptible home/workspace transitions respect reduced motion.
- Pre-match screens omit driving-control tables, input-type displays and redundant footer/status text. Splitscreen focuses on two player cards plus the field. Online uses a bounded room/robot column with the remaining width for the field; active lobbies retain wider seat layouts. Compact Splitscreen has Players / Field only.
- `src/prematch-ui.js` presents direct field dragging and one small J/L turning hint. The starting-position preset toolbar and duplicate visible placement/legal paragraphs are removed. Focusing the field enables arrow/controller placement; Enter/Esc or A/B completes it. Existing match starting-line and launch rules remain. Saved two-robot starting configurations still launch through the existing placement path.
- `src/screen-news.*` gives What's new proper insets, a readable column and clear entry/date spacing, with stable header/footer and keyboard-accessible internal scrolling. Release text and dates are preserved.
- Robot Builder requires team number, robot name, a parsed stowed GLB and a successfully compared fully extended GLB at the first step. `src/robot-builder-gate.*` reuses the original parser, measurement/pose worker and metadata fields. Source replacement invalidates the comparison; invalid identity or files keep Next and later steps locked. CAD exports must genuinely represent the requested poses; comparison detects motion rather than verifying physical travel limits.
- `src/builder-layout.*` initializes after the dynamically injected editor, gives the initial intake a natural-height layout, removes duplicate legacy upload buttons and moves detailed export guidance / saved drafts into accessible dialogs. Later editing steps retain their real controls and internal scrolling where needed.

The owner authorized that earlier documentation/push update; it was completed before the latest pull. The current November 5 work remains local. Deployment requires separate authorization.

Validation for this update:

- `python build.py` passed, including assembled inline JavaScript syntax checks.
- `node tests/workspace-review.mjs` passed 15 screen/viewport cases and nine field keyboard/drag cases, sibling-tab Back navigation, and zero page errors. Measured synchronous navigation averaged 4.6 ms and peaked at 13.5 ms in the local headless run; these are CPU handler timings, not gameplay FPS claims.
- `node tests/menu-cleanup-review.mjs` passed static-image readiness, pointer/keyboard/controller highlight exclusivity, news reading/scrolling, and initial Builder no-scroll checks at 1440×900, 1366×768 and 390×844. It exercised real generated GLBs through the original loader/comparison, invalid GLB rejection, required identity, metadata persistence, and source-replacement invalidation. Final intake scrollHeight equals clientHeight at all three sizes.
- `node tests/showcase-camera.mjs` passed seven viewports / 56 perimeter-envelope corners and camera independence from robot bounds; capture geometry remains useful for image regeneration.
- `node tests/secrets.mjs` found zero credential candidates. This heuristic does not certify Git history or external deployment settings.
- Protected simulation, robot and core editor files match the branch's starting HEAD. The older `tests/ui-scope.mjs` compares against `origin/main` and fails because this branch already contains upstream simulation differences; the direct branch-HEAD comparison passed. The historical full redesign suite still contains superseded robot-carousel expectations and was not used as acceptance for the new static background.

Limits: physical controllers, live remote multiplayer peers and every possible CAD export are not certified by these browser fixtures. The initial Builder intake is verified without scrolling at the three sizes above; later detailed editing forms preserve internal scrolling and all original fields. Actual fully extended travel remains the exporter’s responsibility.
