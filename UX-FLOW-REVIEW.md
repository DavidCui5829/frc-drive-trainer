# Main-menu workflow review — November 5, 2026

Scope: the owner's cinematic competition-broadcast direction, primarily a1366×768 laptop, and the owner's full process
brief. The initial audit below guided implementation. Actual final browser/API evidence is in BROADCAST-HOME-REVIEW.md
and PRIVATE-ROOM-REVIEW.md. Welcome, contextual chooser return, current-state summaries and unlisted private rooms are
now implemented/tested; the initial drift items1–3 below record the old behavior. Server integration remains a branch gap.
Preserve AwtyBots green/gold, ITKAN navy/blue, authentic marks and names/numbers-only credits. Delivery remains the UI
branch plus preview; no main merge or production promotion.

## Overall process and main-menu purpose

The intended loop is **pick a robot → practise/play → review results → improve**. First visit is welcome/name → main.
Returning drivers need their actual selected robot, a clear solo/multiplayer choice, and Resume when a session exists.
The main menu is the task chooser in this loop. Robot preparation, standings, replays and Settings support the two play
choices; they should remain discoverable without competing with them.

Broadcast styling should establish the game/season and organize those choices. It must not imply a live event,
available room, successful connection, loaded model, ranked attempt or saved progress that the application has not
actually reported. No new menu renderer, perpetual animation or fabricated telemetry is needed.

## Users and responsibilities

These are workflow roles, not badges to add to the UI. The same person can perform several roles.

| User/context | Responsibility | Main entry and next steps |
|---|---|---|
| Driver, primary user | Pick the robot/activity, configure the session, drive, interpret results and improve | Welcome/name → main → robot or Singleplayer/Multiplayer → setup → play → results/replay → repeat |
| Host or room leader | Create a room where applicable, manage admission, and start/end matches when authorized | Multiplayer → host/room entry → lobby → authorized match controls; preserve current room/session |
| Joiner | Find an eligible public room or enter its code, wait for admission, drive only their assigned robot | Multiplayer → directory/code → connection/wait state → lobby → host/leader-started match |
| Robot importer | Supply valid CAD/identity, correct mechanisms/geometry, test a draft and submit for approval | Robot → Builder → CAD intake → subsystems/settings/test → local draft or submission |
| Server operator | Keep the server host reachable and compatible; diagnose service/tunnel state | Existing server tooling/operational controls, not a new public main-menu role picker |
| Coach/reviewer | Review runs, compare appropriate boards, inspect replays and choose the next practice focus | Leaderboard/Replays → robot/board/run → playback/review → return to training |

## Before/after screens and information needed

| Step | Before → screen → after | Important information and next action |
|---|---|---|
| First visit | Loader/welcome/name → main | Identity, purpose, current robot and play choices. Keep original sanitizer/Skip behavior unless the owner changes that rule; a skipped name is not ranked eligibility. |
| Robot choice | Main/setup → chooser or import → loaded selection/main per the owner's brief | Actual team/name, kind, capacity and size when available; draft/published/ranked status; honest loading/error state. Do not imply choosing a tile launches a match. |
| Solo setup | Main → Singleplayer submenu → setup/Drills/Training plan → driving | Match/free drive, real robot, alliance/station, legal start position/heading, trench constraints, camera choice and explicit launch. Detailed rules belong here. |
| Multiplayer entry | Main → Multiplayer → Splitscreen/Online/LAN → connection or setup | Correct mode, required input/network prerequisites, truthful loading/empty/error state, then the real room/lobby. No fabricated online count or success badge. |
| Room | Connection/admission → lobby → authorized match start → results/lobby | Code, participants, leader, server/browser host and link/ping where actually known; seat/robot restrictions and a clear next step. |
| Import | Robot → CAD intake → subsystem/settings/test → local draft/submit | Same-assembly stowed/extended requirements, identity, upload/compare progress, missing mechanisms, size limits and recoverable errors. |
| Gameplay | Legal launch → match/free drive/drill → results | Keep the HUD minimal and accurate: real score/clock/phase, fuel, essential drive state and relevant faults. Existing controls remain available. |
| Results | Completed attempt → results → retry, lobby, main or replay | Actual outcome, whether rank counted and why, save/retry state, and replay availability. Do not present refusal/offline saving as success. |
| Review | Main/results → per-robot leaderboard/replay → improve | Correct board/robot, eligible recorded score/time, top-run replay where present, playback controls and a predictable return route. |

