# Register a separate Onshape export onto a built robot (see README 6.5).
# usage: python3 register_icp.py robot.bin export.bin '[structural group ids]' '[new-part group ids]' out.json
#   (.bin files from inspect/dumppts.mjs; candidates are written best-first: check 'inl' high and 'extraHit' near 0)
import numpy as np, json, sys, itertools
def load(path):
    b=open(path,'rb').read();n=int(np.frombuffer(b[:4],np.uint32)[0])
    P=np.frombuffer(b[4:4+n*12],np.float32).reshape(n,3).astype(np.float64);G=np.frombuffer(b[4+n*12:4+n*14],np.uint16)
    return P,G
def rots24():
    out=[]
    for pm in itertools.permutations(range(3)):
        for sg in itertools.product([1,-1],repeat=3):
            M=np.zeros((3,3))
            for r in range(3):M[r,pm[r]]=sg[r]
            if round(np.linalg.det(M))==1:out.append(M)
    return out
def vox(P,h,lo,shape):
    I=np.floor((P-lo)/h).astype(int);ok=np.all((I>=0)&(I<np.array(shape)),1);I=I[ok]
    V=np.zeros(shape,np.float32);V[I[:,0],I[:,1],I[:,2]]=1;return V
def coarse(Src,Tgt,h=0.01):
    lo=Tgt.min(0)-0.02;shapeT=np.ceil((Tgt.max(0)+0.02-lo)/h).astype(int)
    T=vox(Tgt,h,lo,shapeT)
    best=[]
    for M in rots24():
        R=Src@M.T;rlo=R.min(0);shapeS=np.ceil((R.max(0)-rlo)/h).astype(int)+1
        S=vox(R,h,rlo,shapeS);ns=S.sum()
        sh=shapeT+shapeS
        F=np.fft.rfftn(T,sh)*np.conj(np.fft.rfftn(S,sh))
        C=np.fft.irfftn(F,sh)
        k=np.unravel_index(np.argmax(C),C.shape);sc=C[k]/ns
        off=np.array([k[i] if k[i]<shapeT[i] else k[i]-sh[i] for i in range(3)])
        t=lo+off*h-rlo
        best.append((sc,M,t))
    best.sort(key=lambda x:-x[0]);return best
def icp(Src,Tgt,M,t,iters=60,r0=0.03,tree=None):
    from scipy.spatial import cKDTree
    tree=tree or cKDTree(Tgt)
    R=M.copy();T=np.array(t,float);r=r0
    for it in range(iters):
        X=Src@R.T+T;d,i=tree.query(X,distance_upper_bound=r)
        ok=np.isfinite(d)
        if ok.sum()<20:break
        A=X[ok];B=Tgt[i[ok]]
        ca=A.mean(0);cb=B.mean(0);H=(A-ca).T@(B-cb);U,Sv,Vt=np.linalg.svd(H);D=np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))]);dR=Vt.T@D@U.T
        R=dR@R;T=dR@(T-ca)+cb
        r=max(0.004,r*0.9)
    X=Src@R.T+T;d,_=tree.query(X);inl=float((d<0.004).mean())
    return R,T,inl
from scipy.spatial import cKDTree
tgt,src,keep,extra,out=sys.argv[1],sys.argv[2],json.loads(sys.argv[3]),json.loads(sys.argv[4]),sys.argv[5]
Pt,Gt=load(tgt);Ps,Gs=load(src)
rng=np.random.default_rng(1)
S=Ps[np.isin(Gs,keep)];E=Ps[np.isin(Gs,extra)]
Tsub=Pt[rng.choice(len(Pt),min(len(Pt),1500000),replace=False)]
best=coarse(S,Tsub)
tree=cKDTree(Pt)
Ssub=S[rng.choice(len(S),min(len(S),6000),replace=False)];Esub=E[rng.choice(len(E),min(len(E),6000),replace=False)]
res=[]
for sc,M,t in best[:6]:
    R,T,_=icp(Ssub,Pt,M,t,tree=tree,iters=80)
    d,_=tree.query(Ssub@R.T+T);inl=float((d<0.003).mean());d2,_=tree.query(Esub@R.T+T);col=float((d2<0.003).mean())
    res.append(dict(coarse=float(sc),inl=inl,extraHit=col,R=R.tolist(),t=T.tolist()))
    print(round(float(sc),3),'inl',round(inl,3),'extra-on-existing',round(col,3),np.round(R,3).tolist(),np.round(T,4).tolist())
json.dump(res,open(out,'w'))
