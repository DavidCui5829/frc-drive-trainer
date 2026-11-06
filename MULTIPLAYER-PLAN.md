# Multiplayer navigation and rooms — current 2026-11-05

Starting point: pulled `origin/codex/ui-redesign` with a clean working tree, fast-forwarding to `6bd83c9` before implementation. Read AGENTS.md, CLAUDE.md and README.md. Preserve the new static field background and all simulation behavior. This update remains local unless the owner separately authorizes a push.

## Acceptance

- Splitscreen and Online expose no sibling or section tab strips. Robot/alliance/station/field/lobby/start controls remain reachable at desktop, short laptop and compact phone sizes.
- Setup spacing follows its actual content, with useful field sizing and no empty retained card regions. Small screens may scroll content internally instead of hiding features behind tabs.
- Multiplayer includes separate Online and LAN destinations. LAN owns existing network diagnostics and explicit local-address permission controls; describe the existing internet-signaling requirement truthfully.
- Online automatically displays public/private rooms above its connection options in one compact home-style card. Maximum width 440px; height stays within min(70dvh, 640px) and 16px below the home header. A bounded list shows one public and one private room per page, with pagination only when needed; complete rows and connection actions must remain visible. No separate oversized room screen or Browse action. Driver name is an inline sanitized 20-character textbox; hosting, join-by-code and room loading/error/empty states work.
- Private requests stay outside seats/snapshots until the host approves; rejection, cancellation, disconnect, full rooms and expiration are handled. Existing public-room clients remain compatible. Test both backend room stores without modifying live services.
- Main-card → Online-card → room-list width/height transitions are smooth and reversible, cancel safely on rapid navigation, and become immediate under reduced motion.
- LAN follows the same plain home-card visual style and inline-name editing. Permission explanations remain explicit; diagnostics cannot stretch the card above the home header.
- Regenerate the static1920×1080 background from the actual field only: no crowd, stands, rigging, curtains, officials or robots. Keep field/carpet and both alliance hubs lit, with gameplay source unchanged.
- Home H/Y and empty-focus Enter cannot accidentally reveal a controls/game screen. Explicit Settings Controls and gameplay controls remain available.
- Keyboard/controller navigation and Back routing follow the visible screens. Preserve unique DOM IDs and original simulation/editor source.
- Build, relevant unit/API/browser tests and protected-source checks pass. Review and capture desktop/mobile screens. Report actual limits; live remote peers and cross-PC reachability need separate evidence.

## Resume — 2026-11-05

- Restyle the original broadcast data nodes toward the supplied 2026 reference: broader Inter typography, white central clock, alliance and team panels, outer fuel counters/arrows. Preserve scores, clocks and teams.
- Auto has no Teleop shift strip. Teleop phase 1 displays Transition, phases 2–5 display their numbered shifts, and phase 6 displays Endgame; these are presentation labels only.
- Rename visible Practice match terminology to Singleplayer across setup, Settings, pause/results, replays, leaderboard and arena display. Preserve internal match IDs, saved scores, user names and input values.
- The local room directory uses the actual Worker rooms handler with in-memory SQLite; it resets on server restart. Other local APIs remain 503. This adds no persistent store, secret or deployed service, and does not replace PeerJS signaling.
- Latest field-only capture and all three geometry checks passed, with normal static build restored. Original metal frames/mounting brackets remain; 1,720 metal triangles retained (745 upper blue / 715 upper red), 247 black net triangles removed, 0 holder removals, source-geometry hash unchanged. The menu image has no venue/crowd/robots.

## Verification checkpoint

- Passed: core/API checks, `node tests/multiplayer-review.mjs`, `node tests/broadcast-review.mjs`, and the field capture/geometry checks above. The room-row clipping correction passed `node tests/rooms-ui.mjs` at all three sizes with the real admission path; the full Multiplayer review also passed again.
- Final normal build `dfb55857ce5b` passed. The complete room/admission rerun passed delayed model loading followed by match start or peer/code change: no driver context or welcome is created, and the connection closes with a clear reason. The approved hello is bound by WeakMap to its host peer/code and checked before every original seat retry, with cleanup on admission/close/leave.
- Relevant bounded checks include `node tests/api/rooms-private.test.cjs`, `node tests/rooms-private-api.mjs`, `node tests/local-rooms.mjs`, `node tests/singleplayer-labels.mjs` and `node tests/multiplayer-scope.mjs`. Browser suites run sequentially.
- Source scope is the pulled `6bd83c9`: simulation, robot and core editor files remain unchanged. New admission guards run before the existing room protocol; display-only phase labels do not change timing/scoring.
- Protected-source, home-overlay and local-rooms checks passed. The final heuristic credential scan found 0 candidates across 431 text and 32 generated files; this does not certify Git history or external secrets.
- The owner subsequently authorized committing and pushing this verified update to `codex/ui-redesign` in the original repository. No deployment or main-branch push is authorized.
- Physical controllers, live remote peers, cross-PC reachability and arbitrary CAD pose limits remain unverified by these fixtures.

## Ownership

- Multiplayer entry/LAN/setup layouts: `drills_elastic`, new multiplayer-menu module plus fit CSS.
- Room browser/private admission/room metadata APIs: `plan_elastic`, new room modules and room API sections only.
- Unsolicited home screen/input paths: `poppins_font`, scoped home-input fix and tests.
- Integration/build wiring, full browser review, source-scope checks and handoff: parent.
- Field-only static background and local ephemeral room-directory adapter: `poppins_font` in a separate follow-up wave.
- Broadcast HUD: `drills_elastic`; universal Singleplayer labels and this documentation handoff: `plan_elastic`.
