# UI redesign plan

Written after fetching origin/main and before implementation. Local branch: codex/ui-redesign. No push or deployment.

1. Preserve every simulation implementation and in-match HUD. Modify only menu markup, presentation, and navigation. Keep original element IDs, event handlers, preview canvases, field placement, robot selection, start/stop behavior, and networking.
2. Replace home with an editorial, full-viewport blue/gold liquid atmosphere, oversized light display typography, authentic team marks, and restrained glass navigation. 
3. Group Singleplayer (practice, drills, training plan), Multiplayer (splitscreen, online), Robot (import, autos); move Controls into Settings. Keep leaderboard, replays, news, resume, and controller navigation accessible.
4. Restyle pre-match singleplayer, splitscreen, and online using Elastic's blue widget headers, solid dark panels, compact controls, field preview, and status strip. Keep real values; no fabricated telemetry or connection status.
5. Apply shared blue/gold menu tokens, clear focus states, reduced motion/transparency fallbacks, narrow-width scrolling and wrapping. Adapt shadcn's accessible control/state patterns to the retained vanilla stack.
6. Build locally; verify grouped navigation and actual launches, field placement, robot switching, settings/controls, keyboard traversal, layouts, page errors, and menu timing. Inspect desktop and compact screenshots; deliver review images and local launch instructions.

Acceptance tracked in GATES.md. Optional real online session and physical gamepads require external peers/hardware; preserve existing networking/input code.

Approved amendments: support D-pad, bumpers, face buttons and Start across menu navigation; redesign loading-screen presentation with existing real progress and both team marks. Simulation source remains unchanged.
