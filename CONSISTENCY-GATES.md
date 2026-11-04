> Historical acceptance before the calm-motion/flat-panel refinement. REFINE-GATES.md is the latest authority for motion, panel transforms and loading.

# Settings-family panels and pre-match layouts

- [x] C1: Replays follows Settings typography, opaque surfaces, controls and footer; one dedicated screen agent
  EVIDENCE: Dedicated Replays agent CSS integrated; root reviewed desktop and compact captures. Shared opaque shell, left heading, bounded body,44px controls and anchored footer.
- [x] C2: Leaderboard follows the same panel family, with readable filters and contained results
  EVIDENCE: Dedicated Leaderboard agent CSS integrated and reviewed desktop/compact filters, offline state and footer. Original leaderboard logic unchanged; live storage unavailable on local preview.
- [x] C3: Autos follows the same family and retains import/editor/run actions
  EVIDENCE: Dedicated Autos agent CSS integrated. Reviewed desktop/compact body cards and footer; fixed16–20px footer gutters. Browser exercises New auto, native select/number/checkbox handlers and Cancel.
- [x] C4: Import robot follows the same family and retains every wizard step and native input
  EVIDENCE: Dedicated Import agent helper moves existing wizard grid into a bounded body, keeping header/steps/footer fixed. Source scope oracle preserves original robot_editor/import/CAD modules byte-for-byte. Initial desktop/compact wizard and native import link Tab routing verified; full CAD calibration/import workflow was not re-certified.
- [x] C5: Settings is the canonical shared window, with consistent header/body/footer and slight perspective
  EVIDENCE: Dedicated Settings agent CSS integrated into shared settings-window. Desktop/mobile captures reviewed; controls and footer use canonical neutral palette. Browser exercises settings slider, tabs, help and pause-entry gamepad routing.
- [x] C6: New-version dialog uses neutral Settings-family typography and buttons
  EVIDENCE: Dedicated update-dialog agent CSS integrated. Desktop/mobile captures reviewed: neutral opaque card, sentence-case DM Sans, white44px reload action; reload handler unchanged and deliberately not clicked in tests.
- [x] C7: desktop panels have a slight static perspective tilt; readable compact/reduced-motion fallbacks and focus remain
  EVIDENCE: Browser asserts non-flat desktop transform for all four workspaces; screenshots show shared5-degreeY/1.2-degreeZ perspective. Narrow/short/reduced-motion media rules flatten. Desktop and compact focus/overflow checks pass.
- [x] C8: Singleplayer pre-match fits representative desktop viewports without scrolling, with every action reachable
  EVIDENCE: Dedicated Singleplayer fit agent CSS integrated. Browser checks every section at1440x960,1366x768,1100x760,390x844: no clipped controls or page overflow. Positioning controller/keyboard actions and launch remain exercised.
- [x] C9: Splitscreen pre-match fits without scrolling and retains placement/popcorn/input actions
  EVIDENCE: Dedicated Splitscreen fit agent CSS integrated. Players/field/inputs switch at smaller sizes; desktop grid keeps field beside players/controls. Browser fit matrix, input controls and actual popcorn free-drive launch pass.
- [x] C10: Online pre-match fits without scrolling and retains join/host/lobby controls
  EVIDENCE: Dedicated Online fit agent CSS integrated; root separated room list/network into sections and paginated three room rows. Fit matrix covers all four sections plus six-seat layout fixture at four sizes. No peers/rooms/messages were created; live network behavior is not certified.
- [x] C11: end-to-end UI and compact layout checks pass with screenshots
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=79f3d885a866a8c25d1450685fc1799537f65d6cc1250ed6454beafd64432c3e; exit=0; EXPECT=matched; output-sha256=fdc45efbc9e7b4fbd4572dbb452d0ebb15c373ec4484d14b264c0c4324648f37; output-bytes=2152; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] C12: production build and protected simulation scope pass
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=3579aefc3a43fac9a5e648c7f8750d86f5f7af4b9dbb617944dc5b6838e89155; exit=0; EXPECT=matched; output-sha256=e89185d3e7fe6058e558ec1134a86958c8ca589757bf21f66c811b2dcb14a4f6; output-bytes=132; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] C13: original simulation implementation and in-match HUD remain unchanged
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=91c8a1e9791315cb1625596ba51e70bf97d070a1c712b059bf95a2f7707526be; exit=0; EXPECT=matched; output-sha256=9e6f62cf25fa856e183263e44b66def9e67d7dc11b2e84c4c31944ae1bddf109; output-bytes=18; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] C14: current presentation geometry checks pass
  CHECK: node tests/menu-field.mjs
  EXPECT: MENU FIELD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=c1ae60ce0e0bd181eb32aee250e279aec56c4ce39cd67e27e3d3f1c9fcb50c9b; exit=0; EXPECT=matched; output-sha256=c25b44f0d213dadc0bf8a543aab9dd40cfdc7e84808521696905ce6637e1187b; output-bytes=557; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] C15: local-only handoff and final visual review delivered, no push/deploy
  EVIDENCE: Root reviewed final screenshots and independent read-only agent review; resolved Autos footer gutters and cramped Chase label. Local branch codex/ui-redesign; no commit/push/deploy. Preview remains available; final handoff/screenshots delivered in chat and UI-REVIEW.md.
