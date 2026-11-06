# Broadcast main menu — November5,2026

Owner direction: cinematic competition broadcast, mainly laptop; preserve AwtyBots green/gold and ITKAN navy/blue.
Use the supplied seven-part process brief, not aesthetics alone. Loop: pick robot → practise/play → results → improve.
Update the UI branch and preview only. No main/production merge.

Implementation and scoped acceptance complete:
- Main menu keeps the original six navigation buttons plus conditional Resume. Singleplayer/Multiplayer carry the
 primary visual weight. A large REBUILT heading, existing static field frame and restrained season treatment establish
 the broadcast identity without fake Live/room counts or a new rendering loop.
- Actual current robot is shown with safe rkey/RINFO/profile fallbacks; its shortcut opens the original chooser.
 Choices made from home return home after loading; choices from setup return to setup. Button text describes that next
 step. No silent robot selection, match launch or saved-progress claims. Drafts are identified as local/unranked.
- First-visit name dialog uses real loader completion and the existing sanitizer/Continue/Skip handlers. Header name
 edit stays available; name/robot utilities hide in home subcategories to preserve their focus trap.
- Home carries a concise DS-only/stock-settings ranking rule. Full explanations remain in setup/results. Original
 gameplay/HUD/controls/scoring are preserved (the already committed DS-only policy is a separate requested change).
- The image element stays full viewport and opaque while its content is positioned toward the stage; this preserves
 the original covered-render skip assumption. No new renderer, perpetual animation, image request or service. Original
 menu/panel motion is reused with reduced-motion support. DOM summaries update only when values change.
- Business-rule drift found during UX audit is corrected: private rooms do not appear in directory
 APIs/UI or publish heartbeats. Known-code host approval stays. See PRIVATE-ROOM-REVIEW.md.

Initial browser run passed all12 fresh/Resume layout cases and robot/name/return/input flows before its performance
measurement hit a test-only ReferenceError: syncBroadcastHome is deliberately private to the bundled IIFE. The fixture
now measures actual public nav calls instead. No production helper was exposed to satisfy the test. Final rerun passed below.
Visually inspected1366x768 and390x844 screenshots. New tests/broadcast-home.mjs covers laptop/phone geometry, original
routes/Resume, actual robot changes, context-sensitive chooser return, identity, keyboard/controller and first visit.
Other business rules/roles/exceptions and preexisting server-room branch gaps are in UX-FLOW-REVIEW.md.

## Final acceptance

- Final build and module syntax validation pass. Diff/scope checks preserve core simulation, robot/editor modules and
 the already committed DS policy. No physics, scoring, gameplay controls or in-match HUD edits in this follow-up.
- tests/broadcast-home.mjs passes12 layouts:1366x768,1440x900,1280x720,1280x600,390x844,360x640, each fresh and with
 Resume. Actual keyboard/controller shortcut activation, all original routes/Resume, contextual chooser return, real
5829→9995 selection, welcome Continue/Skip, name editing (including Settings), image-error fallback and simulated
 unavailable Storage API pass, zero page errors.100 real nav calls took47.2ms total CPU in the final run, not FPS.
- tests/team-theme.mjs passes24 screen/viewport cases, authentic colors/logos, names/numbers-only credits, highlight,
 forced colors and zero page errors.40 mixed nav calls averaged3.14ms, max7.3ms CPU.
- tests/leaderboard-team-colors.mjs passes original renderer order/replay URLs, gold/silver/bronze/current-driver
 contrast>=4.5 and desktop/phone bounds.5000 style reads4.3ms CPU.
- Existing menu-polish passed six connection layouts, three initialized-loader fixtures, native code editing/Enter,
 highlight and real interrupted/reduced-motion transitions. Loader/home credit gutters are now actually aligned.
 Mixed navigation averaged6.3ms. Existing multiplayer-review passed three viewports/six layouts with zero page errors;
 mean10.27ms/max17.8ms CPU. Existing rooms-ui passed public-only paging/focus/unavailable state and the full original
 known-code approval/deny/expiry/disconnect/full/match/session/async-robot guards. These network services are fixtures.
- Both privacy API suites, publication/race VM, existing public-room API, real local HTTP/SQLite adapter, both DS-only
 leaderboard API tests and exact source scope pass. Panel/utility motion VM suites pass. Secret scan reports zero
 candidates (heuristic only); no public database writes or external-peer messages were made in tests.

Review refinements: Loader credit misalignment was corrected with a shared responsive gutter. Enter on the new side
card initially fell through the older quiet-home handler to Singleplayer; explicit focused utility activation now
uses its real handler, and both keyboard and controller activation are tested. Unavailable storage shows a notice only
after a real failed probe, with no promise of persistence. The decorative field can fail without disabling navigation.

Visually inspected laptop/phone screenshots under ignored dist/ui-review. Current code is saved on codex/ui-redesign.
The preview receipt below records the exact source/build and deployment URL. This task does not push main or promote production. This preview
retains the UI branch's older gameplay/network lineage. Live dedicated-server rooms and hardware FPS/controllers
are not certified here; matching main/server integration is required before production rollout.

## Verified preview receipt

- Preview source: `28ae253d2eb860a0a798fb3a2004c663676c18a9`, branch `codex/ui-redesign`.
- Build: `c089546c272c` (v1.319). Hosted HTML SHA1: `615c7ba47b14af2e5682291d0678778f731cf1bd`.
- Deployment: `dpl_3GuSwrDwG3vbzSsp276vvwB6VKz3`, READY, target null (preview).
- Immutable URL: https://drive-trainer-5829-k3jz3nj36-davidcuizhh1-2945s-projects.vercel.app/
- Review alias: https://drive-trainer-ui-c089546c272c.vercel.app/
- The authenticated share link is in chat only, expires November13,2026 at05:15:59UTC. No share secret is in Git.
  The fetch helper had already created its own short-lived link on the immutable URL; a separate review alias received
  the requested seven-day link without changing project protection or any production alias.
- Shared URL returns HTTP200 and the expected build/home markers. Immutable HTML/version fetches also return200;
  DS-only cache/policy, privacy filtering, original logo and image/storage-error fallback markers are present.
- Production advanced concurrently from the earlier observed build to `f17fc893933e`; remote main observed
  `a0d707891a5cd8fb3eabe10fc097890714c4e669`. This task did not push main, promote a deployment or move its aliases.
- This receipt is a docs-only follow-up commit. The preview remains the tested source commit above; no rebuild is
  needed for these notes. Sanitized machine receipt is ignored `dist/ui-review/broadcast-preview-release-state.json`.
