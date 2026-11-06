# Quiet home correction — November 5, 2026

The owner rejected the previous cinematic home for its resemblance to another game and its information overload.
The reference was a full-field arena view with a left navigation rail; neither composition is used here.

## Change

- Centered Drive Trainer identity on an opaque charcoal/forest canvas; no arena image, slogan, field geometry labels,
  robot summary, name chip or ranking explanation on the launch screen.
- Two equal, side-by-side Singleplayer/Multiplayer tiles, tinted Awty green/ITKAN navy. Robot, Leaderboard, Replays
  and Settings form the smaller tools row. Original buttons/handlers stay; Resume remains available mid-session.
- Robot → Choose robot uses the existing team/community chooser, then returns home. Setup-origin robot selection
  returns to setup. Import robot and Autos remain in Robot. The first-visit name dialog and Skip stay; name edits are
  in Settings. Ranked DS/stock rules stay on setup/results; no game mechanics or eligibility rules changed here.
- Root arrows/D-pad follow the actual two-/four-column layout, including conditional Resume. What's new works with
  keyboard Enter and displays AwtyBots · ITKAN at the bottom right, names only.
- Existing module names broadcast-home.* are retained to avoid build/integration churn. Original submenu/panel motion,
  reduced motion, loading, colored logos and medal styling remain. No dependencies, new renderer, service or per-frame
  work. The opaque home covers gameplay while the existing covered-render skip remains valid.

## Verification

- Build and module syntax checks pass. tests/broadcast-home.mjs passes 12 fresh/Resume layouts at 1366×768,
  1440×900, 1280×720, 1280×600, 390×844 and 360×640. Centering, side-by-side play choices, all original routes,
  contextual robot return, actual robot swap, Settings name edits, welcome Continue/Skip, image/storage failures,
  keyboard/D-pad activation and the bottom-right two-team news footer pass with zero page errors.
- tests/team-theme.mjs passes 24 screen/viewport checks, authentic palette/logos/credits, highlight, forced colors,
  bounds and zero page errors. Forty mixed navigation calls average 2.56ms, max 5.4ms CPU, not FPS.
- Existing tests/menu-polish.mjs passes six connection layouts, three initialized-loader layout fixtures, native code
  editing/exact-once submission, single highlights, all panel transitions including reverse/interrupted/reduced-motion,
  and unique IDs. Three measured panel nav calls average 7.53ms CPU. Shared footer tokens were corrected after this
  suite caught loader/home credit misalignment; the suite then passed without weakening its alignment checks.
- Existing source-scope test passes, and exact git comparison against 4084942 confirms no core simulation/editor,
  physics or leaderboard handler changes in this correction. Heuristic scan: 465 text files including 32 generated,
  zero credential candidates; this is not a Git-history or external-settings guarantee.
- Latest focused home rerun after final card/footer CSS refinement passes, zero page errors; 100 nav calls take
  48.5ms total CPU. Laptop/phone home and news screenshots visually inspected in ignored dist/ui-review.

Browser suites run sequentially. Local APIs/transports in UI fixtures are bounded mocks; tests do not post public
scores or contact external peers. The independent footer helper hit account limits; parent completed the footer.

## Delivery and limits

UI branch codex/ui-redesign + refreshed Vercel preview only. No main push or production promotion. This older UI branch
still needs integration with main's newer dedicated-server implementation before production. Physical controllers,
hardware FPS and real external peers are not certified by the UI fixtures.

## Verified preview receipt

- Source `0b05fc242324de080f174fb34a8587a84dc46cc3`, pushed only to `codex/ui-redesign`.
- Build `0d7f3b605487`, v1.321. HTML SHA1 `f14975ece5a5cebaddd93ad2196401ea8b52d782`.
- Vercel deployment `dpl_3CBmiSdANMFkg7mgFJcE76yMpsiq`: READY, target null (preview), no production aliases.
- URL: https://drive-trainer-5829-7ve3dvpm5-davidcuizhh1-2945s-projects.vercel.app/
- Seven-day share link is in chat only; expiry November 13, 2026 at 14:11:50 UTC. No share token is committed.
- Shared URL returns HTTP 200 and the expected build, quiet launcher, both-team footer and existing DS-only policy.
  Old slogan/robot-card construction is absent. The code remains an opaque static home, with no added runtime service.
- This receipt is a docs-only follow-up. The hosted bundle remains the exact source above; no rebuild for receipt notes.
  Sanitized machine receipt is ignored `dist/ui-review/quiet-preview-release-state.json`.
