# Calm motion, loading and flat panels

- [x] R1: showcase does not spin; entry and exit are restrained real3D movement, with a stationary hold
  EVIDENCE: Browser asserts entering/holding/leaving phases, identical fixed heading/angle through stationary hold, angle0/no2Dsprite, completedCycles and correct entry/exit positions. Source/agent checks verify2.8-second movement,8-second hold,no pitch/roll/bounce and holding GPU redraw suppression.
- [x] R2: loading screen has coherent neutral typography/layout and retains actual loader progress
  EVIDENCE: Root reviewed fresh loading-desktop.png and loading-mobile.png: compact balanced typography, legible status/caption, actual progress bar and neutral header/footer. Original loader logic remains protected by scope oracle.
- [x] R3: Settings, Leaderboard and other workspace/update panels are flat at desktop and compact sizes
  EVIDENCE: Browser asserts transform:none on desktop Replays, Leaderboard, Autos and Import; Settings/update inherit --window-tilt:none. Final desktop/mobile screenshots reviewed.
- [x] R4: browser/controller/layout regression checks pass
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=79f3d885a866a8c25d1450685fc1799537f65d6cc1250ed6454beafd64432c3e; exit=0; EXPECT=matched; output-sha256=ae0638ea48901e19037e0041b01326f528d26d91b026a67fbab077f2bb0de059; output-bytes=2219; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] R5: local build succeeds
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=3579aefc3a43fac9a5e648c7f8750d86f5f7af4b9dbb617944dc5b6838e89155; exit=0; EXPECT=matched; output-sha256=3c6c68a9447fbd32b957ffc580c7fc8baa91f0d059f0cd86a8460b41f30f1205; output-bytes=132; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] R6: original simulator/loader/HUD implementation remains protected
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=91c8a1e9791315cb1625596ba51e70bf97d070a1c712b059bf95a2f7707526be; exit=0; EXPECT=matched; output-sha256=9e6f62cf25fa856e183263e44b66def9e67d7dc11b2e84c4c31944ae1bddf109; output-bytes=18; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] R7: local preview and documentation reflect final changes; no unauthorized push/deploy
  EVIDENCE: Checkpoint0905379 pushed to originalrepo codex/ui-redesign afteractual five-hourtoolreported14percentremaining. Finalverificationnotes included in follow-upcommit; no deploy/mainpush. Preview remainsport5829; historicalledgers marked superseded for motion/transforms.
