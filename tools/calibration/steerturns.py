"""The logged steering turns, cut out of a rotation SysId log for tests/steerturns.test.mjs, and the control law read from the log.
   python3 -I steerturns.py logs/rio_2026-10-22_22-48-01_rotation.wpilog ../../tests/fixtures/steerturns.json
Two sets of 16 turns (4 modules x 4 starts), robot on blocks, 100 Hz signals:
  sysid    SysIdSwerveRotation turning every module across the robot (45 and 135 degrees) at the start of each test
  driving  the driver's normal swerve request turning them back (45 degrees) when the test ends
Both are plain position requests: SysIdSwerveRotation sends PositionVoltage, and every CTRE swerve request steers with
SteerRequestType.Position unless told otherwise (Phoenix 6 sources, 25.4.0 and 26.1.1).
Angles are degrees from where the module stood; times are ms after the test's start or end in the log. """
import sys, os, json
from statistics import median
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wpilog import read_wpilog, decode

ver, extra, entries, records = read_wpilog(sys.argv[1])
ids = {name: (i, typ) for i, (name, typ, meta) in entries.items()}
def series(name):
    i, typ = ids[name]
    return [(ts/1e6, decode(typ, p)) for ts, p in records[i]]
MOTORS = {1: 9, 3: 10, 5: 11, 7: 12}   # steer TalonFX id: its CANcoder's id
COUNT = 360/4096                       # one CANcoder count, degrees
enc = {m: series(f'Phoenix6/CANcoder-{c}/Position') for m, c in MOTORS.items()}
volt = {m: series(f'Phoenix6/TalonFX-{m}/MotorVoltage') for m in MOTORS}

starts, stops, prev = [], [], 'none'
for t, v in series('SysIdRotation_State'):
    if v != prev: (stops if v == 'none' else starts).append(t)
    prev = v

def turn(t0, m):
    P = [(t-t0, p*360) for t, p in enc[m] if -0.1 < t-t0 < 0.6]
    a = median(p for t, p in P if t < 0.005); b = round(median(p for t, p in P if t > 0.45)/45)*45   # every target is a multiple of 45 degrees
    cut = lambda A, k, d: [[round(t*1e3, 1), round(k(v), d)] for t, v in A if 0 <= t <= 0.25]
    return dict(t0=t0, motor=m, turn=round(b-a, 2), encoder=cut(P, lambda p: p-a, 2),
                volts=cut([(t-t0, v) for t, v in volt[m]], lambda v: v, 2))
out = {'log': os.path.basename(sys.argv[1]), 'sysid': [turn(t, m) for t in starts for m in MOTORS],
       'driving': [turn(t, m) for t in stops for m in MOTORS]}
for k in ('sysid', 'driving'):
    print(k, 'overshoot, degrees:', ' '.join('%.1f' % max((p-q['turn'])*(1 if q['turn'] > 0 else -1) for _, p in q['encoder']) for q in out[k]))
if len(sys.argv) > 2:
    with open(sys.argv[2], 'w') as f:
        f.write('{"log":%s' % json.dumps(out['log']))
        for k in ('sysid', 'driving'):
            f.write(',\n"%s":[\n' % k + ',\n'.join(json.dumps(q, separators=(',', ':')) for q in out[k]) + ']')
        f.write('}\n')

# At standstill the motor voltage is kP x error + kS, and the error is a whole number of encoder counts: that gives the gains.
by = {}
for m in MOTORS:
    j = 0; E = enc[m]
    for t, v in volt[m]:
        while j+1 < len(E) and E[j+1][0] <= t: j += 1
        near = [p for _, p in E[max(0, j-3):j+4]]
        if len(near) < 7 or max(near) != min(near): continue   # the module has stood still for 70 ms
        d = near[0]*360; n = round((round(d/45)*45-d)/COUNT)
        if n and abs(n) <= 8 and v*n > 0: by.setdefault(abs(n), []).append(abs(v))
print('counts off target: median volts at standstill (Talon rounds down to 0.01 V) | kP 100, kS 0.1 | kP 80, kS 0.1')
for n in sorted(by):
    f = lambda kp: int((kp*n/4096+0.1)*100)/100
    print(f'  {n}: {median(by[n]):.2f} ({len(by[n])} samples) | {f(100):.2f} | {f(80):.2f}')
