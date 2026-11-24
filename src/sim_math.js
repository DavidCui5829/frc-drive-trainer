/* Deterministic transcendental functions for the simulation.
   A rollback room re-simulates the match on every page, so every page must compute the same bits. The JavaScript standard
   does not fix Math.sin, cos, exp, log, atan, atan2, tanh or hypot, and V8 has changed them between versions:
   - Chrome 157 rounds some small-angle cosines differently from Chrome 153 (cos(-0.04804411204531789) is ...0031 in 153 and
     ...0030 in 157, about 1 input in 17 million). A server room runs its own Chromium while players run whatever Chrome they
     have, so a room drifted apart by 1e-16 now and then (found 2026-11-23 with tests/rbtrace.mjs: the host differed from
     both joiners in one swerve module's cos(heading + azimuth)).
   - V8 12.4 (Node 22, an older Chrome) computes exp, log, atan, atan2 and tanh with fdlibm; Chrome 153 and 157 return other
     last digits for 1-15 % of inputs (mostly the correctly rounded value). A room with an older and a newer Chromium
     disagreed constantly.
   Here sin and cos are musl's algorithms (fdlibm with the FreeBSD/musl kernels); exp, log, atan, atan2 and tanh are fdlibm's,
   as V8 12.4 has them (bit for bit, checked on 3 million inputs each); hypot is V8's own algorithm, as Chrome 153 and 157 have
   it (bit for bit). All in plain double arithmetic: + - * / and sqrt are exact IEEE 754 operations in every JavaScript engine
   (round to nearest, no fused multiply-add), so the results are the same in every browser and version, within about 1 ulp
   of the browsers' own. Installed as Math.* before the simulation script runs, so the physics, the contact code and three.js
   matrices all use them. sin and cos beyond 2^20*pi/2 (1.6 million radians, never a robot angle) use the browser's
   function, as do NaN and infinities there (NaN either way). tests/simmath.test.mjs checks the bits;
   tests/netmathdeterminism.mjs and tests/netcrossversion.mjs the room physics. The imported-shooter calibration worker
   installs the same functions (SimMath.source), so its results match the page's in every browser. */
