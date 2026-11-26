# 9128 2025 REEFSCAPE robot (a 4414 HighTide clone): CAD source

Recorded 2026-11-24.

- **Document URL:** https://cad.onshape.com/documents/fcac965108fc78ede0f6e53f/w/29855426aca262c8785d5c72/e/2cf212fcf9594f0cd21dae55
- **Document name:** 4414 2025 clone (workspace "Main")
- **Document id:** fcac965108fc78ede0f6e53f
- **Workspace id:** 29855426aca262c8785d5c72
- **Element in the link:** "block" assembly, element id 2cf212fcf9594f0cd21dae55 (the block-CAD assembly with the scoring positions)
- **Element exported:** "top level assembly", element id 905c4a9f8302c3f5e844a961
- **Owner shown:** luqman (user account; created 2026-05-07, last modified 2026-11-25 UTC per the document record the viewer loads). Not marked public; no description, tags or licence label.
- **Sharing shown on the page:** "This document was shared via a link and is view only." Viewed without signing in.
  The design is a clone of FRC 4414 HighTide's 2025 robot; no licence statement was shown. Use it for this
  simulator's local modelling only and ask before redistributing raw meshes.
- **Shipping decision (luq, owner of this document, 2026-11-26):** ship a model built from this CAD. The simulator ships
  only `assets/r9128_25.glb` (optimised, simplified; `pipeline/build_reef_robot.mjs`, `model.json` here), crediting
  4414 HighTide's original design in `assets/THIRD-PARTY-NOTICES.txt`. The raw exports stay git-ignored in `work/`.

Other tabs: master, drivetrain, intake, indexer, elevator, end effector (folders), BOM tables.

## Scoring positions (from the block assembly)

The block assembly has one configuration input, "Configuration": Stow, Coral Ground Intake, L4, L3, L2, L1,
Algae Ground Intake, Net Scoring, Free. Each option locks three mates by setting their limits (min = max):
Intake Pivot, Arm Revolute and Stage 1 Slider. The carriage follows stage 1 through the "Linear 1" relation
(ratio 1, reversed). All values were read from each mate's own read-only dialog with the configuration set to
each option, and are recorded in poses.json exactly as shown (inches and degrees). Per luq: no climber, so no
climb pose.

## Export

| Pose | File (git-ignored) | Options |
|---|---|---|
| top level assembly, default state (configuration input "battery and bumpers" ticked, its default) | work/cad/9128-reefscape/9128_reefscape_default.glb (144,938,104 bytes, 2026-11-24 20:16) | Right-click the tab > Export...: format GLB, "Export models oriented Y axis up" ticked, Resolution Medium, Compress off, Download, unique parts as individual files off, hidden instances off |
| top level assembly, same default state, **with bumpers** (configuration input "battery and bumpers" = ticked/true, the only configuration input and its default) | work/cad/9128-reefscape/9128_default_bumpers.glb (148,880,468 bytes, 2026-11-25 10:16) | Same as above but **"Include hidden instances in export" ticked**: format GLB, Y axis up ticked, Resolution Medium, Compress off, Download, unique parts off |

File check: glTF 2.0 binary, generator "ONSHAPE BY PTC INC, 1.224", extension PTC_onshape_metadata only, 3,638 nodes,
348 meshes. World bounds (Y up, metres): x -0.364..0.364, y 0..1.067, z -0.361..0.643. Top-level children (first
export): drivetrain <1>, indexer <1>, intake top level assembly <1>, end effector <1>, elevator top level assembly <1>;
no bumpers <1> (re-checked 2026-11-25: the earlier line listing bumpers <1> here was wrong).

Bumper re-export (2026-11-25): the configuration panel still has one input, "battery and bumpers", and it was
already ticked; the bumpers were missing because the "bumpers <1>" instance (a versioned assembly inserted from
another document) is **hidden** in the workspace ("bumpers <1> (Rigid) (Hidden)" in the instance list). Exporting
with "Include hidden instances in export" brings it in. That option also brings in other parts hidden inside the
sub-assemblies: 12 "Origin Cube" reference cubes plus a few shafts, bearings and spacers (indexer rollers, intake
roller); drop the "Origin Cube" nodes at integration. Every part of the earlier export is in the new file with an
identical world matrix (1,768 of 1,768 mesh nodes), but node indices after "drivetrain" shift (see NOTES.md section 6).
New file: 3,945 nodes, 366 meshes, 88 materials; top-level children drivetrain, indexer, bumpers, end effector,
intake, elevator.

The scoring poses come from the block assembly and are applied to the top-level export.
The top level assembly's own Revolute 1 (arm) value was not read (the page stopped rendering); measure the default
arm angle and elevator height from the export before applying block-assembly values.

Browser downloads land in C:\Users\flowo\Downloads; the file was moved to work/cad/9128-reefscape/.

- **Plate texture (2026-11-26):** the white SRPP plates (CAD colour 234,234,234; parts listed in `model.json` `texture`) are drawn with luq's SRPP twill image (supplied by luq, 30 in across; shipped as `assets/srpp_30in.webp`, 1024 px).
