# Home and scoreboard review — November 6, 2026

Method: dual independent assessments using official published Impeccable guidance.
A: /root/impeccable_visual_review. B: /root/impeccable_technical_review. Each had a self-contained task and did not
receive the other assessment. A finished before detector evidence entered synthesis. Source stayed frozen for B.

The tagged plugin was not exposed by active tools, cloud/executor skills or the plugin-directory search. The official
public guidance was read directly instead: https://github.com/pbakaus/impeccable/blob/main/skill/SKILL.src.md and its
reference/critique.md, audit.md and craft-floor.md. Context launcher unavailable; existing PRODUCT.md/DESIGN.md read
instead. B's real `impeccable detect --json dist/vercel/index.html` attempt exited127: command not found. No automated
detector score, plugin install or human-visible detector overlay is claimed. Mutable browser preflight succeeded;
without the detector, no overlay was injected. Custom Playwright was used because no native browser tool was exposed.

## Scoped verdict

Integrity passes. Actual CAD assemblies, genuine bumper numbers and team marks make home specific to this simulator.
The centered launcher keeps its two main choices and four tools, with conditional Resume. Artwork adds character
without adding choices; on narrow screens it becomes one compact illustration. Both scoreboards reproduce the
requested red side panel → red score → white clock → blue score → blue side panel composition using original data.

Desktop hierarchy and palette are strong. The weaknesses were mobile information density and match-ending status.
A's pre-fix Nielsen assessment:26/32 (Good). B's pre-fix technical assessment:14/20. These are scoped manual review
scores, not an automated scan or post-fix rescore.

| Nielsen heuristic | Pre-fix score | Finding |
|---|---:|---|
| Visibility of system status | 2 | Scoring/free-drive distinctions hidden |
| Match with real world | 4 | Familiar alliance, fuel, team and clock language |
| User control/freedom | 3 | Original routes, Back and Resume retained |
| Consistency/standards | 3 | Mobile secondary type too small |
| Error prevention | n/a | No relevant error-prone input on reviewed surface |
| Recognition rather than recall | 3 | Explicit navigation; some status depended on icons |
| Flexibility/efficiency | 3 | Original keyboard/controller and direct routes retained |
| Aesthetic/minimalist design | 3 | Purposeful CAD and clear hierarchy |
| Error recovery | n/a | Not part of A's inspected error states |
| Help/documentation | 2 | Controls are inside Settings |
| Total | 26/32 | Good; not a whole-product score |

B's dimensions: accessibility2/4, performance3/4, theming3/4, responsiveness2/4, implementation integrity4/4.

## Findings and corrections

- P1 contrast: small white text on the original bright red (#ee1723) measured4.391:1. HUD and canvas red changed
  together to #e51623 (4.697:1), retaining the reference composition. Blue remains5.002:1. No alliance semantics changed.
- P2 mobile scoreboard: team numerals were9.36px at390px and8px at320px; FUEL was6px. Teams now stack on narrow screens
  at12px; alliance and phase labels are12px. Redundant FUEL micro-text is hidden; the recognizable fuel pictogram and
  named fuel group remain. Real numeric values stay visible; no240 denominator exists in this branch's game rules.
- P2 narrow home: arrow glyphs escaped the320px play buttons, and the ITKAN credit/version overlapped by about7px.
  Authored SVG arrows now fit; small controls wrap to two tool rows with corresponding spatial keyboard/D-pad groups.
  Footer credits stack at narrow widths. All routes remain; the six choices are intentionally grouped, not removed
  to satisfy a generic four-choice checklist.
- P2 state visibility: concise Free Drive / Auto scoring / Final scoring / Final captions now distinguish exceptional
  states on HUD and arena display. The live-match reference layout and actual phase/clock rules remain.
- Craft refinements: heading tracking relaxed from-.055em to-.03em; season identity sits below the heading rather than
  using an eyebrow. Intended keyboard ring restored with correct selector specificity. Earlier focus was already
  visible as a gold stripe/green fill, so this is not reported as a WCAG failure. Semantic alliance score/team/fuel
  groups now expose association without adding a repeatedly-announced live region.

## Personas and cognitive load

The laptop student driver has clear play choices and recognizable machinery. Reduced visual acuity made mobile team
numbers/status hard to scan; the type/layout changes address that. New drivers need to tell scoring still settling
from a completed result; the explicit captions address that. Results/import/editor workflows were not redesigned.
Home still presents six destinations, but two play actions and four tools form clear groups; no new menu tree was
added just for a theoretical choice limit. The match-ending emotional valley was ambiguity, rather than missing art.

## Evidence and limits

A inspected seven fresh source-matched screenshots. B independently used fresh Chromium pages at four home widths and
six isolated original-HUD fixture cases, with zero page errors. B's320px and keyboard captures plus detailed computed
DOM/color evidence are ignored dist/ui-review/assessment-b-*. B closed its browser and temporary localhost server.
No physical device, screen reader or controller, slow-network or hardware-FPS claim is supported.

Source targets: src/broadcast-home.js/.css and src/broadcast-hud.js/.css. Native critique-storage slug/persistence/trend
helpers were unavailable, so no native .impeccable snapshot/trend is claimed; this handoff report archives the actual
review. No critique ignore list existed. Public guidance copies are in /tmp only. Review scripts/results stay in ignored
dist/ui-review; no production HTML detector injection or cleanup edit was made. Existing project preview servers
were not created for critique. Final application regression evidence is recorded in HOME-GRAPHICS-REVIEW.md and
SCOREBOARD-REFERENCE-REVIEW.md. Questions skipped: the owner already authorized the requested changes and review fixes.
