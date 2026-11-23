/* Deterministic sine and cosine for the simulation.
   A rollback room re-simulates the match on every page, so every page must compute the same bits. Math.cos and Math.sin
   are not fixed by the JavaScript standard: Chrome 157 rounds some small-angle cosines differently from Chrome 153
   (cos(-0.04804411204531789) is ...0031 in 153 and ...0030 in 157, about 1 input in 17 million). A server room runs its
   own Chromium while players run whatever Chrome they have, so a room drifted apart by 1e-16 now and then (found
   2026-11-23 with tests/rbtrace.mjs: the host differed from both joiners in one swerve module's cos(heading + azimuth)).
   These are musl's sin and cos algorithms (fdlibm, Sun Microsystems 1993, with the FreeBSD/musl kernels) in plain double arithmetic:
   + - * / are exact IEEE 754 operations in every JavaScript engine (round to nearest, no fused multiply-add), so the
   results are the same in every browser and version. Error below 1 ulp, like the browsers' own. Installed as Math.sin and
   Math.cos before the simulation script runs, so the physics, the contact code and three.js matrices all use them.
   Arguments beyond 2^20*pi/2 (1.6 million radians, never a robot angle) use the browser's function; so do NaN and
   infinities (NaN either way). tests/simmath.test.mjs checks the bits; tests/netmathdeterminism.mjs the room physics. */
(function(root){'use strict';
const nativeSin=root.Math.sin,nativeCos=root.Math.cos;
const S1=-1.66666666666666324348e-01,S2=8.33333333332248946124e-03,S3=-1.98412698298579493134e-04,S4=2.75573137070700676789e-06,
  S5=-2.50507602534068634195e-08,S6=1.58969099521155010221e-10;
const C1=4.16666666666666019037e-02,C2=-1.38888888888741095749e-03,C3=2.48015872894767294178e-05,C4=-2.75573143513906633035e-07,
  C5=2.08757232129817482790e-09,C6=-1.13596475577881948265e-11;
// pi/2 in 33-bit pieces (n*piece is exact for |n| < 2^20) and their tails; adding and subtracting TOINT rounds to an integer
const INVPIO2=6.36619772367581382433e-01,PIO2_1=1.57079632673412561417e+00,PIO2_1T=6.07710050650619224932e-11,PIO2_2=6.07710050630396597660e-11,
  PIO2_2T=2.02226624879595063154e-21,PIO2_3=2.02226624871116645580e-21,PIO2_3T=8.47842766036889956997e-32,TOINT=6755399441055744;
// musl compares the high 32 bits of |x| (exponent and top of the fraction) with fixed words; each comparison below is the
// same test on |x| itself, against the smallest double with that high word
const F64=new Float64Array(1),U32=new Uint32Array(F64.buffer),HI=new Uint8Array(new Uint16Array([1]).buffer)[0]===1?1:0;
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
root.SimMath=Object.freeze({sin,cos,nativeSin,nativeCos});
// Browser pages only (Node tests load this file to check the functions without touching Node's Math).
if(typeof root.document==='object'){root.Math.sin=sin;root.Math.cos=cos;}
})(typeof globalThis==='object'?globalThis:this);
