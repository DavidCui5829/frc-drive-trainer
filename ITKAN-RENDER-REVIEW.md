# Authentic9128 home render — November 6, 2026

The owner requested9128 on the right instead of9995. Source is the genuine local published-model export:
/workspace/frc-drive-trainer/work/fuel-surfaces-2026-11-05/9128-model.glb and matching9128-published.json profile.
The profile identifies team9128 and native bumpers. No9995 relabeling, model publication or main-repo edit occurred.

The authoring-only tools/capture-home-robots.mjs now supports ROBOT_KEYS and ITKAN_CAPTURE_DIR. Its default pair is
5829,9128; optional9995 capture remains available. It serves the9128 source only through a bounded intercepted browser
fixture, decodes through the existing Draco decoder, and registers the imported profile only inside that authoring
browser. Native bumper geometry/lettering and original materials are retained. Normal production only ships a PNG.

Reproduce: CHROME_PATH=/usr/bin/chromium ROBOT_KEYS=9128 node tools/capture-home-robots.mjs (while the existing local
preview serves on5829). Set ITKAN_CAPTURE_DIR to a directory containing the same model/profile names if paths differ.
ROBOT_KEYS=9128 avoids rewriting5829. No new library or hosting service was added.

The helper hit an account limit after capture; parent verified its completed receipt and image rather than claiming
an unperformed review. Original GLB SHA256 before/after:
739ed5751d9c4817ff11177f70b860e4321cde5ed5851437c165fca54738b44c.
Capture: assets/home-robot-9128.png,960×960 transparent PNG,503408bytes,52meshes,406446visible alpha pixels; dimensions
0.875998×0.763753×0.875998m. Source assembly fingerprint unchanged; no page errors. Parent independently rechecked the
original GLB hash, PNG dimensions and receipt assertions, and visually inspected the genuine9128 lettering/model.
Ignored receipt: dist/ui-review/home-robot-capture-9128.json. Raw GLB/profile are not added to the UI bundle. Source
model hashes are provenance, not credentials. Gameplay model/profile selection remains unchanged.
