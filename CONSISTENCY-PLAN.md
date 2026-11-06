# Settings-family consistency work

User-approved reference: current Settings screenshot. All functional popup pages inherit its opaque charcoal surfaces, DM Sans headers, consistent row controls and footers. Root owns the shared window/perspective contract, build integration, testing and visual verification. Perspective is subtle and static; narrow/reduced-motion layouts flatten for readability. Simulation, robot behavior, scoring and in-match HUD remain protected.

| Leaf | Agent | Exclusive files | Wave |
|---|---|---|---|
| Replays | screen_replays | src/screen-replays.css | 1 |
| Leaderboard | screen_leaderboard | src/screen-leaderboard.css | 1 |
| Autos | screen_autos | src/screen-autos.css | 1 |
| Settings | screen_settings | src/screen-settings.css | 2 |
| Import robot | screen_import | src/screen-import.css, src/screen-import.js | 2 |
| Update dialog | screen_update | src/screen-update.css | 2 |
| Singleplayer fit | fit_single | src/fit-single.css, src/fit-single.js | 3 |
| Splitscreen fit | fit_split | src/fit-split.css, src/fit-split.js | 3 |
| Online fit | fit_online | src/fit-online.css, src/fit-online.js | 3 |
| Integration | root | shared panel and fit helpers, build.py, tests, ledgers/docs | all |

Each agent must preserve existing IDs/handlers and avoid simulation/source assets. Root validates each result and resolves integration. Final checks are in CONSISTENCY-GATES.md and SHOWCASE-GATES.md.
