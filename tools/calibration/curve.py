import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
tests = {'QF':(41.892,51.049),'QR':(53.209,63.109),'DF':(69.949,75.149),'DR':(77.109,82.569)}
def seg(i, a, b):
    V = d[f'Phoenix6/TalonFX-{i}/MotorVoltage']; W = d[f'Phoenix6/TalonFX-{i}/Velocity']; P=d[f'Phoenix6/TalonFX-{i}/Position']
    t = W[(W[:,0]>=a)&(W[:,0]<=b),0]
    v = W[(W[:,0]>=a)&(W[:,0]<=b),1]
    u = np.interp(t, V[:,0], V[:,1])
    return t,u,v
for i in [2]:
  for nm in ['QF','QR']:
    a,b = tests[nm]
    t,u,v = seg(i,a,b)
    print('==', nm, 'FX', i, 'n', len(t), 'dt median', np.median(np.diff(t)))
    for k in range(0,len(t),40):
        print(f'{t[k]-a:6.2f}s  V={u[k]:6.3f}  vel={v[k]:7.2f}  V/vel={u[k]/v[k] if abs(v[k])>0.5 else float("nan"):.4f}')
