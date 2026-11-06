> Historical initial redesign evidence below. Current MoSim/menu/placement acceptance is recorded in HOME-GATES.md.

# Gates: UI redesign

Scope: local UI-only redesign with existing simulator preserved

- [x] G1: repository exists directly in project root on local redesign branch
  EVIDENCE: origin/main fetched and checked out directly at project root; git branch --show-current reports codex/ui-redesign. CLAUDE.md and development standards read; no AGENTS.md found.
- [x] G2: home expresses supplied Monopo direction with authentic logos and requested brand colors
  EVIDENCE: home desktop/compact captures reviewed; #023375 blue and supplied-logo dominant #cba949 gold; authentic marks load and AwtyBots is the sole credited team. Static canvas equality checked before test render-loop freeze; independent finish review accepts visual direction.
- [x] G3: grouped navigation reaches all existing tools and Controls within Settings
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=79f3d885a866a8c25d1450685fc1799537f65d6cc1250ed6454beafd64432c3e; exit=0; EXPECT=matched; output-sha256=16b7dd97d094767caa97bf0f267e802e6649435c67dcae60af1937aeef6a7266; output-bytes=1064; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=414a86fd4cb3/31 entries
- [x] G4: all three pre-match modes use coherent Elastic styling and retain configuration actions
  EVIDENCE: singleplayer/splitscreen/online desktop and compact captures reviewed; original robot/field canvases and handlers retained. UI gate exercises alliance/station/view controls and match/split launch paths.
- [x] G5: simulation implementation and in-match HUD remain unchanged
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=91c8a1e9791315cb1625596ba51e70bf97d070a1c712b059bf95a2f7707526be; exit=0; EXPECT=matched; output-sha256=9e6f62cf25fa856e183263e44b66def9e67d7dc11b2e84c4c31944ae1bddf109; output-bytes=18; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=414a86fd4cb3/31 entries
- [x] G6: local build produces standalone and hosted outputs
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=3579aefc3a43fac9a5e648c7f8750d86f5f7af4b9dbb617944dc5b6838e89155; exit=0; EXPECT=matched; output-sha256=6c18cbf8d46745de80d03290e14b701a31c15e6719e68919adaa6c305271d642; output-bytes=132; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=414a86fd4cb3/31 entries
- [x] G7: desktop and compact layouts, keyboard focus, motion fallbacks and menu timings reviewed with screenshots
  EVIDENCE: 27 captures at desktop1440x960 and compact390x844; zero recorded runtime errors/duplicate IDs/horizontal overflow. Native Tab link reachability and sticky-footer focus clearance pass. Ten synchronous home/single navigation pairs measured9.7-13.0ms (median10.75ms from raw samples); this is not a gameplay FPS measurement. Finish-review findings resolved.
- [x] G8: no code pushed or deployed; final diff reviewed and local evidence delivered
  EVIDENCE: git diff --check passes; only local branch codex/ui-redesign used; no commit/push/deploy performed. Preview returns200 at http://127.0.0.1:5829 with build b3466709bb9e. Screenshots in dist/ui-review, handoff in LOCAL-UI.md and UI-REVIEW.md.
- [x] G9: D-pad, bumpers, face buttons and Start navigate menus and settings
  EVIDENCE: UI gate verifies menu face-button/bumpers/D-pad/stick routing and Start launch; injects standard gamepad buttons through real pollInput for pause-entry Settings. Real settings slider, auto-builder select/number/checkbox handlers pass; numeric input and change both fire; disabled controls excluded, room code focusable. Physical controller hardware remains unverified.
- [x] G10: loading screen matches new identity while retaining real asset-loading progress
  EVIDENCE: fresh loading-desktop.png shows the AwtyBots mark, blue/gold palette and real blocked-asset loading state. Loader unfilled title #7897be on #031d43 measures5.53:1. Original loading code byte-identical; no fabricated progress inserted.