## Business rules from the owner's brief

- Preserve the six normal main actions and conditional seventh `#hResume`. Resume continues the existing session;
  displaying home must not restart, launch, silently select a robot or modify a match.
- Ranked matches/drills require **Driver Station view for the entire attempt**, stock configuration, an eligible robot,
  correct field and driver name. Chase/Overhead use disqualifies the attempt even after returning to DS. Boards remain
  per robot; top-ten replay rules stay intact. A concise cue is enough on home; setup/results carry the explanation.
- Public online rooms support at most six drivers and compatible versions. Seats/robots change between matches.
  Match controls belong to the authorized host/leader; the longest-present driver leads a server room.
- Per the latest brief, **private rooms are never listed and are always browser-hosted**. Do not advertise a private
  directory or server-hosted private room as compliant. Existing branch behavior differs; see the drift list below.
- Drafts remain local and unranked; community robots must be approved before published use. New CAD intake requires
  identity and successfully parsed/compared poses. Replacing the base invalidates its old comparison; exported physical
  travel limits remain the exporter's responsibility.
- Preserve native input editing, exact-once code submission, route history/Back, pointer/keyboard/controller actions,
  focus containment and reduced-motion behavior. Alliance/referee colors retain their meanings.
- Preserve existing update deferral during an active match. A new UI build must not interrupt driving to force reload.

## Exceptions and recovery

| Situation | Required behavior/presentation |
|---|---|
| Field image/font/logo fails | Solid fallback surfaces keep text/actions readable; play navigation is not blocked by decorative assets. |
| Saved robot removed/unknown or model fails | Use the actual `rkey()` fallback and safe metadata; show the real loading/failure state, not a stale5829 or Ready badge. |
| Robot changes in Settings/chooser | Refresh the summary through existing synchronization; no polling/model renderer. A model is loaded only after the original load callback succeeds. |
| Existing session returns to main | Fit Resume along with all normal actions and footer; distinguish continuing from starting another activity. |
| Stale, closed, full or in-match room | Preserve actionable original reason and safe Back/retry; refresh real directory state, not optimistic availability. |
| Version mismatch or required reload | Explain the compatibility/reload reason and preserve the active-match deferral. Do not disguise it as ordinary connection progress. |
| School browser/network, relay or hotspot failure | Show the actual link/error where known. Do not promise LAN/direct connectivity or imply a hotspot guarantees success. |
| Server offline | Preserve the existing intended browser-host fallback where implemented. Do not display Server online without confirmed data. |
| Storage blocked/unavailable | Do not claim settings, draft, personal best or replay is saved. Keep navigation functional and retain the original error/recovery path. |
| Controller absent/disconnected | Preserve input warnings and safe neutral behavior/alternative assignments rather than hide required setup actions. |
| CAD invalid, movement missing or model oversized | Keep source/context recoverable, show the exact missing requirement/limit and lock only the invalid progression. |
| Score/replay API offline, run refused or robot removed | Preserve local results and explain counted/not-counted/save status. A refused record must never receive a success visual. |
| Private admission pending/denied/expired/session changed | Do not show joined state or transfer robot/game data before actual authorization; provide reason and retry/back. Existing branch admission checks are useful, but do not make its private directory compliant. |

## Initial branch drift and remaining integration

