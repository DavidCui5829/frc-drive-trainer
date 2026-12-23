# 2023 CHARGED UP field CAD

FIRST's official field model, STEP assembly (FE-2023), metres, Y up.

- URL: https://firstfrc.blob.core.windows.net/frc2023/FieldAssets/CHARGEDUP2023Field-STEP.zip
- zip sha256: 2f2440090c90b860937039b0892246b308bc6f65ead3cb056fd10e710d39331f
- Downloaded 2026-12-11, again 2026-12-23 (same checksum; the pipeline made the four files in `assets/` bit for bit, then the collision
  maps were rebuilt with the corrected rasteriser). Not committed (47 MB): download it again to rebuild.

Rebuild (docs/GAME_MODES.md, "The field from the official CAD"):

    npm install --no-save occt-import-js@0.0.23
    node --max-old-space-size=12000 pipeline/step_to_glb.mjs CHARGEDUP2023Field-STEP.STEP /tmp/cu23/raw.glb 0.004
    node pipeline/build_game_field.mjs pipeline/fields/cu23.mjs /tmp/cu23/raw.glb /tmp/cu23
    python3 pipeline/make_fieldmap.py /tmp/cu23/grid assets/cu23_fieldmap.png assets/cu23_fieldtop.png

Reading the STEP takes about half an hour and 12 GB of memory.
