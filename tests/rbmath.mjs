// A joiner whose browser computes the physics' math differently (its SIM_MATH hash differs; faked here on a Chromium page):
// such a room would only drift apart and fall back mid-match, so it plays with host snapshots from the start and the
// joiner is told why.   node tests/rbmath.mjs <dist>
process.env.EXPECT_SNAP='1';process.env.FAST_PAGE='none';process.env.J1_MATH='0badbad0';
process.env.EXPECT_TOAST='compute(s)? the physics math differently, so it plays with host snapshots';process.env.PASS_MSG='a joiner computing different math: snapshots from the start, joiner told why';
process.argv[3]=process.argv[3]||'15';process.argv[4]='1';
await import('./rbvariants.mjs');
