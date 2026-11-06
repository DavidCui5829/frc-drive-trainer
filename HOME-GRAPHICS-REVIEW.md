# Home graphics follow-up — November 6, 2026

The owner found the quiet home too bland and requested graphics. Keep its simple decisions and minimal text, while
adding authentic robot imagery instead of restoring the rejected arena/left-navigation composition.

## Implementation

- Authoring-only tools/capture-home-robots.mjs clones the original assembled 5829/9995 stock robots into a separate
  lit scene and captures transparent images. Existing CAD, stock materials, bumpers and geometry stay intact. The tool
  checks source assembly fingerprints before/after capture; production does not include this renderer/tool.
- Two static robot images flank the launcher on wide screens. Small screens show one compact image above the title.
  Team-color ambient backgrounds and technical rings provide structure without extra labels/stats.
- Decorative art is aria-hidden and pointer-events:none. Assets decode asynchronously, do not gate loading and have
  error handlers. The title, all six original actions, conditional Resume, root navigation and two-team news credit stay.
- Forced colors removes decorative imagery. No new dependencies, service, runtime WebGL scene or perpetual animation.

## Validation

Original CAD capture passes source-fingerprint preservation, realistic dimensions (5829:0.886×0.556×0.886m;
9995:0.823×0.570×0.950m) and nonempty alpha-coverage checks (391,639/405,874 pixels). The authoring camera explicitly
decodes normalized integer vertex attributes for three r128 CPU framing, without altering CAD data. Initial oversized
CPU bounds produced an unusable first capture; the normalized read corrected it and both assets were regenerated.

The combined build passes. tests/broadcast-home.mjs passes16 fresh/Resume layouts at2048×1110,1366×768,1440×900,
1280×720,1280×600,1024×768,390×844,360×640. Original flows/input/name/robot/Resume/storage/image failures remain tested.
Graphics are decorative, visible with original960px assets, flank controls and do not intercept input. A fresh390px
page verifies the unused9995 image is not requested. 100nav calls take47.8msCPU, not FPS; zero page errors.
Laptop/desktop/phone screenshots visually inspected. Scope check passes. Tests run serially with bounded API fixtures,
without public scores or external peers. Final review refinements and final artifact verification follow in the release receipt.

## Delivery

Save on codex/ui-redesign and provide refreshed Vercel preview only. No main push or production promotion. The UI
branch retains its older network lineage; latest main/server integration remains a separate prerequisite to production.

## Final review acceptance

Published Impeccable guidance was applied through independent visual and technical reviews; see
IMPECCABLE-DESIGN-REVIEW.md for actual provenance and pre-fix findings. Final home regression passes18 fresh/Resume
layouts including320px, all routes/flows, graphics/failure behavior and keyboard/controller checks with zero page
errors. Visible arrow bounds, complete labels, footer non-overlap and actual keyboard outline are asserted. Narrow
utilities form two rows; decorative arrows are omitted only on the smallest widths. Final100-nav measurement54.7ms
CPU, not FPS. Team-theme passes24 screen/viewport cases, mean2.815ms/max8.3ms for40 mixed nav calls. Existing menu-polish
passes six connection layouts, three loader fixtures and all actual forward/reverse/interrupted/reduced-motion
transitions, with unique IDs. Exact source scope passes; core simulation/robot/editor/leaderboard handlers matchdf2f0bf.
Heuristic scan:469text files including32generated, zero credential candidates. These are scoped checks, not hardware
FPS, controller or live-peer certification. Final desktop/phone home and HUD screenshots visually inspected.

## Verified combined preview

Source `41145d0e2ce08280a7c7d565700b5259f893e71a`, branch `codex/ui-redesign`, build `83ca7b453bc1` (v1.323).
Deployment `dpl_6udq1f27kimHeSgLes9F1jLEwfNR` is READY, target null (preview), no production aliases.
URL: https://drive-trainer-5829-4v2cm66vk-davidcuizhh1-2945s-projects.vercel.app/
All37files supplied by verified SHA1/size; final HTML SHA1 `dc3262baf33064a98d9b5d2beea53ff653a779ce`.
Shared URL and version return HTTP200 / expected build. Hosted markers confirm both CAD assets, shared scoreboard,
higher-contrast red, explicit final-scoring status and AwtyBots · ITKAN credit. Share token stays in chat only and
expires November13,2026 at14:59:04UTC. This receipt commit is docs-only; preview remains the tested source above.
No main push, production promotion, Cloudflare deployment or public-score write occurred in this task.
Sanitized machine receipt: ignored dist/ui-review/art-score-preview-release-state.json.
