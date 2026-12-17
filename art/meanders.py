"""Growth on a sphere. All synthesis is offline, in the Blender NumPy runtime."""
import math
import numpy as np


def harmonics(x, limit):
    """Normalized associated Legendre functions for nonnegative orders."""
    sin=np.sqrt(1-x*x)
    p=np.zeros((limit,limit,len(x)),dtype='f')
    p[0,0]=math.sqrt(.5)
    for k in range(1,limit):
        p[k,k]=-math.sqrt(1+.5/k)*sin*p[k-1,k-1]
        p[k,k-1]=math.sqrt(2*k+1)*x*p[k-1,k-1]
        m=np.arange(k-1,dtype='f')[:,None]
        a=np.sqrt((4*k*k-1)/(k*k-m*m))
        b=np.sqrt(((k-1)**2-m*m)/(4*(k-1)**2-1))
        p[k,:k-1]=a*(x*p[k-1,:k-1]-b*p[k-2,:k-1])
    return p


def mantle(seed, degree, width, steps):
    # Filter in the spherical basis. A planar pattern wrapped onto the
    # dome compresses into threads at the foot of the colony. Saturation
    # sharpens the fronts and brings neighbouring valleys into alignment.
    limit=math.ceil(degree+width*3.1)
    rows=math.ceil(limit*1.48)
    x,weights=np.polynomial.legendre.leggauss(rows)
    p=harmonics(x.astype('f'),limit)
    filt=np.exp(-.5*((np.arange(limit)-degree)/width)**2).astype('f')
    field=np.random.default_rng(seed).standard_normal((rows,rows*2),dtype='f')
    for _ in range(steps):
        q=np.fft.rfft(field,axis=1)[:,:limit]*weights.astype('f')[:,None]
        coeff=np.einsum('lmk,km->lm',p,q)*filt[:,None]
        spec=np.einsum('lmk,lm->km',p,coeff)
        wave=np.fft.irfft(spec,n=rows*2,axis=1)
        field=np.tanh(1.42*wave/wave.std())
    # Double the sampling density before transferring to the polar map.
    # Match the meridian at both edges and collapse the pole to a point.
    t=np.linspace(0,math.pi,2*rows+1,dtype='f')
    out=harmonics(np.cos(t),limit)
    spec=np.einsum('lmk,lm->km',out,coeff)
    wave=np.fft.irfft(spec,n=rows*4,axis=1)
    return wave/wave.std()


def sample(field,x,y):
    """Periodic bilinear sample in texel coordinates."""
    h,w=field.shape
    i,j=np.floor(x).astype('i'),np.floor(y).astype('i')
    a,b=(x-i).astype('f'),(y-j).astype('f')
    v,u=(i+1)%w,(j+1)%h
    i,j=i%w,j%h
    return ((1-b)*((1-a)*field[j,i]+a*field[j,v])+
            b*((1-a)*field[u,i]+a*field[u,v]))


def polar(wave,n):
    t=(np.arange(n,dtype='f')+.5-.5*n)/(.482*n)
    x,y=np.meshgrid(t,t)
    h,w=wave.shape
    q=np.minimum(2.384*np.hypot(x,y),3.13)
    angle=np.arctan2(y,x)
    return sample(wave,angle*(w/math.tau),q*((h-1)/math.pi)),q


def blur(a,step):
    for axis in (0,1):
        a=.25*(np.roll(a,step,axis)+2*a+np.roll(a,-step,axis))
    return a

def flutes(wave,seed,degree):
    # The structure tensor gives an unoriented normal across a wall.
    # Flow filtered grit up either side so the septa fan out at a bend.
    n=len(wave)
    rows,cols=np.meshgrid(np.arange(n,dtype='f'),np.arange(n,dtype='f'),indexing='ij')
    gy,gx=np.gradient(wave)
    step=max(1,round(n/degree*.22))
    def soften(a):
        return blur(blur(a,step),1)
    angle=.5*np.arctan2(soften(2*gx*gy),soften(gx*gx-gy*gy))
    u,v=np.cos(angle),np.sin(angle)
    # High-pass in the tangent, then integrate across the ridge.
    grit=np.random.default_rng(seed).standard_normal(wave.shape,dtype='f')
    grit=blur(grit,1)
    high=grit-.5*(sample(grit,cols-v*1.6,rows+u*1.6)+sample(grit,cols+v*1.6,rows-u*1.6))
    stripe=high
    for d in range(1,step*2+1):
        k=1-(d/(step*2+1))**2
        stripe=stripe+k*(sample(high,cols+u*d,rows+v*d)+sample(high,cols-u*d,rows-v*d))
    return np.tanh(stripe/(stripe.std()*1.36))


def polyps(axes,scale,seed):
    """Separate oral discs on the floor, with intervals between them."""
    floor=axes<-.69
    n=len(floor)
    rad=max(3,round(n*scale))
    # Sparse inhibition in a random order prevents a grid at the pole.
    rows,cols=np.where(floor)
    centers=np.zeros_like(axes)
    y,x=np.mgrid[-rad:rad+1,-rad:rad+1]
    rr=(x*x+y*y)/(rad*rad)
    block=rr<=1.
    bowls=np.exp(-rr*12.8)-.34*np.exp(-rr*3.34)
    for i in np.random.default_rng(seed).permutation(len(rows)):
        x,y=cols[i],rows[i]
        if x<rad or y<rad or x+rad>=n or y+rad>=n or not floor[y,x]:
            continue
        view=np.s_[y-rad:y+rad+1,x-rad:x+rad+1]
        floor[view]&=~block
        centers[view]+=bowls
    return centers