(function simMath(root,install){'use strict';
const NAMES=['sin','cos','exp','log','atan','atan2','tanh','hypot'],native=Object.freeze(Object.fromEntries(NAMES.map(k=>[k,root.Math[k]]))),nativeSin=native.sin,nativeCos=native.cos;
const S1=-1.66666666666666324348e-01,S2=8.33333333332248946124e-03,S3=-1.98412698298579493134e-04,S4=2.75573137070700676789e-06,
  S5=-2.50507602534068634195e-08,S6=1.58969099521155010221e-10;
const C1=4.16666666666666019037e-02,C2=-1.38888888888741095749e-03,C3=2.48015872894767294178e-05,C4=-2.75573143513906633035e-07,
  C5=2.08757232129817482790e-09,C6=-1.13596475577881948265e-11;
// pi/2 in 33-bit pieces (n*piece is exact for |n| < 2^20) and their tails; adding and subtracting TOINT rounds to an integer
const INVPIO2=6.36619772367581382433e-01,PIO2_1=1.57079632673412561417e+00,PIO2_1T=6.07710050650619224932e-11,PIO2_2=6.07710050630396597660e-11,
  PIO2_2T=2.02226624879595063154e-21,PIO2_3=2.02226624871116645580e-21,PIO2_3T=8.47842766036889956997e-32,TOINT=6755399441055744;
// musl compares the high 32 bits of |x| (exponent and top of the fraction) with fixed words; each comparison below is the
// same test on |x| itself, against the smallest double with that high word
const F64=new Float64Array(1),U32=new Uint32Array(F64.buffer),HI=new Uint8Array(new Uint16Array([1]).buffer)[0]===1?1:0,LO=1-HI;
const word=h=>{F64[0]=0;U32[HI]=h;return F64[0];},expo=x=>{F64[0]=x;return (U32[HI]>>>20)&0x7ff;};
const PIO4_UP=word(0x3fe921fc),SIN_TINY=word(0x3e500000),COS_TINY=word(0x3e46a09e),MEDIUM=word(0x413921fb),TWO_M16=word(0x3ef00000);
// sin and cos of x + y on [-pi/4, pi/4] (y: the low part left by the reduction; iy: whether there is one)
function kSin(x,y,iy){const z=x*x,w=z*z,r=S2+z*(S3+z*S4)+z*w*(S5+z*S6),v=z*x;return iy===0?x+v*(S1+z*r):x-((z*(0.5*y-v*r)-y)-v*S1);}
function kCos(x,y){const z=x*x,w=z*z,r=z*(C1+z*(C2+z*C3))+w*w*(C4+z*(C5+z*C6)),hz=0.5*z,u=1-hz;return u+(((1-u)-hz)+(z*r-x*y));}
// sin (q = 0) or cos (q = 1, a quarter turn on): x - n*pi/2 = y0 + y1 with |y0| <= pi/4 (musl's __rem_pio2 below
// 2^20*pi/2). A second and third round only when the result cancels (exponent 16 and 49 below x's), where they are exact;
// |y0| < |x|*2^-16 is necessary for the first, so the exponents are read only then.
function trig(x,q){const a=x<0?-x:x;
  if(a<PIO4_UP)return q?(a<COS_TINY?1:kCos(x,0)):(a<SIN_TINY?x:kSin(x,0,0));
  if(!(a<MEDIUM))return q?nativeCos(x):nativeSin(x);   // beyond 2^20*pi/2, infinities, NaN
  const n=(x*INVPIO2+TOINT)-TOINT;let r=x-n*PIO2_1,w=n*PIO2_1T,y0=r-w;
  if((y0<0?-y0:y0)<a*TWO_M16){const ex=expo(x);
    if(ex-expo(y0)>16){let t=r;w=n*PIO2_2;r=t-w;w=n*PIO2_2T-((t-r)-w);y0=r-w;
      if(ex-expo(y0)>49){t=r;w=n*PIO2_3;r=t-w;w=n*PIO2_3T-((t-r)-w);y0=r-w;}}}
  const y1=(r-y0)-w;
  switch((n+q)&3){case 0:return kSin(y0,y1,1);case 1:return kCos(y0,y1);case 2:return -kSin(y0,y1,1);default:return -kCos(y0,y1);}}
function sin(x){return trig(x,0);}
function cos(x){return trig(x,1);}

// ---- fdlibm's exp, expm1, tanh, atan, atan2 and log (as V8 12.4 has them). fdlibm tests the high word of |x| against fixed
// words; the hot functions test |x| against the smallest double with that word instead (the same test, no bit access), and
// scale by 2^k from a table where fdlibm adds k to the exponent field (the same exact result for these normal values).
const hiw=x=>{F64[0]=x;return U32[HI]|0;},low=x=>{F64[0]=x;return U32[LO]>>>0;},withHi=(x,h)=>{F64[0]=x;U32[HI]=h;return F64[0];};
const P2=new Float64Array(2046);for(let k=-1022;k<=1023;k++)P2[k+1022]=word((k+1023)<<20);   // P2[k+1022] = 2^k
const pow2=k=>P2[k+1022];   // k <= 1023; 2^1024 is not a double, so exp and expm1 scale y*2 by 2^1023 for k = 1024
const HUGE=1.0e+300,TINY_=1.0e-300,TWOM1000=9.33263618503218878990e-302,O_THRESHOLD=7.09782712893383973096e+02,U_THRESHOLD=-7.45133219101941108420e+02,
  LN2HI=6.93147180369123816490e-01,LN2LO=1.90821492927058770002e-10,INVLN2=1.44269504088896338700e+00,
  P1=1.66666666666666019037e-01,P2_=-2.77777777770155933842e-03,P3=6.61375632143793436117e-05,P4=-1.65339022054652515390e-06,P5=4.13813679705723846039e-08,
  W_709=word(0x40862E42),W_HALFLN2=word(0x3fd62e43),W_1HALFLN2=word(0x3FF0A2B2),W_2M28=word(0x3e300000),W_56LN2=word(0x4043687A),W_2M54=word(0x3c900000),
  W_22=word(0x40360000),W_ONE=word(0x3ff00000),W_2P66=word(0x44100000),W_07=word(0x3fdc0000),W_2M27=word(0x3e400000),W_1_1875=word(0x3ff30000),
  W_0_6875=word(0x3fe60000),W_2_4375=word(0x40038000);
function exp(x){if(x!==x)return x+x;const xsb=x<0?1:0,ax=xsb?-x:x;let hi=0,lo=0,k=0;
  if(ax>=W_709){if(ax===Infinity)return xsb?0:x;if(x>O_THRESHOLD)return Infinity;if(x<U_THRESHOLD)return 0;}
  if(ax>=W_HALFLN2){   // |x| > ln2/2: x = k*ln2 + (hi - lo)
    if(ax<W_1HALFLN2){if(x===1)return 2.718281828459045;   // as V8: fdlibm's own exp(1) is one ulp above Math.E
      hi=xsb?x+LN2HI:x-LN2HI;lo=xsb?-LN2LO:LN2LO;k=1-xsb-xsb;}
    else{k=(INVLN2*x+(xsb?-0.5:0.5))|0;hi=x-k*LN2HI;lo=k*LN2LO;}
    x=hi-lo;}
  else if(ax<W_2M28)return 1+x;   // |x| < 2^-28
  const t=x*x,c=x-t*(P1+t*(P2_+t*(P3+t*(P4+t*P5))));
  if(k===0)return 1-((x*c)/(c-2.0)-x);
  const y=1-((lo-(x*c)/(2.0-c))-hi);
  return k===1024?y*2*P2[2045]:k>=-1021?y*pow2(k):y*pow2(k+1000)*TWOM1000;}
const Q1=-3.33333333333331316428e-02,Q2=1.58730158725481460165e-03,Q3=-7.93650757867487942473e-05,Q4=4.00821782732936239552e-06,Q5=-2.01099218183624371326e-07;
function expm1(x){if(x!==x)return x+x;const neg=x<0||Object.is(x,-0),ax=neg?-x:x;let y,hi,lo,c=0,t,e,k;
  if(ax>=W_56LN2){   // |x| >= 56*ln2
    if(ax>=W_709){if(ax===Infinity)return neg?-1:x;if(x>O_THRESHOLD)return Infinity;}
    if(neg&&x+TINY_<0)return TINY_-1;}
  if(ax>=W_HALFLN2){if(ax<W_1HALFLN2){if(!neg){hi=x-LN2HI;lo=LN2LO;k=1;}else{hi=x+LN2HI;lo=-LN2LO;k=-1;}}
    else{k=(INVLN2*x+(neg?-0.5:0.5))|0;hi=x-k*LN2HI;lo=k*LN2LO;}
    x=hi-lo;c=(hi-x)-lo;}
  else if(ax<W_2M54){t=HUGE+x;return x-(t-(HUGE+x));}   // |x| < 2^-54
  else k=0;
  const hfx=0.5*x,hxs=x*hfx,r1=1+hxs*(Q1+hxs*(Q2+hxs*(Q3+hxs*(Q4+hxs*Q5))));t=3.0-r1*hfx;e=hxs*((r1-t)/(6.0-x*t));
  if(k===0)return x-(x*e-hxs);
  e=(x*(e-c)-c);e-=hxs;
  if(k===-1)return 0.5*(x-e)-0.5;
  if(k===1)return x<-0.25?-2.0*(e-(x+0.5)):1+2.0*(x-e);
  if(k<=-2||k>56){y=1-(e-x);y=k===1024?y*2*P2[2045]:y*pow2(k);return y-1;}
  if(k<20){y=(1-pow2(-k))-(e-x);}else{y=x-(e+pow2(-k));y+=1;}   // t = 1 - 2^-k, or 2^-k
  return y*pow2(k);}
function tanh(x){if(x!==x)return x+x;const neg=x<0||Object.is(x,-0),ax=neg?-x:x;let t,z;
  if(ax===Infinity)return neg?-1:1;
  if(ax<W_22){if(ax<W_2M28&&HUGE+x>1)return x;   // |x| < 22; below 2^-28: x
    if(ax>=W_ONE){t=expm1(2*ax);z=1-2/(t+2);}else{t=expm1(-2*ax);z=-t/(t+2);}}
  else z=1-TINY_;
  return neg?-z:z;}
const ATANHI=[4.63647609000806093515e-01,7.85398163397448278999e-01,9.82793723247329054082e-01,1.57079632679489655800e+00],
  ATANLO=[2.26987774529616870924e-17,3.06161699786838301793e-17,1.39033110312309984516e-17,6.12323399573676603587e-17],
  AT=[3.33333333333329318027e-01,-1.99999999998764832476e-01,1.42857142725034663711e-01,-1.11111104054623557880e-01,9.09088713343650656196e-02,
    -7.69187620504482999495e-02,6.66107313738753120669e-02,-5.83357013379057348645e-02,4.97687799461593236017e-02,-3.65315727442169155270e-02,1.62858201153657823623e-02];
function atan(x){if(x!==x)return x+x;const neg=x<0||Object.is(x,-0),ax=neg?-x:x;let id;
  if(ax>=W_2P66)return neg?-ATANHI[3]-ATANLO[3]:ATANHI[3]+ATANLO[3];   // |x| >= 2^66
  if(ax<W_07){if(ax<W_2M27&&HUGE+x>1)return x;id=-1;}   // |x| < 0.4375; below 2^-27: x
  else{x=ax;
    if(ax<W_1_1875){if(ax<W_0_6875){id=0;x=(2.0*x-1)/(2.0+x);}else{id=1;x=(x-1)/(x+1);}}
    else if(ax<W_2_4375){id=2;x=(x-1.5)/(1+1.5*x);}else{id=3;x=-1.0/x;}}
  const z=x*x,w=z*z,s1=z*(AT[0]+w*(AT[2]+w*(AT[4]+w*(AT[6]+w*(AT[8]+w*AT[10]))))),s2=w*(AT[1]+w*(AT[3]+w*(AT[5]+w*(AT[7]+w*AT[9]))));
  if(id<0)return x-x*(s1+s2);
  const r=ATANHI[id]-((x*(s1+s2)-ATANLO[id])-x);return neg?-r:r;}
const PI_O_4=7.8539816339744827900E-01,PI_O_2=1.5707963267948965580E+00,PI=3.1415926535897931160E+00,PI_LO=1.2246467991473531772E-16;
function atan2(y,x){y=+y;x=+x;if(x!==x||y!==y)return x+y;
  const hx=hiw(x),ix=hx&0x7fffffff,lx=low(x),hy=hiw(y),iy=hy&0x7fffffff,ly=low(y);
  if(((hx-0x3ff00000)|lx)===0)return atan(y);   // x = 1
  let m=((hy>>>31)&1)|((hx>>>30)&2);   // 2*sign(x) + sign(y)
  if((iy|ly)===0)return m<2?y:m===2?PI+TINY_:-PI-TINY_;
  if((ix|lx)===0)return hy<0?-PI_O_2-TINY_:PI_O_2+TINY_;
  if(ix===0x7ff00000){if(iy===0x7ff00000)return m===0?PI_O_4+TINY_:m===1?-PI_O_4-TINY_:m===2?3.0*PI_O_4+TINY_:-3.0*PI_O_4-TINY_;
    return m===0?0:m===1?-0:m===2?PI+TINY_:-PI-TINY_;}
  if(iy===0x7ff00000)return hy<0?-PI_O_2-TINY_:PI_O_2+TINY_;
  const k=(iy-ix)>>20;let z;
  if(k>60){z=PI_O_2+0.5*PI_LO;m&=1;}else if(hx<0&&k<-60)z=0.0;else z=atan(Math.abs(y/x));
  return m===0?z:m===1?-z:m===2?PI-(z-PI_LO):(z-PI_LO)-PI;}
const TWO54=1.80143985094819840000e+16,LG1=6.666666666666735130e-01,LG2=3.999999999940941908e-01,LG3=2.857142874366239149e-01,LG4=2.222219843214978396e-01,
  LG5=1.818357216161805012e-01,LG6=1.531383769920937332e-01,LG7=1.479819860511658591e-01;
function log(x){let hx=hiw(x);const lx=low(x);let k=0;
  if(hx<0x00100000){if(((hx&0x7fffffff)|lx)===0)return -Infinity;if(hx<0)return NaN;k-=54;x*=TWO54;hx=hiw(x);}   // 0, negative, subnormal
  if(hx>=0x7ff00000)return x+x;
  k+=(hx>>20)-1023;hx&=0x000fffff;let i=(hx+0x95f64)&0x100000;x=withHi(x,hx|(i^0x3ff00000));k+=(i>>20);   // x or x/2 in [sqrt(2)/2, sqrt(2))
  const f=x-1.0;let R;
  if((0x000fffff&(2+hx))<3){if(f===0)return k===0?0:k*LN2HI+k*LN2LO;R=f*f*(0.5-0.33333333333333333*f);return k===0?f-R:k*LN2HI-((R-k*LN2LO)-f);}
  const s=f/(2.0+f),z=s*s,w=z*z,t1=w*(LG2+w*(LG4+w*LG6)),t2=z*(LG1+w*(LG3+w*(LG5+w*LG7))),j=0x6b851-hx;i=(hx-0x6147a)|j;R=t2+t1;
  if(i>0){const hfsq=0.5*f*f;return k===0?f-(hfsq-s*(hfsq+R)):k*LN2HI-((hfsq-(s*(hfsq+R)+k*LN2LO))-f);}
  return k===0?f-s*(f-R):k*LN2HI-((s*(f-R)-k*LN2LO)-f);}
// ---- hypot: V8's builtin (each |argument| divided by the largest, a Kahan-compensated sum of squares, its square root times
// the largest); an infinite argument wins over NaN. Two and three arguments without the loop.
function hypot(x,y,z){const n=arguments.length;
  if(n===2){const a=Math.abs(x),b=Math.abs(y);   // V8: sqrt((a/m)^2 + (b/m)^2) * m, m = max; one ratio is exactly 1
    if(a!==a||b!==b)return a===Infinity||b===Infinity?Infinity:NaN;
    if(a>=b){if(a===Infinity)return Infinity;if(a===0)return 0;const q=b/a;return Math.sqrt(1+q*q)*a;}
    if(b===Infinity)return Infinity;const p=a/b;return Math.sqrt(p*p+1)*b;}
  if(n===3){const a=Math.abs(x),b=Math.abs(y),c=Math.abs(z);
    if(a!==a||b!==b||c!==c)return a===Infinity||b===Infinity||c===Infinity?Infinity:NaN;
    let m=a>b?a:b;if(c>m)m=c;if(m===Infinity)return Infinity;if(m===0)return 0;
    const p=a/m,q=b/m,r=c/m,s0=p*p,s1=q*q,sum=s0+s1;return Math.sqrt(sum+(r*r-((sum-s0)-s1)))*m;}
  if(n===0)return 0;let nan=false,m=0;const abs=new Array(n);
  for(let i=0;i<n;i++){const a=Math.abs(arguments[i]);if(a!==a){nan=true;abs[i]=0;}else{abs[i]=a;if(a>m)m=a;}}
  if(m===Infinity)return Infinity;if(nan)return NaN;if(m===0)return 0;
  let sum=0,comp=0;for(let i=0;i<n;i++){const q=abs[i]/m,s=q*q-comp,p=sum+s;comp=(p-sum)-s;sum=p;}
  return Math.sqrt(sum)*m;}
// source: this whole module, for a worker that must compute as the page does: `(${SimMath.source})(self,true)`.
root.SimMath=Object.freeze({sin,cos,exp,log,atan,atan2,tanh,hypot,native,nativeSin,nativeCos,source:String(simMath)});
// Installed in browser pages and in workers that ask (install); Node tests load this file without touching Node's Math.
if(install??typeof root.document==='object')for(const k of NAMES)root.Math[k]=root.SimMath[k];
})(typeof globalThis==='object'?globalThis:this);
