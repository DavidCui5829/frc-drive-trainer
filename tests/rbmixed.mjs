// A Chrome host and a Safari joiner: different browser engines compute the physics' math differently, so the room plays with
// host snapshots from the start (no rollback attempt that would fall out of sync mid-match).   node tests/rbmixed.mjs <dist>
process.env.EXPECT_SNAP='1';process.env.FAST_PAGE='none';
process.env.J1_UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
process.argv[3]=process.argv[3]||'15';process.argv[4]='1';
await import('./rbvariants.mjs');
