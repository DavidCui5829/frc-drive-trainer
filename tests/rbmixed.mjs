// A joiner on another browser: Chrome host, a joiner reporting Safari's user agent. With the page's own math functions
// (src/sim_math.js) every engine simulates the same bits, so the browser no longer matters: the room must play with rollback.
// (Until 2026-11-24 any non-Chrome joiner put the room on host snapshots; tests/rbmath.mjs covers a page whose math really
// differs, tests/netxengine.mjs and tests/rbengines.mjs real Firefox and WebKit pages.)   node tests/rbmixed.mjs <dist>
process.env.EXPECT_RB='1';process.env.FAST_PAGE='none';
process.env.J1_UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
process.env.PASS_MSG="a joiner on Safari's user agent with the same math: rollback";
process.argv[3]=process.argv[3]||'15';process.argv[4]='1';
await import('./rbvariants.mjs');
