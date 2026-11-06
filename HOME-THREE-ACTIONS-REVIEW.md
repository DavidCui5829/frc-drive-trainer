# Three primary actions and partner robot render — November 6, 2026

Owner direction: make Singleplayer, Multiplayer and Robots the big three; keep5829 left and use9128 right. The owner
also found the HUD too large; see SCOREBOARD-SIZE-REVIEW.md for the separate compact HUD change.

## Layout thesis and implementation

Title → optional quiet Resume → three equal primary actions → Leaderboard/Replays/Settings. The three categories have
matching importance, so the existing original buttons share one three-column row. At<=700px they form one vertical
stack; utilities stay a three-column row. No extra text, stats, mode or navigation layer was added. Existing Robot
button/handler now reads Robots, and still opens Choose robot / Import robot / Autos. D-pad/keyboard follows actual
three-column desktop or stacked portrait geometry; Resume remains a full-width conditional row.

Existing640px launcher is retained. Three~208px cells use20px labels/16px horizontal padding rather than the former
24px/24px, so labels and authored SVG arrows fit. Mobile cards stay large touch targets; short portraits compact only
decorative artwork/title spacing, preserving all actions and the footer. Robots carries a muted gold treatment next
to the existing green Singleplayer and navy Multiplayer. Focus, reduced motion, failure fallbacks and original controls
remain. Existing six destinations plus Resume stay intact.

Desktop artwork keys are5829 left and9128 right. build.py ships home-robot-9128.png instead of the old9995 image; the
latter remains an unshipped authoring artifact. Portrait retains the original single5829 illustration and avoids
requesting the unused right portrait. No new model/renderer/runtime robot profile is loaded by home.

## Impeccable layout process

Applied the now-available cloud Impeccable4.3.1 skill and its layout/craft-floor references. The local context and detect
launcher attempts both returned127 (path absent), so existing PRODUCT.md/DESIGN.md and browser/computed evidence were
used directly; no deterministic detector or overlay is claimed. No skill/plugin installation or hook changes were made.
Independent source/render layout assessment: /root/three_choice_layout_review. Mechanical/source assessment performed
separately by parent, after the layout assessment, using existing markup/CSS and the failed launcher evidence.

- Reading order/grouping: screenshot/source showed Robot secondary; it is now a peer of the two play choices.
- Rhythm: generous title separation, tight action rows and quieter supporting tools; original spacing scale retained.
- Structure: three genuinely equivalent primary categories; existing DOM order and handler identity preserved.
- Density: six choices grouped3+3, no descriptions/stats; conditional Resume stays visually quieter.
- Adaptation: equal primary desktop row, phone stack, three utilities, matching input groups; decorative art compacts
  before controls in short views.
- Extremes:320px,600px-tall laptop, Resume, image failure/storage failure and native name/settings flows remain covered.
- Source/render evidence: expanded tests assert all three labels/equal geometry, actual5829/9128 source assignment,
  complete labels, no footer/arrow collision, contextual robot return and actual keyboard/controller activation.

## First verification batch

Normal build passes. tests/broadcast-home.mjs passes18 fresh/Resume layouts (2048×1110,1366×768,1440×900,1280×720,
1280×600,1024×768,390×844,360×640,320×640), zero page errors. All original route/name/robot/Resume/error checks remain.
New desktop Robots activation and320px vertical navigation pass.100 nav calls take64.3msCPU, not FPS.
Compact scoreboard fixture passes7widths, real1000×80 desktop dimensions, centered splitscreen, complete team/logo
rows and all existing data/phase/contrast/arena-hook checks. Desktop/phone home and HUD captures visually inspected
together in one batch. No visual defect remained that warranted another style pass.

Final compiled-app regressions, source scope, saved source/build and preview receipt follow below.

## Scope

UI branch codex/ui-redesign and Vercel preview only; no main/production/Cloudflare deployment. Core simulation,
robot behavior, scoring, clocks and network protocol are untouched. The UI branch's older dedicated-server lineage
remains a separate integration item before production. Physical device/controller/screen-reader/FPS behavior is not
certified by these UI fixtures.

## Final integration checks

The compiled-app broadcast review passes21phase/viewport cases, zero page errors,100HUD updates9.3msCPU.
Existing menu-polish passes six connection layouts, three initialized-loader fixtures, native code editing/exact-once
join dispatch, unique IDs and actual forward/reverse/interrupted/reduced-motion transitions (mean6.1ms for3nav calls).
Team-theme passes24screen/viewport cases, zero errors;40mixednav calls average2.87msCPU, max5.6ms. Scoreboard VM/data
checks and exact protected-source scope pass. Heuristic scan at this checkpoint:470textfiles/32generated/zero credential
candidates; no claim about Git history or external service settings. No score/state/clock/arena-painter changes.
No new visual defect was found; the visual check stopped after the planned batched inspection.

## Verified preview receipt

Source `ec5144817b5c1df362ea5031370acf7a3c407dc7`, branch `codex/ui-redesign`, build `d7d59593e9b2` (v1.325).
Deployment `dpl_CGFBWLKuXSXAmMV9rmy6HVf1uY2z`: READY, target null (preview), no production aliases.
URL: https://drive-trainer-5829-k08dgv50f-davidcuizhh1-2945s-projects.vercel.app/
Final HTML SHA1 `c8b44acccf48fc27e009580c764662d2c31ae208`; new9128 PNG SHA1
`67e39f6f3cc51c40153aa0241937476812fb38dc`. All37files reference verified uploaded SHA1/size. The old unreferenced
9995 PNG was pruned from generated deployment folders; the authoring source image is retained outside the bundle.
Shared URL/version return HTTP200 and expected build. Hosted markers confirm the three primary choices,5829-left/
9128-right, compact HUD, real status captions and both-team credits; old9995 artwork URL absent from hosted HTML.
Share token stays in chat only; expiry November13,2026 at20:13:34UTC. This receipt commit is docs-only: bundle stays
at the exact tested source above. No main push, production promotion or Cloudflare deployment.
Sanitized machine receipt: ignored dist/ui-review/three-primary-preview-release-state.json. Final heuristic scan:
472textfiles,32generated, zero candidates. Existing server-integration/hardware limitations above still apply.
