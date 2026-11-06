# Team color update — November5,2026

Owner-authorized scope: update `codex/ui-redesign` and give a preview link. Do not merge/push main or promote production.
Based on Luqman's latest `f0bf1e1`. No physics, gameplay, API, scoring, room protocol, controls or scene code changes.

- Added a final bundled `src/team-theme.css`: AwtyBots green #075F31 and gold #C6A648; supporting ITKAN navy #023375 and
 blue #1AA7F7. Dark forest/charcoal surfaces retain the grounded feel. Selections, launch actions, progress, headers,
 connection cells/cards and focus have purposeful color. Alliance and referee colors retain their existing meaning.
- `build.py` restores authentic `assets/logo.png` rather than the monochrome SVG. ITKAN uses its existing mark with the
 supplied blue fill. No generated artwork, scene overlay, continuous animation, frame callback or service dependency.
- Team credits retain names/numbers only. The owner rejected extra developer/partner labels; they are removed.
- Luq already restored basic medal rows. `screen-leaderboard.css` strengthens scoped gold/silver/bronze rank and score
 colors, muted fills and a3px medal stripe. Current-driver tint remains readable and does not erase medal identity.
- Updated DESIGN/PRODUCT/UI-BRIEF/CLAUDE guidance so older neutral-only instructions cannot undo the user's palette.

Validation (serial Chromium, local built app, vendor scripts; no live scores/room writes):

- Normal `python3 build.py` passed assembled JavaScript/module syntax checks.
- `tests/leaderboard-team-colors.mjs dist/vercel`: original lbLoad renderer, mock entries; gold/silver/bronze, all three
 current-driver positions, unchanged ordering and replay URLs, desktop/phone bounds, all podium text/rank contrast>=4.5.
 Five thousand computed-style reads took7.5ms in the latest completed run. This is a CPU sample, not FPS.
- `tests/team-theme.mjs`:24 actual screen/viewport checks (1440x900,1366x768,390x844), palette tokens, colored logo,
 names/numbers without role labels, single active highlight, forced colors and zero page errors.40 navigation calls
 averaged2.25ms, max5.9ms in the latest completed run; this is handler CPU time, not GPU FPS.
- Existing `tests/rooms-ui.mjs` passed compact public/private directory, paging/focus and original host admission,
 approve/deny/expiry/disconnect/full/match/session/async-loading guards at three sizes. API/Peer transports are fixtures.
- Existing `tests/menu-polish.mjs` passed six connection layouts, three initialized-loader fixtures, code editing/paste/
 prefill and exact-once Join, pointer/keyboard highlights, real forward/reverse/interrupted/reduced-motion transitions,
 shade-based Settings and unique IDs. Its former same-color assertion now verifies the unchanged highlight geometry
 plus the explicitly requested supporting navy/blue connection colors. Navigation averaged7.77ms in that run.
- Existing panel-motion and utility-motion VM suites pass. Heuristic credential scan:456 text files,32 generated,
 zero candidate findings. It does not certify Git history or external settings.
- `git diff --exit-code f0bf1e1 -- src/sim_src.html src/robot_editor.js src/robot_import.js src/robot_cad.js cf/worker.js deploy/api`
 passed. Final diff review and git diff --check pass.

Visually inspected desktop home, setup, Settings and medal screenshots, plus phone home/Online. Caught a phone-only
outline spanning the home's presentation padding; moved it to the actual inner menu card. Strengthened connection-card
selectors so inherited neutral panel rules cannot erase the navy fill. Final24-screen and medal browser reruns passed after these refinements, with zero page errors.
Screenshots and local JSON results live under ignored dist/ui-review. User requests a Vercel preview at completion.
Preview is the UI branch; latest main physics work is intentionally not merged into it. Physical controllers and live
remote peers are outside this styling verification. Existing production is left unchanged.

## Published preview

The reviewed UI is committed as `a178bb102a8adaa1994b315cf53bca280a70d40d` on `codex/ui-redesign`.
Vercel preview `dpl_4HHJ5W91nzX7VD14XcDYWqm6n7DS` is READY, build `92eaa40623ac` (v1.315), target preview,
with no production aliases. Authenticated deployment URL:
https://drive-trainer-5829-dsqrbp7s2-davidcuizhh1-2945s-projects.vercel.app/

A7-day share link was supplied to the owner in chat; its access token is deliberately not stored in Git. The exact
share URL returned200 and the expected build. Preview HTML/version checks returned200 and confirmed palette, medals,
colored logo and absence of role-label code. Canonical production stayed at build973020ad8c10; remote main stayed
9c359f4. This receipt-only documentation commit does not change the already verified UI bundle.
