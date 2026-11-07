# Swerve ground-contact review — November 7, 2026

Owner reports turning/direction changes feel unlike the real robot, and recalls the MK5n logs were taken suspended.
Work branch: `codex/swerve-ground-review`, base production `6f89765`. Preserve approved UI and all existing gameplay.
Standing policy: test, commit, push main, deploy main Vercel and Cloudflare; no extra costs or previews.

## Evidence and limits

The October 22 rotation log has only 0.065918 degrees of Pigeon yaw range while encoder-derived chassis speed
reaches 5.082763 rad/s. Translation and steering logs have yaw ranges of 0.137329 and 0.090637 degrees. This is
consistent with supported/suspended wheels on a nearly stationary chassis, matching the owner's recollection.
A restrained chassis cannot be ruled out from these signals alone. Encoder-derived `DriveState/Speeds` is not
independent ground-motion evidence. Run `python3 tools/calibration/audit_ground.py` to reproduce the whole-file
ranges without third-party packages. The audit does not fit parameters or compare synchronized maneuvers.

Motor back-EMF/free losses and free steering response can be informed by these logs. Carpet coefficient, loaded
scrub, traction-current onset, rolling resistance and whole-robot acceleration/yaw response remain estimates.
The old 2.4% fit refers to a separate simplified steering-profile fit, not a validated full ground simulation.
The saved TunerConstants reference also differs from runtime defaults: kP/kD 100/0.5 versus 80/0.25, drive
supply 70 A versus 40 A, speed 5.12 versus 5.30 m/s, module offsets 10.75 versus 10.875 inches. These are
documented provenance differences; runtime limits are retained rather than guessed from a potentially older file.

All robots currently use the same MK5n motor/controller model, with robot-specific mass/inertia/module spacing.
The owner explicitly confirmed on November 7: keep every current robot on MK5n swerve for now. Hardware
differences below are provenance notes, not an instruction to switch team robots to their real motor profiles.
The saved Goldfire4 code instead describes Vortex drive/NEO550 steering, 3-inch wheels and other gearing.
Its YAGSL controller disables cosine compensation and chassis discretization. Those are hardware/controller
differences, not evidence for copying YAGSL PID gains into CTRE-style rotation units. No hardware profile or
turn-rate cap is silently replaced in this pass. YAGSL's maximum angular speed legitimately comes from maximum
wheel speed divided by module radius; the generic CTRE template's 0.75 rot/s is a different configuration.

## Root corrections

Previously `physBot` applied identical carpet steering scrub to a loaded and airborne wheel, independent of mass,
terrain support or grip. The new term scales the existing nominal scrub voltage by each wheel's actual normal
force and carpet grip. Bearing loss remains when airborne. The nominal 0.25 V at 55 kg / four wheels, mu 1.15 is
retained as an empirical assumption, not a new measurement. The existing moving-contact fade is retained.
Load transfer and belly support now affect steering resistance as well as available tire traction.

Steering friction is integrated with piecewise-constant motor torque. If a powered module crosses zero speed
within a tick, only the remaining fraction accelerates it in the new direction. Static friction holds when motor
torque cannot overcome it. Passive friction cannot reverse a module or add energy, including after a large load change.
Electrical current limits/power accounting remain in force. This changes the common physics used by the host,
local driving and client prediction without adding a second network model or changing the wire format.
The compatibility version advances from 7 to 8 so older physics clients cannot join a new host. Existing room
version-rejection messaging remains; dedicated hosts already refresh updated empty rooms automatically.

The loss/jitter wire check also exposed a pre-existing online contact defect, reproduced on unchanged main:
`netDraw` disabled position-only bumper contacts when the mapped snapshot timestamp was over 250 ms old,
even though the same visible fuel remained on screen and the local robot continued predicting movement.
A delayed host clock or a real packet gap therefore let the bumper visibly swallow fuel. Checking arrival age
alone was insufficient: actual packet gaps also need solid contact with visible fuel. The final fix keeps the
existing position-only contacts active for displayed loose fuel throughout client playback. Host samples,
velocities, catches, scoring, airborne clearance and respawn/ownership reset rules remain unchanged; this adds
no extrapolated ball motion or second collision impulse. Replay rendering still uses authoritative snapshots.

