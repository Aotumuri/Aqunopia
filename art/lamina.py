"""Two-sided blades and floats. Longitudinal wrinkles, pits and healed margins."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import ramp, paint


def pigment_image(name,linear):
    # Blender stores this byte buffer verbatim in the sRGB PNG.
    # The shader's texture sampling undoes this encoding once.
    c=np.clip(linear,0,1)
    return image(name,np.where(c<.0031308,c*12.92,1.055*c**(1./2.4)-.055),False)


def lamina(lod,seed):
    h=(1024,512,256)[lod]
    w=h//4
    v,u=np.mgrid[0:h,0:w].astype('f')
    u/=w
    v/=h
    a,b,c,d,e=[field(h,m,seed+m)[:,:w] for m in (11,36,81,179,h)]
    edge=abs(u-.5)*2.
    # The folds bunch near the mouth. Long compressed cells interrupt
    # the lines so they do not resolve into stripes when viewed end-on.
    axis=u*15.2+.47*a+.252*b+.123*c+.039*d+.43*np.sin(v*16.+u*4.)
    ridge=.5+.5*np.sin(axis*6.2832)
    flap=.5+.5*np.cos((u*1.73+v*48.9+1.53*a+.71*b+.23*c+edge**3*1.45)*6.2832)
    fold=ramp(.0,.346,v)*ramp(1.,.69,v)*(.47+.51*b)
    sacs=ramp(.27,.751,.33*ridge+.32*flap+.22*c+.13*d)
    warm=ramp(.11,.89,b*.19+a*.49+.08*d+.18*c+.06*sacs)
    scar=ramp(.715,.877,.357*b+.36*c+.224*d+.059*e)
    fringe=ramp(.821,.992,edge+.061*(c-.5))
    wear=ramp(.26,.93,v)*ramp(.527,.823,b*.46+c*.33+d*.21)
    light=paint((.113,.072,.003),(.342,.245,.018),warm)
    light=paint(light,(.609,.446,.047),.35*fringe)
    light=paint(light,(.214,.074,.008),wear*.742)
    light=paint(light,(.527,.41,.139),scar*.41)
    light*=(.916+.115*c+.073*e+.195*fold*sacs-.138*fold*ridge-.12*b)[:,:,None]
    ridges=.183*a+.091*b+.083*c+.058*d+.021*e+.083*fringe-.094*scar
    ridges+=fold*(.193*ridge+.067*flap+.204*sacs)+.057*edge*flap
    normal=normal_map(ridges,h/337.)
    normal=np.round(normal*94)/94
    light=(np.round(np.sqrt(light)*108)/108)**2
    return surface('m06',pigment_image('t00',light),0.,.429,image('t01',normal),.832)


def stem(lod,seed):
    n=(192,96,48)[lod]
    a,b,c=[field(n,m,seed+3*m) for m in (8,31,n)]
    pigment=paint((.262,.147,.007),(.593,.379,.039),.57*a+.31*b+.12*c)
    normal=normal_map(.057*a+.034*b+.019*c,.92)
    return surface('m07',pigment_image('t02',pigment),0.,.288,image('t03',normal),.711)
