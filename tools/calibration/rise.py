import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
tests = {'DF':(69.949,75.149),'DR':(77.109,82.569)}
kS,kV=0.04,0.1145
for nm,(a,b) in tests.items():
  for i in [2,4,6,8]:
    V = d[f'Phoenix6/TalonFX-{i}/MotorVoltage']; W = d[f'Phoenix6/TalonFX-{i}/Velocity']
    m=(W[:,0]>=a)&(W[:,0]<=a+0.12); t=W[m,0]; v=W[m,1]
    u=np.interp(t,V[:,0],V[:,1])
    vss = np.mean(W[(W[:,0]>a+1)&(W[:,0]<b-0.2),1])
    # time to 63% of steady state
    k = np.argmax(np.abs(v) >= 0.632*abs(vss)); k0=np.argmax(np.abs(v)>0.5)
    acc = np.gradient(v,t)
    kAs = [(u[j]-kS*np.sign(v[j])-kV*v[j])/acc[j] for j in range(len(t)) if abs(acc[j])>300 and abs(v[j])>0.5 and np.sign(acc[j])==np.sign(vss)]
    print(f'{nm} FX{i}: vss={vss:6.2f} rps  peak={v[np.argmax(np.abs(v))]:6.2f}  overshoot={100*(abs(v).max()/abs(vss)-1):4.1f}%  t(start->63%)={(t[k]-t[k0])*1000:4.0f} ms  samples in rise={k-k0}  kA pts={np.round(kAs,4)}')
fd = d['DriveState/FailedDaqs']; op=d['DriveState/OdometryPeriod']
print('FailedDaqs max', fd[:,1].max(), ' odometry period median', np.median(op[:,1]), 'max', op[:,1].max())