The wire harness now waits (at most 10 additional seconds) for its existing required injected-loss count;
fixed wall-clock duration sometimes delivered only 9 losses instead of the asserted 11. No physical bound was
relaxed. A separate `--clock-lag` case shifts the mapped host clock by 300 ms under the same loss/jitter transport.
Direct `netDraw` regressions cover snapshot ages 60/350/1000 ms, fresh and missing receipts, unchanged raw fuel
samples and zero added velocity. On old main the delayed-snapshot contact assertion fails; candidate passes.

The longer loss window then exposed a second pre-existing contact weakness: a buffered ball compressed into
the bumper by the allowed 3 cm could exceed the old 4 cm anchor test (which also included a 1.5 cm contact
margin). A later row crossed by the prediction had no buffered contact yet. Nearest-face ejection could send
either through the rear. The anchor allowance now includes existing foam give, contact margin and centimetre
rounding. For a true predicted overlap, the buffered robot's exterior side supplies the exit direction; fuel
that the immediate bumper has not reached is unchanged. Existing clearance and discontinuity guards remain.
The pair solver retains its 24-pass bound and now exits on its original 0.5 mm convergence target instead of
stopping unconditionally after eight unblocked passes. This avoids residual row overlap after a large correction.
New regressions cover all four entry sides, three headings, three compression amounts, multiple rows and two
latency leads, plus no early fuel movement and separated rows. They fail before the entry-side correction.
Both buffered and current bumper heights must overlap the fuel before entry-side anchoring: an airborne
predicted robot cannot drag carpet fuel from an older grounded reference. The regression covers that case too.

## Primary references checked

- [WPILib swerve kinematics](https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/swerve-drive-kinematics.html):
  module geometry, nearest-angle optimization and cosine compensation during direction changes.
- [CTRE swerve simulation](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/mechanisms/swerve/swerve-simulation.html):
  its built-in model assumes perfect swerve/no scrub or slip; it is not independent carpet validation.
- [CTRE builder API](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/mechanisms/swerve/swerve-builder-api.html):
  module locations, steering/drive coupling and robot-specific slip-current calibration.
- [SDS MK5n manufacturer listing](https://andymark.com/products/sds-mk5n-swerve-module): hardware and steering gearing.
- [Goldfire4 controller](https://github.com/awtybots/Goldfire4-Rookie/blob/main/src/main/java/frc/robot/subsystems/swervedrive/SwerveSubsystem.java)
  and fixtures pinned to `c8166f5`: controller flags and hardware mismatch above.
- [YAGSL SwerveMath](https://broncbotz3481.github.io/YAGSL-Lib/docs/swervelib/math/SwerveMath.html): geometric angular limit.

## Validation and continuation

Completed so far: old source fails the new supported-steering regression; candidate passes it and existing
drivephysics tests. New tests cover independent load/grip changes, airborne mass independence, dissipative
friction at either sign/zero, current budgets, continuous angle wrap and optimized 45/90/180-degree changes.
A powered reversal agrees with a 1-microsecond reference solve. An initial impulse approximation regressed the
9995 coasting fixture by 0.17 mm beyond its 3 cm limit; the within-tick zero-crossing solve fixes it. The original
straight/coast test is unchanged and passes. No tire constants or steering gains were retuned to satisfy it.
Final repeat application/performance and production checks are pending; do not claim release yet.
Raw logs and release receipt go under `work/swerve-ground-2026-11-07/`; update this section after checks.

To calibrate actual feel, capture loaded carpet maneuvers at known mass, wheel tread, module gearing and battery:
straight launch/coast/brake, 90-degree translation change, forward/reverse, spin-up/spin-down and simultaneous
translation/rotation. Log requests, individual angle/speed/voltage/current, gyro yaw/rate and an independent
position reference where available. Separate fit and holdout maneuvers. Compare yaw rise/settling, slip onset,
direction-change path and stopping distance; do not fit tire parameters to encoder-only odometry.
Tire laws remain empirical and support quasi-static; no claim of full hardware validation is made.
