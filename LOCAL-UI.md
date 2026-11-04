# Local UI preview

1. Install locked dependencies with `npm ci`.
2. Build with `node tools/local-build.mjs` (or the existing `python3 build.py` when Python is on PATH). Set `PYTHON` to an installed Python executable if needed.
3. Run `node tools/preview.mjs` and open http://127.0.0.1:5829.

Preview serves `dist/vercel` on port 5829 across local network interfaces. On this PC, open http://127.0.0.1:5829; another computer on the same network uses this PC's LAN IP (currently http://192.168.5.30:5829). Windows Firewall must allow the connection. The server returns a local-service message for `/api/*`; online rooms, leaderboard storage and submissions require the original hosted services. Local driving and menu configuration use the real simulator.

The welcome/name prompt opens on first entry to Singleplayer or Multiplayer, rather than after loading the home page. Continue and Skip both persist dismissal in this browser. Explicit name editing remains available.

Menu controller mappings: D-pad or left stick moves focus; A selects; B returns; LB/RB changes sections or tabs; X opens Settings; Y opens Controls; Start launches Singleplayer/Splitscreen or resumes an existing run. Settings sliders use left/right, and bumpers switch Settings tabs. Training plan supports D-pad/A/B and arrows/Enter/Esc. Existing driving controls remain unchanged.

Form controls participate in controller focus. Left/right adjusts native sliders, numbers and selects through their existing handlers; A cycles selects or toggles checkboxes. Text entry uses a keyboard.

UI verification: `node tests/redesign.mjs dist`. Screenshots and measured synchronous navigation timings are written under `dist/ui-review/`. The test loads real models, freezes only its own render loop after readiness to keep software-rendered UI checks responsive, and draws menu previews explicitly. It verifies configuration and launch handlers; it does not benchmark gameplay FPS or certify physical controllers/online peers.

`node tests/ui-scope.mjs` compares the original inline simulation scripts, in-match CSS/HUD, and robot modules against `origin/main`, allowing only removal of the UI startup-name timer. The UI is bundled separately through `build.py`.

Work remains on local branch `codex/ui-redesign`. Nothing pushed or deployed.

Current home uses a MoSim-style 3D arena/robot showcase; eight seconds stationary in an isometric view, then a drive-out/drive-in swap. No manual showcase controls or input hints appear on home. Pre-match Position robot mode shows controller/keyboard instructions. Splitscreen popcorn presets configure two starting poses only, with exact spacing in Free drive and existing match-line rules for practice matches. Pause overlay uses neutral styling; its original actions remain.

Menu sections share the same scene: Singleplayer opens Practice / Drills / Training plan; Multiplayer opens Splitscreen / Online; Robot opens Import robot / Autos. Leaderboard, Replays and Settings use readable foreground panels with the arena still visible around them. Elastic remains the detailed pre-match workspace.

Latest interaction: Singleplayer / Multiplayer / Robot transform the existing bottom-left home list in place. The selected category moves to the first row, its options follow, and Back restores the primary list. Header, field and robot remain visible. Reduced motion skips the short menu transitions.

## Current final direction (supersedes earlier motion/style notes)

Opaque narrow home card:260–304px,14px outer radius,8px inset,6px highlights. Real3D alliance-zone closeup; incoming robot from upper right,12-second turn, outgoing lower right. No2Drobot sprite. Settings-family opaque tilted panels across Replays, Leaderboard, Autos, Import and update dialog; compact/reduced-motion panels flatten. Pre-match layouts use sections at smaller sizes and room pagination to avoid page scrolling. Field cleanup/carpet is isolated from gameplay assets. See DESIGN.md for authoritative current tokens and behavior.
