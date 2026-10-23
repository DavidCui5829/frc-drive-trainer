import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
def uniq(name):
    a = d[name]; return sorted(set(a[:,1])) if len(a) else []
for n in ['IsProLicensed','VersionMajor','VersionMinor','VersionBugfix','VersionBuild']:
    print(n, [ (i, uniq(f'Phoenix6/TalonFX-{i}/{n}')) for i in range(1,9)])
print('ConnectedMotor', [ (i, sorted(set(v for t,v in d[f'Phoenix6/TalonFX-{i}/ConnectedMotor']))) for i in range(1,9)])
for i in range(1,9):
    faults = [n for n in d if n.startswith(f'Phoenix6/TalonFX-{i}/Fault_') and np.any(d[n][:,1]!=0)]
    print('TalonFX', i, 'faults set:', faults)
tests = {'QF':(41.892,51.049),'QR':(53.209,63.109),'DF':(69.949,75.149),'DR':(77.109,82.569)}
for nm,(a,b) in tests.items():
    print('=== ', nm, a, b)
    for i in [2,4,6,8,1,3,5,7]:
        V = d[f'Phoenix6/TalonFX-{i}/MotorVoltage']; W = d[f'Phoenix6/TalonFX-{i}/Velocity']
        m = (V[:,0]>=a)&(V[:,0]<=b); mw=(W[:,0]>=a)&(W[:,0]<=b)
        S_ = d[f'Phoenix6/TalonFX-{i}/StatorCurrent']; ms=(S_[:,0]>=a)&(S_[:,0]<=b)
        SV = d[f'Phoenix6/TalonFX-{i}/SupplyVoltage']; msv=(SV[:,0]>=a)&(SV[:,0]<=b)
        print(f'  FX{i}: V [{V[m,1].min():6.2f},{V[m,1].max():6.2f}]  vel [{W[mw,1].min():7.2f},{W[mw,1].max():7.2f}]  stator [{S_[ms,1].min():6.1f},{S_[ms,1].max():6.1f}] supplyV min {SV[msv,1].min():.2f}')
