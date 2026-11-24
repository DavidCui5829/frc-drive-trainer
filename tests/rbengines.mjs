// A server room with joiners on other browser engines: the room host runs in Chromium (server/dedicated.mjs), one joiner in
// Firefox and one in WebKit (Safari's engine), with 20 / 70 ms one-way and 15 ms jitter, driving, running the intake and
// shooting. With the page's own Math functions every engine simulates the same bits, so both joiners must stay in rollback
// with no checksum mismatch (tests/rbsync.mjs's measurement; its smoothness bounds are reported, not enforced, because
// these engines draw through software GL on a virtual display here). Optional: SKIP without Playwright's Firefox/WebKit.
//   node tests/rbengines.mjs <dist> [seconds]
import {otherEngines} from './support/other-engines.mjs';
const have=otherEngines();if(have.length<2){console.log('SKIP: needs both Firefox and WebKit (have '+have.join(', ')+')');console.log('ERRORS []');process.exit(0);}
Object.assign(process.env,{RB_ENGINES:'firefox,webkit',RB_SHOOT:'1',RB_REPORT:'1',RB_ONE_WAY:process.env.RB_ONE_WAY||'20',RB_ONE_WAY_1:process.env.RB_ONE_WAY_1||'70',RB_JITTER:process.env.RB_JITTER||'15'});
process.argv[3]=process.argv[3]||'45';
await import('./rbsync.mjs');
