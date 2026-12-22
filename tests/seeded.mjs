// The sim repeats exactly from a fixed start: its own random numbers, the page's, the clock and the step counter. A test
// whose result depends on how the fuel happens to fall sets this before each case and tries a few numbers, so a failure is
// the same failure every time it is run (netbar failed 3 runs in 10 for one player's bug and passed the other 7).
//   await seedable(page);  then in the page:  window.__seed(1)
export const seedable = page => page.evaluate(() => { window.__seed = n => { let q = n * 7919 + 1; Math.random = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; tick = 0; simTime = 100; simSeed = n; SIM_REM = 0; }; });
