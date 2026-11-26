# 2910 Jack in the Bot: 2025 REEFSCAPE robot CAD source

Recorded 2026-11-24.

- **Document URL:** https://2910.onshape.com/documents/f33ab032b00dc4b711aa86a6/w/951c0955d38b370eab02b587/e/415a66cb7efdf4aba6199086?configuration=default&renderMode=0
- **Document name:** 11 - 2025 Robot Top Level Assembly (label "PR-1" shown beside the name)
- **Document id:** f33ab032b00dc4b711aa86a6
- **Workspace id:** 951c0955d38b370eab02b587 (workspace "Main")
- **Element (tab) exported:** "2025 Top Level Assembly", element id 415a66cb7efdf4aba6199086
- **Other tab:** "Scoring Positions", element id 54598a0ed9dd23f1933582ac (robot placed at a REEF; configurations listed in poses.json)
- **Owner shown:** 2910 (team company on 2910.onshape.com). Document created 2025-01-04, last modified 2026-09-17.
- **Sharing shown on the page:** "This document was shared via a link and is view only." Viewed without signing in
  (anonymous link access; the document is not marked public). No licence statement was shown on the page or in the
  document description (empty).
- **Shipping decision (luq, owner, 2026-11-26):** ship a model built from this CAD ("use both": the real CAD for 2910 and
  9128). The simulator ships only `assets/r2910_25.glb`, an optimised, simplified mesh built by
  `pipeline/build_reef_robot.mjs` from the Stowed export (`cad/robots/2910/model.json`), credited to Team 2910 Jack in
  the Bot in `assets/THIRD-PARTY-NOTICES.txt` (shown on the site's What's new > Licenses). The raw exports stay
  git-ignored in `work/cad/2910/` and are not redistributed. Team 2910 has not been asked; if they object, remove the
  asset and its build.py entry (the robot then falls back to the placeholder arm on the MK5n base).

## Exports

Onshape assembly Export (right-click the tab > Export...), with the Configuration panel set to the pose first
(the Export dialog has no configuration selector; it exports the configuration shown).

| Pose (configuration option) | File (git-ignored) | Options |
|---|---|---|
| Stowed | work/cad/2910/2910_stowed.glb (399,490,124 bytes, exported 2026-11-24 06:15 by an earlier run) | GLB, Y axis up, Medium resolution, not compressed (options inferred from the file: Y extent 0 to 0.92 m, no Draco extension) |
| L4 Scoring Forwards | work/cad/2910/2910_L4_Scoring_Forwards.glb (399,496,376 bytes, 2026-11-24 19:33) | GLB, "Export models oriented Y axis up" ticked, Resolution Medium, Compress off, Download, unique parts as individual files off, hidden instances off |

| Climb Lock | work/cad/2910/2910_climb_lock.glb (400,186,284 bytes on disk, 2026-11-24 21:46; an earlier note said 397,658,636) | same options as L4 Scoring Forwards; this configuration also places a field CAGE in the assembly |

All three files: glTF 2.0 binary, generator "ONSHAPE BY PTC INC, 1.224", extension PTC_onshape_metadata only (no
Draco or meshopt compression). work/cad/2910/ also holds "2910 Stowed (download).glb" and
"2910_2025_Stowed (download).glb": byte-identical copies of 2910_stowed.glb left by the interrupted run (safe to
delete; not deleted by the agent).

Other poses were not exported (each export is about 400 MB and about 10 minutes). The view-only page does not show
the configured mate values (no numeric columns, mate dialogs do not open, the REST endpoints return 401 to an
anonymous link session), so poses.json records joint values MEASURED from the three exports (arm angle, two-stage
extension, wrist angle, pivot points) and lists which options remain unmeasured.

Browser downloads land in C:\Users\flowo\Downloads and were moved to work/cad/2910/.
