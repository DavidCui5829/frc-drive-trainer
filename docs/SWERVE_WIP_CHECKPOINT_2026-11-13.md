# Unvalidated MK5n experiment checkpoint — November 13, 2026

Branch: `codex/swerve-ground-review`. Original baseline: `6f89765` (November 6).
This checkpoint makes existing unfinished work visible on GitHub. **It is not a tested release or a proposal
to overwrite current main. Do not deploy it.** The owner now requires GitHub visibility without direct website
deployment, superseding historical direct-main instructions in this checkout.

Current main at the start of the new research is `abe31d78a453b0858c40678ba288f07b7ee2be3e` (November 13).
It contains newer fuel rollback, collision, rendering, import and drivetrain-builder changes absent here.
The research branch `codex/browser-sim-research` contains the current audit and implementation recommendations:
`docs/research/BROWSER_SIM_RESEARCH_2026-11-13.md`.

## What this checkpoint preserves

- Earlier committed load-aware steering friction and online fuel contact experiments, through `c06b120`.
- Unfinished coupled MK5n drive/azimuth rotor mechanics, per-side coupling signs and steering-motion drive
  compensation in `src/sim_src.html`.
- Stock turn-cap/deadband experiments based on the team's pinned real robot code.
- Numerical mechanics/current tests and the standard-runner entry associated with those experiments.
- Public reference files from `awtybots/MK5n` commit `a04e890295ef07a17f2fc68513eb71e909e80c98`:
  `tools/calibration/reference/mk5n-a04e890/TunerConstants.java` and `RobotContainer.java`.

## Validation limits and known unresolved results

The final mirrored-coupling edits had not completed validation when the earlier work stopped. This checkpoint
does not claim they pass straight driving/coasting, shooter, networking or full-game acceptance. An earlier
all-positive coupling candidate failed the existing straight-coast displacement bound. The final contact
experiment also had a repeated network motion-bound failure near 0.1011 m per normalized 60 Hz interval against
a 0.1 m bound. The strict source-scope fixture predates these experimental hunks and needs an explicit review;
it must not be weakened merely to pass.

Prior intermediate green runs and CPU fixtures in `docs/SWERVE_GROUND_REVIEW.md` are evidence for those exact
earlier artifacts, not for this final checkpoint. Local `work/` logs are ignored and are not part of this commit.

Before adopting any change, reproduce its target defect on newest main, review the real hardware reference,
integrate a small piece, and run current regression/performance checks. Do not transplant this entire HTML file,
restore obsolete settings, or replace newer main's local-fuel prediction with these older display-only fixes.
