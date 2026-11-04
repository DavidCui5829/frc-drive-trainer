# Calm motion, loading and flat panels

- [ ] R1: showcase does not spin; entry and exit are restrained real3D movement, with a stationary hold
  EVIDENCE: pending source and browser motion-state check
- [ ] R2: loading screen has coherent neutral typography/layout and retains actual loader progress
  EVIDENCE: pending desktop/compact visual review and original loader scope check
- [ ] R3: Settings, Leaderboard and other workspace/update panels are flat at desktop and compact sizes
  EVIDENCE: pending computed transforms and screenshot review
- [ ] R4: browser/controller/layout regression checks pass
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
- [ ] R5: local build succeeds
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
- [ ] R6: original simulator/loader/HUD implementation remains protected
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
- [ ] R7: local preview and documentation reflect final changes; no unauthorized push/deploy
  EVIDENCE: pending
