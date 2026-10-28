import json,sys,math
from pathplannerlib.path import PathPlannerPath
from pathplannerlib.config import RobotConfig, ModuleConfig
from wpimath.geometry import Translation2d, Rotation2d
from wpimath.kinematics import ChassisSpeeds
from wpimath.system.plant import DCMotor
st=json.load(open(sys.argv[1]))
m={'krakenX60':DCMotor.krakenX60,'NEO':DCMotor.NEO,'vortex':DCMotor.neoVortex}[st['driveMotorType']](1).withReduction(st['driveGearing'])
mc=ModuleConfig(st['driveWheelRadius'],st['maxDriveSpeed'],st['wheelCOF'],m,st['driveCurrentLimit'],1)
cfg=RobotConfig(st['robotMass'],st['robotMOI'],mc,[Translation2d(st[k+'ModuleX'],st[k+'ModuleY']) for k in ('fl','fr','bl','br')])
out={}
for f in sys.argv[2:]:
    j=json.load(open(f))
    for e in j['eventMarkers']: e['command']=None      # the robot's commands are not needed for the timing
    p=PathPlannerPath._fromJson(j)
    t=p.getIdealTrajectory(cfg)
    out[f.split('/')[-1]]=sorted([[type(e).__name__,round(e.getTimestamp(),6)] for e in t.getEvents()])
print(json.dumps(out))
