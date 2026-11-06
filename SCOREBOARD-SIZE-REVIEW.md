# Compact in-match scoreboard — November 6, 2026

The owner found the screenshot-style HUD too large. Keep the reference composition and its live data, but restore
field visibility. This follow-up changes only the on-screen HUD's dimensions; the hanging arena canvas remains as-is.

## Cause and change

The previous HUD allowed1500CSSpx width,142px main height and viewport-relative typography. On a laptop CSS viewport
near1500px it fills almost the whole width; screenshot device-pixel ratio can make the image dimensions look larger.
The new layout caps the actual box at1000px and uses an80px main strip, centered with its existing translate-only
placement. Conditional phase/scoring captions reserve24px below, for104px total. There is no transform-scale shrink.

Typography follows the scoreboard's container width (with static declaration fallbacks) instead of expanding with the
whole viewport. Fuel blocks and active arrows use38px, and the phase icon20px. Original Red-left/white-clock/Blue-right
order, genuine team logos/numbers, scores, fuel counts, status captions, contrast and accessible groups remain.
At<=600px, the readable104px stacked-team layout remains; downsizing that by scaling would undo the prior legibility
fix. No scoreboard JS, game state, core simulation, arena painter or render/update cadence changes.

## Verification

- node --check tests/broadcast-hud-layout.mjs: passed.
- git diff --check: passed.
- Browser suite intentionally left to parent serial integration after CAD capture. The focused fixture now covers
  seven widths (2048,1440,1366,1080,860,390,320), actual1000px width/80px height, centered standard/splitscreen placement,
  scale=1, complete team numbers with the authentic5829/9128 logos, and the existing phase/fuel/clock/contrast/arena tests.

Parent should run `CHROME_PATH=/usr/bin/chromium node tests/broadcast-hud-layout.mjs` after the combined build, visually
inspect desktop/mobile together, and record results here. Physical controllers, screen readers and hardware FPS are
not verified by this CSS/layout fixture. No build, commit, push or deployment was performed by this child task.

## Parent first-batch verification

Combined build and focused layout fixture pass, including actual1000×80px box, centered standard/splitscreen
placement, scale1 and unchanged real data/arena checks. Desktop/mobile screenshots visually inspected together;
scorebar leaves substantially more field visible without scaling down the whole layout box. Final application
regression evidence and combined preview receipt are in HOME-THREE-ACTIONS-REVIEW.md.
