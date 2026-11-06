# Broadcast main menu — active November5,2026

Owner direction: cinematic competition broadcast, mainly laptop; preserve AwtyBots green/gold and ITKAN navy/blue.
Use the supplied seven-part process brief, not aesthetics alone. Loop: pick robot → practise/play → results → improve.
Update the UI branch and preview only. No main/production merge.

Implementation checkpoint (acceptance still running):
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
- Business-rule drift found during UX audit is being corrected separately: private rooms must not appear in directory
 APIs/UI or publish heartbeats. Known-code host approval stays. See PRIVATE-ROOM-REVIEW.md.

Initial browser run passed all12 fresh/Resume layout cases and robot/name/return/input flows before its performance
measurement hit a test-only ReferenceError: syncBroadcastHome is deliberately private to the bundled IIFE. The fixture
now measures actual public nav calls instead. No production helper was exposed to satisfy the test. Full rerun pending.
Visually inspected1366x768 and390x844 screenshots. New tests/broadcast-home.mjs covers laptop/phone geometry, original
routes/Resume, actual robot changes, context-sensitive chooser return, identity, keyboard/controller and first visit.
Other business rules/roles/exceptions and preexisting server-room branch gaps are in UX-FLOW-REVIEW.md.
