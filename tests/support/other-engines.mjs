// For tests that need Playwright's Firefox and WebKit next to Chromium: which of them are installed, and a display for their
// WebGL (headless Firefox has none here). Without a display the test re-runs itself under xvfb-run once. A missing engine or
// display is a SKIP (with the runner's ERRORS [] line), not a failure: the standard test machine has only Chromium.
//   npx playwright install firefox webkit && npx playwright install-deps webkit   (plus xvfb and Mesa: apt-get install xvfb libgl1-mesa-dri)
import fs from 'node:fs';import {spawnSync} from 'node:child_process';import pw from 'playwright';
export const LAUNCH={chromium:{args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']},
  firefox:{headless:!process.env.DISPLAY,firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.blocklist.all':0}},webkit:{headless:!process.env.DISPLAY}};
export function otherEngines(want=['firefox','webkit']){
  const have=want.filter(e=>{try{return fs.existsSync(pw[e].executablePath());}catch(x){return false;}});
  if(!have.length){console.log('SKIP: Playwright Firefox/WebKit are not installed (npx playwright install firefox webkit)');console.log('ERRORS []');process.exit(0);}
  if(!process.env.DISPLAY){if(process.env.__XVFB_RUN){console.log('SKIP: no display for Firefox/WebKit WebGL');console.log('ERRORS []');process.exit(0);}
    const r=spawnSync('xvfb-run',['-a','-s','-screen 0 1280x800x24',process.execPath,...process.argv.slice(1)],{stdio:'inherit',env:{...process.env,__XVFB_RUN:'1'}});
    if(r.error){console.log('SKIP: Firefox/WebKit need a display for WebGL (install xvfb)');console.log('ERRORS []');process.exit(0);}
    process.exit(r.status??1);}
  return have;}
