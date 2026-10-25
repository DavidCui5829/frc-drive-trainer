# PathPlannerLib reference data

`tests/pplib.mjs` checks the sim's PathPlannerLib port (the `PPLIB` block in `src/sim_src.html`) against the real
PathPlannerLib 2026.1.2, the version 5829 and 9995 run. The paths here are test paths written for this check (not team
autos). Run it with `node tests/pplib.mjs`, or point it at any PathPlanner project after making a reference for it:
`node tests/pplib.mjs <ref.json> <settings.json> <paths dir>`.

- `ref.json`: path points, trajectory states and 50 Hz samples, blue and red, from the **Java** library (`Ref.java`).
  Build it with the PathplannerLib-java 2026.1.2 jar plus WPILib 2026.2.1 `wpimath-java`, `wpiutil-java`,
  `wpiunits-java`, `wpilibj-java`, `wpilibNewCommands-java`, EJML 0.44.0 (`ejml-simple`, `-ddense`, `-core`) and
  quickbuf-runtime 1.3.2, with two stub classes on the classpath first (`edu.wpi.first.hal.HAL.report(...)` as a no-op
  and `edu.wpi.first.hal.HALUtil.getFPGATime()` returning `System.nanoTime()/1000`, plus `edu.wpi.first.wpilibj.Alert`
  with no-op methods). Then `java -cp <stubs>:<jars> Ref settings.json paths/*.path > ref.json`. Event markers are
  dropped there because their commands need the robot runtime.
- `events.json`: when each event marker fires, from the **Python** build of the same library (`robotpy-pathplannerlib
  2026.1.2`): `python events.py settings.json paths/*.path > events.json`.
