import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
MS=d['DriveState/ModuleStates']; MT=d['DriveState/ModuleTargets']
t=MS[:,0]
tang=np.degrees(MT[:,2]); ang=np.degrees(MS[:,2])
# detect target changes
ch=np.where(np.abs(np.diff(tang))>2)[0]
print('target angle changes (FL) count', len(ch), 'times', np.round(t[ch][:40],2))
err=(ang-tang+180)%360-180
m=(t>37)
print('teleop FL err rms', np.sqrt(np.mean(err[m]**2)), 'max', np.abs(err[m]).max())
for i in [1,3,5,7]:
    W=d[f'Phoenix6/TalonFX-{i}/Velocity']; print(f'FX{i} steer |vel| max over log', np.abs(W[:,1]).max())
for i in [2,4,6,8]:
    W=d[f'Phoenix6/TalonFX-{i}/Velocity']; mm=(W[:,0]>37)&(W[:,0]<41.8); print(f'FX{i} drive |vel| max teleop pre-sysid', np.abs(W[mm,1]).max())
