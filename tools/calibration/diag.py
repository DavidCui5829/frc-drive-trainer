import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np
exec(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/fit.py').read().split("names={2:")[0])  # reuse helpers
def coefs(rowsets):
    X=[];Y=[];dts=[]
    for (t,u,v) in rowsets:
        for k in range(len(t)-1):
            X.append([v[k],u[k],np.sign(v[k])]); Y.append(v[k+1]); dts.append(t[k+1]-t[k])
    c,*_=np.linalg.lstsq(np.array(X),np.array(Y),rcond=None); return c, np.mean(dts)
for w in [1,9]:
    rows={}; allr=[]
    for i in [2,4,6,8]:
        r=prep(i,window=w); rows[i]=r; allr+=list(r.values())
    (al,be,ga),T=coefs(allr)
    kS=-ga/be; kV=(1-al)/be; kA=(al-1)*T/(be*np.log(al))
    # sim velocity per test
    simerr=[];meas=[]
    for i in rows:
        for nm,(t,u,v) in rows[i].items():
            x=v[0]; sim=[x]
            for k in range(len(t)-1):
                x=al*x+be*u[k]+ga*np.sign(x); sim.append(x)
            simerr+=list(v-np.array(sim)); meas+=list(v)
    simerr=np.array(simerr);meas=np.array(meas)
    r2sim=1-np.sum(simerr**2)/np.sum((meas-meas.mean())**2)
    # accel R^2: measured accel vs model accel (u - kS sgn - kV v)/kA
    am=[];ap=[]
    for i in rows:
        for nm,(t,u,v) in rows[i].items():
            a_=np.diff(v)/np.diff(t)
            am+=list(a_); ap+=list((u[:-1]-kS*np.sign(v[:-1])-kV*v[:-1])/kA)
    am=np.array(am);ap=np.array(ap)
    r2acc=1-np.sum((am-ap)**2)/np.sum((am-am.mean())**2)
    print(f'window {w}: kS={kS:.4f} kV={kV:.5f} kA={kA:.5f} | sim vel R2={r2sim:.4f} RMSE={np.sqrt(np.mean(simerr**2)):.3f} rps | accel R2={r2acc:.3f}')

# LQR velocity kP (scalar discrete), Phoenix-style 1 kHz loop, no delay
def lqr_kp(kV,kA,T=0.001,qerr=1.0,reff=7.0):
    A=np.exp(-kV/kA*T); B=(1-A)/kV
    Q=1/qerr**2; R=1/reff**2; P=Q
    for _ in range(200000):
        Pn=A*A*P-(A*P*B)**2/(R+B*B*P)+Q
        if abs(Pn-P)<1e-12*max(1,P): P=Pn; break
        P=Pn
    return B*P*A/(R+B*B*P)
print('LQR kP (V per rps error), T=1ms, maxErr=1 rps, maxEffort=7V:')
for kA in [0.0006,0.002,0.006,0.010,0.012]:
    print(f'  kA={kA}: kP={lqr_kp(0.1145,kA):.3f}   (maxErr 2rps: {lqr_kp(0.1145,kA,qerr=2):.3f})')
