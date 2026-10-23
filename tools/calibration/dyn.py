import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
tests = {'QF':(41.892,51.049),'QR':(53.209,63.109),'DF':(69.949,75.149),'DR':(77.109,82.569)}
for nm in ['DF','DR']:
    a,b = tests[nm]
    print('==',nm)
    for i in [2,4,6,8]:
        V = d[f'Phoenix6/TalonFX-{i}/MotorVoltage']; W = d[f'Phoenix6/TalonFX-{i}/Velocity']
        m = (W[:,0]>=a-0.1)&(W[:,0]<=b+0.3)
        t = W[m,0]; v=W[m,1]; u=np.interp(t,V[:,0],V[:,1])
        line=[]
        for k in list(range(0,30,1))+list(range(30,len(t),25)):
            if k < len(t): line.append(f'{t[k]-a:5.2f}:{u[k]:5.2f}V/{v[k]:6.2f}')
        print(f' FX{i}:'); print('   '+'  '.join(line[:30])); print('   '+'  '.join(line[30:]))
