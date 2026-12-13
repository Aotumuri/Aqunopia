"""Pigment and microrelief repeated along the long, thin juvenile blades."""
import numpy as np
from finish import image, normal_map, field, surface
from lamina import pigment_image
from livery import paint, ramp


def cortex(lod):
    # A long stipe and a bulb share continuous epidermis. Tile this
    # field along the stipe at the scale of the full-sized float.
    n=(320,160,64)[lod]
    a,b,c,d,e=[field(n,m,329+m) for m in (6,21,62,111,n)]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    vein=.5+.5*np.cos(6.2832*(23*u+.31*a+.081*b+.072*c))
    wrinkle=.5+.5*np.cos(6.2832*(11*v+.531*a+.326*b+.051*d-.28*vein))
    grain=.43*a+.23*b+.13*c+.15*vein+.06*d
    pores=ramp(.716,.852,.319*b+.327*c+.244*d+.11*e)
    film=paint((.051,.031,.005),(.335,.231,.068),grain)
    film=paint(film,(.447,.326,.119),.87*pores)
    film*=(.798+.079*wrinkle+.17*e+.126*d)[:,:,None]
    veil=ramp(.512,.739,.43*a+.331*c+.18*e+.059*d)
    film=paint(film,(.041,.052,.023),.63*veil)
    height=.171*a+.061*b+.045*c+.032*d+.015*e-.072*pores+.026*vein+.023*wrinkle+.031*veil
    bump=np.round(normal_map(height,n/201)*118.)/118.
    film=(np.round(np.sqrt(film)*108.)/108.)**2
    return surface('m62',pigment_image('t02',film),0.,.293,image('t03',bump),.736)


def ribbon(lod):
    n=(768,384,192)[lod]
    w=n//6
    v,u=np.mgrid[0:n,0:w].astype('f')
    u/=w
    v/=n
    a,b,c,d,e=[field(n,m,m+238)[:,:w] for m in (14,37,66,164,n)]
    edge=2.*abs(u-.5)
    fold=u*6.+.26*a+.18*b+.08*c+.071*d
    rib=.5+.5*np.sin(6.2832*fold)
    wave=.5+.5*np.cos(6.2832*(41.*v+.87*a+.427*b+.334*edge-.38*rib))
    throat=ramp(.894,1.,edge)
    scars=ramp(.71,.817,.17*a+.29*b+.26*c+.173*d+.107*e)
    spots=ramp(.16,.874,.48*a+.311*b+.11*d+.099*c)
    light=paint((.069,.048,.007),(.308,.252,.048),spots)
    light=paint(light,(.393,.321,.116),.64*scars)
    light=paint(light,(.604,.426,.063),.27*throat)
    light*=(.793+.197*e+.114*c+.126*rib+.067*wave-.117*a)[:,:,None]
    shape=.19*a+.132*b+.082*c+.051*d+.026*e-.129*scars
    shape+=.216*rib+.046*wave+.049*throat
    bump=np.round(normal_map(shape,n/433)*91.)/91.
    light=(np.round(np.sqrt(light)*109.)/109.)**2
    return surface('m61',pigment_image('t00',light),0.,.399,image('t01',bump),.782)
