"""Two-sided blade tissue. Long corrugations, weathered margins and scars."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import ramp, paint


def lamina(lod,seed):
    # Keep roughly square texels on a long blade. Introduce irregular
    # lateral folds where the margin grows more quickly than the midline.
    h=(1024,512,256)[lod]
    w=h//4
    v,u=np.mgrid[0:h,0:w].astype('f')
    u/=w
    v/=h
    def grain(m):
        return field(h,m,seed+m)[:,:w]
    a,b,c,d,e=[grain(m) for m in (12,46,97,201,h)]
    edge=abs(u-.5)*2.
    row=u*22.+.31*a+.21*b+.091*c+.08*d+.4*np.sin(v*12.+u*1.6)
    fibers=.5+.5*np.sin(row*6.2832)
    wave=v*40.9+edge*1.24+.427*b+.21*c+.83*a+.6*np.sin(15.*u+v*8.)
    wrinkle=.5+.5*np.cos(wave*6.2832)
    sun=ramp(.11,.92,b*.41+a*.26+.21*d+.12*c)
    scar=ramp(.682,.914,.47*c+.39*d+.14*e)
    fringe=ramp(.748,.974,edge+.12*(c-.5))
    wear=ramp(.27,.99,v)*ramp(.48,.793,b*.45+c*.36+d*.19)
    light=paint((.139,.129,.013),(.453,.332,.039),sun)
    light=paint(light,(.657,.481,.071),.42*fringe)
    light=paint(light,(.185,.079,.008),wear)
    light=paint(light,(.706,.636,.374),scar*.747)
    light*=(.836+.153*c+.128*e+.039*fibers+.115*wrinkle-.109*b-.069*ramp(.82,.951,v))[:,:,None]
    ridges=.162*a+.188*b+.167*c+.074*d+.047*e+.034*fibers+(.039+.115*edge)*wrinkle
    normal=normal_map(ridges,h/389)
    normal=np.round(normal*84)/84
    light=(np.round(np.sqrt(light)*96)/96)**2
    return surface('m06',image('t00',light,False),.002,.387,image('t01',normal),.714)


def stem(lod,seed):
    n=(192,96,48)[lod]
    a,b,c=[field(n,m,seed+3*m) for m in (8,31,n)]
    pigment=paint((.092,.047,.009),(.312,.22,.034),.5*a+.3*b+.2*c)
    normal=normal_map(.104*a+.083*b+.035*c,.93)
    return surface('m07',image('t02',pigment,False),.019,.487,image('t03',normal),.86)
