import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
tests = {'QF':(41.892,51.049),'QR':(53.209,63.109),'DF':(69.949,75.149),'DR':(77.109,82.569)}
MS=d['DriveState/ModuleStates']; MT=d['DriveState/ModuleTargets']
names=['FL','FR','BL','BR']
for nm,(a,b) in tests.items():
    m=(MS[:,0]>=a+0.3)&(MS[:,0]<=b-0.1)
    s=MS[m]; tg=MT[m]
    out=[]
    for j in range(4):
        ang=np.degrees(s[:,2+2*j]); tang=np.degrees(tg[:,2+2*j])
        err=(ang-tang+180)%360-180
        out.append(f'{names[j]}: tgt {np.median(tang):6.1f} err rms {np.sqrt(np.mean(err**2)):.2f} max {np.abs(err).max():.2f} deg')
    print(nm, ' | '.join(out))
# Unit check: module speed vs rotor velocity (FL drive = FX2)
W=d['Phoenix6/TalonFX-2/Velocity']; a,b=tests['QF']
m=(MS[:,0]>a+5)&(MS[:,0]<a+6)
sp=np.mean(MS[m,1]); rv=np.mean(W[(W[:,0]>a+5)&(W[:,0]<a+6),1])
print('FL speed m/s', sp, 'rotor rps', rv, 'ratio m/s per rotor rps', sp/rv, ' expected', 2*np.pi*0.0508/6.026785714285714)
# Speeds struct
CS=d['DriveState/Speeds']; m=(CS[:,0]>a+8)&(CS[:,0]<a+9)
print('chassis vx at ~8.5V (QF)', CS[m,1].mean())
# battery
for i in [2]:
    SV=d[f'Phoenix6/TalonFX-{i}/SupplyVoltage']; print('supply V range whole log', SV[:,1].min(), SV[:,1].max())