The current UI branch is based on Luq's redesign, not a merge of all latest main gameplay/network work. The new process
brief is authoritative, but the following are **not already implemented merely because the main menu looks finished**:

1. `room-browser.js`/Online currently show public and private listing groups. That conflicts with “private rooms never
   listed”. Current local private-directory tests certify the older behavior, not the new privacy requirement. Do not
   fix room protocol/backend behavior accidentally during homepage styling; track the functional follow-up explicitly.
2. The original chooser `#rGo` handler swaps then calls `nav('single')`. The owner's desired process says load the robot
   then return to main. Any new return-to-main behavior is an explicit navigation change and needs its own route test.
3. The original first-name prompt opens on first Singleplayer/Multiplayer entry, not before main. The requested new
   welcome/name → main sequence supersedes that presentation timing; reuse the existing dialog and sanitizer.
4. Server leader, automatic server/browser fallback and current relay behavior require checking current main/server
   implementation before claiming them for this older UI branch. A static menu frame proves none of those states.
5. Camera eligibility is client-reported, as before; DS-only checks are not authoritative verification of every remote
   player's view. Existing published scores are not wiped by the new policy.

## Main-menu implementation priorities

1. Identify Drive Trainer, REBUILT and season. Authentic team marks and names/numbers provide identity without the
   developer/partner labels the owner rejected.
2. Emphasize Singleplayer and Multiplayer, retain Robot/Leaderboard/Replays/Settings and conditional Resume, and make the
   next step obvious through hierarchy rather than extra onboarding panels.
3. Show actual selected robot with a clearly named chooser shortcut and relevant verified profile information. Safe
   fallbacks for imported/draft/removed robots are required; a cosmetic summary must not override selection state.
4. Preserve the field as presentation, with no fake LIVE indicator, mock room count or arbitrary progress/statistics.
   Keep detailed network/import/score errors at their real workflow steps, and keep them visible when those steps open.

## Acceptance checklist

- Verify1366×768 first, then1440×900, a shorter laptop and390×844. All normal actions, conditional Resume, footer and
  modal dismissal remain visible or intentionally scrollable; no decorative frame spans mobile presentation padding.
- Exercise all six entry routes, first-visit Continue/Skip, name edit, Back from every subsection and returning from
  Settings. No navigation action may accidentally launch, post a score, request microphone access or restart a match.
- Preserve original button nodes/data-nav handlers and test pointer, Tab/Shift+Tab, arrows, Enter/Escape and controller
  routing. A root-home utility shortcut must not become pointer-only in subcategories: their focus scope is
  `homeSubmenu`. Hide/disable it outside root home or integrate its focus deliberately.
- Test selected-robot text after a real swap, missing key and community/draft metadata. Existing `syncMenu` is the
  event-driven refresh hook already called by swaps, Settings and nav. `rkey()` supplies the actual fallback.
- Test active-session return/Resume and an explicitly new session. Test chooser load/return behavior and name-prompt
  timing if changed to meet the new brief. Verify source exceptions are scoped to those authorized navigation changes.
- Retest actual empty/loading/error/paging and admission controls with bounded fixtures. Record private-directory and
  server-flow drift separately; do not silently redefine the new owner's rules to match old assertions.
- Preserve DS-only qualification and per-robot/podium/replay behavior. Check setup/results copy against real behavior.
- Inspect desktop/phone captures, contrast, focus, forced colors and reduced motion. Measure actual navigation/summary
  CPU and verify no new perpetual RAF, timer, polling loop or menu WebGL renderer.

Evidence: source inspection of `menu-ui.js`, `home-input.js`, `multiplayer-menu.js`, `room-access.js`,
`robot-builder-gate.js`, `update-defer.js` and original nav/robot/leaderboard paths in `sim_src.html`. No browser runs,
code edits or production actions were performed for this audit. Physical controllers, live remote peers, blocked
school browsers and arbitrary CAD exports require separate verification; local UI fixtures cannot certify them.
