import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle
d = pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','rb'))
tests = {'QF':(41.892,51.049),'QR':(53.209,63.109),'DF':(69.949,75.149),'DR':(77.109,82.569)}

def seg(i, a, b):
    V = d[f'Phoenix6/TalonFX-{i}/MotorVoltage']; W = d[f'Phoenix6/TalonFX-{i}/Velocity']
    m = (W[:,0]>=a)&(W[:,0]<=b)
    t = W[m,0]; v = W[m,1]
    # voltage: most recent sample at or before t (zero-order hold, like SysId)
    idx = np.searchsorted(V[:,0], t, side='right')-1
    u = V[np.clip(idx,0,len(V)-1),1]
    return t,u,v

def median_filter(x, w):
    if w<=1: return x.copy()
    h=w//2; out=x.copy()
    for k in range(len(x)):
        out[k]=np.median(x[max(0,k-h):k+h+1])
    return out

def prep(i, thresh=0.2, window=1):
    """returns list of (x_k, u_k, x_{k+1}, dt) rows per test, trimmed like SysId"""
    rows={}
    for nm,(a,b) in tests.items():
        t,u,v = seg(i,a,b)
        v = median_filter(v, window)
        if nm.startswith('Q'):
            keep = np.abs(v) > thresh
            # also require voltage nonzero (end of test)
            keep &= np.abs(u) > 1e-3
            t,u,v = t[keep],u[keep],v[keep]
        else:
            # trim: drop data before max acceleration, drop after voltage drops
            keep = np.abs(u) > 1e-3
            t,u,v = t[keep],u[keep],v[keep]
            acc = np.diff(v)/np.diff(t)
            k0 = int(np.argmax(np.abs(acc)))
            t,u,v = t[k0:],u[k0:],v[k0:]
        rows[nm]=(t,u,v)
    return rows

def ols(rowsets):
    X=[];Y=[];dts=[]
    for (t,u,v) in rowsets:
        for k in range(len(t)-1):
            X.append([v[k], u[k], np.sign(v[k])]); Y.append(v[k+1]); dts.append(t[k+1]-t[k])
    X=np.array(X);Y=np.array(Y);T=np.mean(dts)
    coef,res,rk,sv = np.linalg.lstsq(X,Y,rcond=None)
    alpha,beta,gamma = coef
    pred = X@coef
    ss_res = np.sum((Y-pred)**2); ss_tot=np.sum((Y-Y.mean())**2)
    r2 = 1-ss_res/ss_tot; rmse=np.sqrt(ss_res/len(Y))
    kS = -gamma/beta; kV=(1-alpha)/beta; kA = (alpha-1)*T/(beta*np.log(alpha)) if alpha>0 and alpha!=1 else float('nan')
    return dict(kS=kS,kV=kV,kA=kA,r2=r2,rmse=rmse,alpha=alpha,T=T,n=len(Y))

def linfit_qs(rowsets):
    # steady-state style: V = kS sgn(v) + kV v  (quasistatic only)
    X=[];Y=[]
    for (t,u,v) in rowsets:
        for k in range(len(t)):
            X.append([np.sign(v[k]), v[k]]); Y.append(u[k])
    X=np.array(X);Y=np.array(Y)
    c,*_=np.linalg.lstsq(X,Y,rcond=None)
    pred=X@c; r2=1-np.sum((Y-pred)**2)/np.sum((Y-Y.mean())**2)
    return dict(kS=c[0],kV=c[1],r2=r2)

names={2:'FL',4:'FR',6:'BR',8:'BL'}
for w in [1,9]:
  print(f'##### median window {w}')
  allrows=[]
  for i in [2,4,6,8]:
    r = prep(i, window=w)
    allrows += list(r.values())
    f_all = ols(r.values())
    f_q = linfit_qs([r['QF'],r['QR']])
    f_qf = linfit_qs([r['QF']]); f_qr = linfit_qs([r['QR']])
    print(f"FX{i}({names[i]}) ALL: kS={f_all['kS']:.4f} kV={f_all['kV']:.5f} kA={f_all['kA']:.5f} r2={f_all['r2']:.5f} rmse={f_all['rmse']:.3f} T={f_all['T']:.4f} n={f_all['n']}")
    print(f"           QS-only: kS={f_q['kS']:.4f} kV={f_q['kV']:.5f} r2={f_q['r2']:.6f} | fwd kS={f_qf['kS']:.4f} kV={f_qf['kV']:.5f} | rev kS={f_qr['kS']:.4f} kV={f_qr['kV']:.5f}")
  f=ols(allrows)
  print(f"POOLED ALL: kS={f['kS']:.4f} kV={f['kV']:.5f} kA={f['kA']:.5f} r2={f['r2']:.5f} rmse={f['rmse']:.3f}")
