# This fit assumes a Motion Magic Expo profile. The logged turns had none (see steerturns.py), so 5829's steering no longer uses it.
import numpy as np, pickle, math
r=pickle.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/rot.pkl','rb'))
def trace(fx,t0,pad=0.05,dur=0.35):
    P=r[f'Phoenix6/TalonFX-{fx}/Position']; V=r[f'Phoenix6/TalonFX-{fx}/MotorVoltage']
    m=(P[:,0]>=t0-pad)&(P[:,0]<=t0+dur); t=P[m,0]; p=P[m,1]
    mv=(V[:,0]>=t0-pad)&(V[:,0]<=t0+dur); tv=V[mv,0]; v=V[mv,1]
    # onset = first voltage sample > 0.5 V in magnitude
    k=np.argmax(np.abs(v)>0.5); ton=tv[k]
    return t-ton, p-p[0], tv-ton, v
def sim(step, J, Ilim=60.0, kP=100, kD=0.5, kSc=0.1, kVc=2.49, kSf=0.07, R=0.043, ke=2.46, fb_period=0.01, fb_delay=0.004, T=0.35, Vbus=11.8, dly=0.0):
    kVe=0.12*26.0909; kAe=0.8/26.0909
    dt=0.0002; n=int(T/dt)
    x=0.0; w=0.0  # rot, rot/s
    ps=0.0; vs=0.0 # profile
    meas_p=0.0; meas_v=0.0; next_fb=fb_delay; hist=[]
    out_t=[];out_p=[];out_v=[]
    V=0.0; ctl_next=0.0
    kt=ke/(2*math.pi)  # Nm/A at module
    for i in range(n):
        t=i*dt
        hist.append((t,x,w))
        if t>=next_fb:
            # sample of state fb_delay ago
            td=t-fb_delay
            j=max(0,int(td/dt)); meas_p,meas_v=hist[j][1],hist[j][2]
            next_fb+=fb_period
        if t>=ctl_next:
            ctl_next+=0.001
            # expo profile toward step
            e_t=step-ps; d=np.sign(e_t)
            if abs(e_t)<1e-5 and abs(vs)<1e-3: ps=step; vs=0; a=0
            else:
                av=abs(vs)
                stop=(kAe/kVe)*(av-(12/kVe)*math.log(1+kVe*av/12)) if av>0 else 0
                moving_toward = np.sign(vs)==d or vs==0
                if moving_toward and abs(e_t)>stop:
                    a=d*(12-kVe*av)/kAe
                else:
                    a=-np.sign(vs)*(12+kVe*av)/kAe if vs!=0 else 0
                vs_new=vs+a*0.001
                if vs!=0 and np.sign(vs_new)!=np.sign(vs) and not moving_toward: vs_new=0
                if np.sign(vs)!=np.sign(vs_new) and vs!=0 and abs(step-ps)<0.002: vs_new=0
                ps+=vs*0.001+0.5*a*0.001**2; vs=vs_new
                if (d>0 and ps>step) or (d<0 and ps<step): ps=step; vs=0
            err=ps-meas_p
            V=kVc*vs+kP*err+kD*(vs-meas_v)+(kSc*np.sign(err) if abs(err)>1e-6 else 0)
            V=max(-Vbus,min(Vbus,V))
        I=(V-kSf*np.sign(w)-ke*w)/R if w!=0 else (V - np.sign(V)*min(abs(V),kSf))/R
        I=max(-Ilim,min(Ilim,I))
        acc=kt*I/(2*math.pi*J)
        w+=acc*dt; x+=w*dt
        if i%50==0: out_t.append(t); out_p.append(x); out_v.append(V)
    return np.array(out_t),np.array(out_p),np.array(out_v)
cases=[(1,23.175),(3,23.175),(5,23.175),(1,34.891),(3,34.891),(7,48.012),(5,54.632)]
def err_for(J,Ilim):
    tot=0;n=0
    for fx,t0 in cases:
        t,p,tv,v=trace(fx,t0)
        step=np.median(p[-10:])
        st,sp,sv=sim(step,J,Ilim)
        m=(t>=0)&(t<=0.3)
        sim_p=np.interp(t[m],st,sp)
        tot+=np.sum(((sim_p-p[m])/abs(step))**2); n+=m.sum()
    return math.sqrt(tot/n)
best=None
for J in [0.004,0.006,0.008,0.010,0.013,0.016,0.02,0.025]:
    for Il in [40,60,80]:
        e=err_for(J,Il)
        if best is None or e<best[0]: best=(e,J,Il)
        print(f'J={J:.3f} Ilim={Il} rms norm err={e:.4f}')
print('BEST',best)
e,J,Il=best
for fx,t0 in cases[:2]:
    t,p,tv,v=trace(fx,t0); step=np.median(p[-10:]); st,sp,sv=sim(step,J,Il)
    print(f'FX{fx} t0={t0} step {step*360:.0f}deg')
    for tt in [0.01,0.02,0.03,0.04,0.05,0.06,0.08,0.10,0.12,0.15,0.2]:
        print(f'   t={tt*1000:3.0f}ms log {np.interp(tt,t,p)*360:6.1f}  sim {np.interp(tt,st,sp)*360:6.1f} | V log {np.interp(tt,tv,v):5.2f} sim {np.interp(tt,st,sv):5.2f}')
