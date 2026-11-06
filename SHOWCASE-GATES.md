> Historical acceptance before the calm-motion/flat-panel refinement. REFINE-GATES.md is the latest authority for motion, panel transforms and loading.

# Final solid card and real 3D showcase

- [x] S1: primary and secondary home menus share an opaque charcoal card, gray highlighted buttons and white selection marker
  EVIDENCE: Reviewed current desktop/compact home and submenu; browser asserts opaque#242528 card,width<=304px,and14=8+6 concentric corner geometry. Gray selected row and white marker are preserved.
- [x] S2: robot and field retain their original metre scale; camera presents a close alliance-zone view
  EVIDENCE: Original metre dimensions retained; orthographic camera frames a complete robot near67percent desktopX in the blue alliance zone. Browser verifies visible mesh count and screen fraction; root reviewed approved closeup screenshots.
- [x] S3: real 3D robot enters from upper right, completes a 360-degree turn and leaves lower right in the approved alliance view
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=79f3d885a866a8c25d1450685fc1799537f65d6cc1250ed6454beafd64432c3e; exit=0; EXPECT=matched; output-sha256=f867372a3d8be67d7c46351ca797c8832ec195071a8f2aff2c5eedc4f1d1a997; output-bytes=2152; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] S4: black hub net faces are absent from presentation geometry; trench visual defects repaired without modifying simulation assets or collision data
  EVIDENCE: Offline geometry witnesses confirm no tagged/net/funnel triangles remain after repair; eight watertight trench sideplates added. Root reviewed presentation and original source/CAD immutability checks pass.
- [x] S5: stage uses real 3D depth, capped30fps and device resolution, cached model geometry, static reduced-motion fallback and skips covered gameplay GPU draws; no2Drobot sprites
  EVIDENCE: Source review and browser diagnostics verify actual WebGL scene with no2Dspritecanvas.30fps/pixelratio<=1/1600px render caps, prepared model cache, hidden stop, reduced-motion static view, and covered-only gameplay GPU suppression are implemented. This is not a hardware FPS benchmark.
- [x] S6: local build and protected simulation source pass
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=3579aefc3a43fac9a5e648c7f8750d86f5f7af4b9dbb617944dc5b6838e89155; exit=0; EXPECT=matched; output-sha256=e89185d3e7fe6058e558ec1134a86958c8ca589757bf21f66c811b2dcb14a4f6; output-bytes=132; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] S7: original simulation, robot modules and in-match HUD remain protected
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=91c8a1e9791315cb1625596ba51e70bf97d070a1c712b059bf95a2f7707526be; exit=0; EXPECT=matched; output-sha256=9e6f62cf25fa856e183263e44b66def9e67d7dc11b2e84c4c31944ae1bddf109; output-bytes=18; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] S8: local preview available, screenshots delivered, no commit/push/deploy
  EVIDENCE: Local loopback preview remains running on port5829; current desktop/mobile screenshots underdist/ui-review. No commit/push/deployment. LAN binding enabled but firewall unchanged and remote-device reachability unverified.

- [x] S9: blank tag holders are closed and unmarked, remaining net holders removed and source CAD protected
  CHECK: node tests/menu-field.mjs
  EXPECT: MENU FIELD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=c1ae60ce0e0bd181eb32aee250e279aec56c4ce39cd67e27e3d3f1c9fcb50c9b; exit=0; EXPECT=matched; output-sha256=db991f899fa01607d720138a3c3e74b18c9e7b3f3466729ba4a22eb318f1d49f; output-bytes=557; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] S10: working tree and generated text contain no detected private credentials; environment guidance and examples documented
  CHECK: node tests/secrets.mjs
  EXPECT: SECRETS VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=689d84fd0153fdbd5046b59ff055ca0a35e30ae9e580d803c4a112623b19b728; exit=0; EXPECT=matched; output-sha256=14734e97b3deba5a65c4190667df61128495be8ce9b372e336c2c605ec0a2c0c; output-bytes=89; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] S11: CLAUDE/README/AGENTS contain requested delegation, secrets, usage-checkpoint and context-reference rules
  EVIDENCE: CLAUDE imports@README.md and documents multi-task delegation, no-hardcoded-secrets policy, current handoff and actual get_usage_limits-based15percent checkpoint. AGENTS contains exactly@CLAUDE.md and@README.md; README retains technical architecture and current local commands.
