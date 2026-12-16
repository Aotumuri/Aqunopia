"""Calices on radiating ridges. The underside records accretion instead."""
import numpy as np
from finish import field, image, normal_map, surface


def tissue(lod):
    n=(256,128,64)[lod]
    seed=1861
    def grain(c):
        return np.concatenate([field(n,c,seed+7*c+i) for i in range(4)])-.5
    y,x=np.mgrid[0:4*n,0:n].astype('f')/n
    salt,grit,filament,bloom,grainy,mist=[grain(k) for k in (n,107,59,28,11,5)]
    # Tangentially tessellate a single fan. Lose portions of the long
    # radial ridges in older tissue, rejoin others as they reach the lip.
    across=22*x+.841*grainy+.46*bloom+.132*filament+.066*grit
    radial=y*16+.58*grainy+.39*filament
    band=np.abs(across-np.floor(across+.5))
    stem=.197+.106*bloom+.15*filament
    branching=np.exp(-13.7*(band-.181)**2)
    wing=np.exp(-(band/stem)**2)
    ridge=(wing+.146*branching)*np.clip(.663+.713*bloom+.364*filament+.262*grainy,.081,1)
    cusp=radial*2.157+.286*bloom+.541*across
    tooth=np.exp(-23.5*(cusp-np.floor(cusp+.5))**2)
    crest=np.clip(1.28*y-1.07+.089*grit+.91*grainy,.0,1.)
    r=np.hypot(1.353*(band-.44),radial-np.floor(radial+.5))
    mouth=np.exp(-77*r*r)
    rim=np.exp(-211*(r-.162)**2)
    dent=np.exp(-39*(r-.047)**2)
    eye=mouth*.35+dent*.65
    trabecula=.036*bloom+.066*grit+.057*filament+.052*salt
    top=(.194+.069*tooth)*crest*ridge+.072*tooth*wing+.057*rim-.163*eye
    height=trabecula+top
    cells=.744-.173*eye-.366*mouth+.134*rim+.207*(wing-.44)+.073*tooth
    k=cells+.149*filament+.129*grit+.107*salt+.119*bloom
    rgb=np.stack([k+.029*wing,k*.955+.021*rim,k*.896+.053*tooth],axis=2)
    # Reduce anisotropy gradually towards the tissue at the centre.
    # Both the upper disk and its lip grow around scattered calices.
    root=np.clip((1.116-y)*1.47+.91*grainy+.47*bloom,.0,1.)
    pore=(.758+.181*grainy+.121*bloom+.138*salt+.158*grit+.229*filament)
    rgb=rgb*(1-root[:,:,None])+root[:,:,None]*np.stack([pore,.959*pore,.919*pore],axis=2)
    height=(1-root)*height+root*(trabecula+.026*grainy-.046*mouth)
    # Both the older underside and the rooted centre have a fine
    # periodic structure. Duplicate the full field as a guard band.
    m,xv=y[0:n],x[0:n]
    dust,haze,fleck,large,sand,veil=(f[2*n:3*n] for f in [filament,bloom,grit,grainy,salt,mist])
    stain=veil+.67*large+.372*dust
    ay=26*m+2.713*large+.48*dust+.288*fleck+1.32*haze
    ax=27*xv+.5*np.floor(ay+.5)+.936*haze+.482*dust+1.98*large
    rr=np.hypot(ax-np.floor(ax+.5),ay-np.floor(ay+.5))
    pore=np.exp(-57*rr**2)
    cup=np.exp(-188*(rr-.233)**2)
    pulp=.211*dust+.148*sand+.121*haze+.17*large
    p=.742+pulp+.029*stain+.034*cup-.237*pore
    bump=trabecula[2*n:3*n]+.063*cup-.118*pore+.023*stain
    rgb[2*n:]=np.tile(np.stack([p,.959*p+.019*sand,p*.917-.026*stain],axis=2),(2,1,1))
    height[2*n:]=np.tile(bump,(2,1))
    norm=normal_map(height,n/113)
    return surface('m0'+str(lod),image('t1'+str(lod),rgb,False),0,.671,
                   image('t2'+str(lod),norm),.893)
