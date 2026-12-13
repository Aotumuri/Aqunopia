"""Recovered tears in thin, ribbed blades and smooth, pitted floats."""
import numpy as np
from finish import image, normal_map, field, surface
from lamina import pigment_image
from livery import paint, ramp


def cortex(lod):
    n=(320,160,64)[lod]
    a,b,c,d,e=[field(n,m,749+m) for m in (6,27,65,157,n)]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    wrinkle=.5+.5*np.cos(6.2832*(17*v+.741*a+.326*b+.073*d))
    grain=.46*a+.24*b+.16*c+.078*d+.062*e
    # Scattered points of pale crust, biased towards two older patches.
    colony=ramp(.521,.812,.42*a+.343*b+.237*c)
    pores=ramp(.684,.832,.37*d+.26*c+.37*e)
    rim=ramp(.517,.772,.43*e+.57*d)
    mark=colony*rim
    film=paint((.249,.176,.012),(.581,.474,.079),grain)
    film=paint(film,(.071,.049,.008),.414*colony+.21*pores)
    film=paint(film,(.706,.729,.498),.96*mark**1.38)
    film*=(.936+.047*wrinkle+.069*e+.039*d)[:,:,None]
    height=.067*a+.047*b+.024*c+.009*d+.004*e-.053*pores+.012*wrinkle+.187*mark
    bump=np.round(normal_map(height,n/196)*123.)/123.
    film=(np.round(np.sqrt(film)*135.)/135.)**2
    return surface('m62',pigment_image('t02',film),0.,.325,image('t03',bump),.843)


def ribbon(lod):
    n=(784,392,196)[lod]
    w=n//7
    v,u=np.mgrid[0:n,0:w].astype('f')
    u/=w
    v/=n
    a,b,c,d,e=[field(n,m,m+748)[:,:w] for m in (11,37,89,173,n)]
    edge=2.*abs(u-.5)
    fold=u*11.+.851*a+.291*b+.147*c+.071*d
    rib=.5+.5*np.sin(6.2832*fold)
    cross=.5+.5*np.cos(6.2832*(51.*v+1.97*a+.427*b+.334*edge-.179*rib))
    crimp=ramp(.416,.758,.57*b+.29*c+.14*d)
    fibre=(.12+.88*crimp)*rib**1.92
    vein=ramp(.919,1.,edge+.024*(c-.5))
    scars=ramp(.691,.811,.32*c+.473*d+.207*e)
    # Interrupted clouds on the older part of the sheet. The collar
    # stays brighter than the broad willow-green tip.
    cloud=ramp(.56,.717,.61*a+.299*b+.091*c)
    spots=ramp(.07,.89,.48*a+.311*b+.11*d+.099*c)
    light=paint((.049,.051,.011),(.208,.176,.043),spots)
    light=paint(light,(.044,.023,.004),.471*cloud)
    light=paint(light,(.47,.413,.216),.39*scars)
    light=paint(light,(.462,.396,.093),.29*vein)
    light*=(.851+.094*e+.118*c+.156*fibre+.117*cross-.091*a)[:,:,None]
    shape=.163*a+.094*b+.053*c+.022*d+.011*e-.092*scars-.031*cloud
    shape+=.152*fibre+.036*cross+.061*vein
    bump=np.round(normal_map(shape,n/311)*119.)/119.
    light=(np.round(np.sqrt(light)*117.)/117.)**2
    return surface('m61',pigment_image('t00',light),0.,.393,image('t01',bump),.885)
