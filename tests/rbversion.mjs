// A joiner whose tab was opened before a deploy (different code) and an up-to-date host: rollback needs the same physics on
// every page, so the room plays with host snapshots from the start, and the joiner is told to refresh (in a server room the
// host's own page is never seen).   node tests/rbversion.mjs <dist>
process.env.EXPECT_SNAP='1';process.env.FAST_PAGE='none';process.env.J1_CODE='0ld0ld0ld0ld';
process.env.EXPECT_TOAST='different version of the game open \\(refresh the page';process.env.PASS_MSG='different code versions: snapshots from the start, joiner told to refresh';
process.argv[3]=process.argv[3]||'15';process.argv[4]='1';
await import('./rbvariants.mjs');
