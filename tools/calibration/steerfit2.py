# This fit describes the turns as a trapezoid profile. The robot has none (see steerturns.py): 5829's steering no longer uses it.
import numpy as np, pickle, math, sys
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
exec(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/steerfit.py').read().split('def sim(')[0])
def trap(step, a, vmax, delay, t):
    d=abs(step); s=np.sign(step)
    ta=vmax/a; da=0.5*a*ta**2
    if 2*da>d: ta=math.sqrt(d/a); vpk=a*ta; tc=0
    else: vpk=vmax; tc=(d-2*da)/vmax
    T=2*ta+tc
    out=[]
    for tt in t:
        u=tt-delay
        if u<=0: x=0
        elif u<ta: x=0.5*a*u*u
        elif u<ta+tc: x=0.5*a*ta*ta+vpk*(u-ta)
        elif u<T: r=T-u; x=d-0.5*a*r*r
        else: x=d
        out.append(s*x)
    return np.array(out)
cases=[(fx,t0) for t0 in [23.175,34.891,48.012,54.632] for fx in [1,3,5,7]]
data=[]
for fx,t0 in cases:
    t,p,tv,v=trace(fx,t0); step=np.median(p[-10:])
    if abs(step)<0.05: continue
    data.append((t,p,step))
best=None
for a in np.arange(40,400,10):
    for vmax in np.arange(2.0,6.01,0.1):
        for delay in [0.0,0.005,0.01,0.015,0.02]:
            tot=0;n=0
            for t,p,step in data:
                m=(t>=0)&(t<=0.3); sp=trap(step,a,vmax,delay,t[m])
                tot+=np.sum(((sp-p[m])/abs(step))**2); n+=m.sum()
            e=math.sqrt(tot/n)
            if best is None or e<best[0]: best=(e,a,vmax,delay)
print('BEST rms(norm), a rot/s^2, vmax rot/s, delay s:',best)
e,a,vmax,delay=best
for t,p,step in data[:6]:
    m=(t>=0)&(t<=0.2); sp=trap(step,a,vmax,delay,t[m])
    print(f'step {step*360:6.1f}: max abs err {np.max(np.abs(sp-p[m]))*360:5.1f} deg ; t90 log {t[m][np.argmax(np.abs(p[m])>=0.9*abs(step))]*1000:4.0f}ms sim {t[m][np.argmax(np.abs(sp)>=0.9*abs(step))]*1000:4.0f}ms')
