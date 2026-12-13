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
    # Broad translucent sheet between winding raised ridges. Keep the
    # runs longer than the dimples and the pitting at their junctions.
    h=(1024,512,256)[lod]
    w=h//4
    v,u=np.mgrid[0:h,0:w].astype('f')
    u/=w
    v/=h
    a,b,c,d,e=[field(h,m,seed+m)[:,:w] for m in (7,21,67,211,h)]
    edge=abs(u-.5)*2.
    arc=u+.021*np.cos(6.2832*(u*1.82+v*.975+.23*a))
    bend=np.sin(6.2832*(6.531*v+2.1*u+.373*b+.72*a))
    axis=arc*13.58+1.293*a+.731*b+.176*c+.031*d+.19*bend+.28*np.sin(18.*u+7.*v)
    lines=.5+.5*np.cos(axis*6.2832)
    fold=lines**2.11
    cross=.5+.5*np.sin(6.2832*(50.5*v+1.38*a+.67*b+.34*c+.36*lines+.23*bend))
    tight=ramp(.261,.773,.57*b+.313*c+.117*d)
    crimp=(.19+.81*tight)*(.46*fold+.431*cross+.109*lines)
    shoulder=ramp(.04,.321,v)*ramp(1.,.58,v)
    fringe=ramp(.916,.992,edge+.013*(c-.5))
    mouth=1.-ramp(.018,.109,v)
    scars=ramp(.727,.835,.417*c+.26*b+.23*d+.093*e)
    weather=ramp(.49,1.,v)*ramp(.42,.79,.46*a+.27*b+.18*c+.09*d)
    stain=ramp(.075,.885,.41*a+.29*b+.194*c+.106*d)
    pigment=paint((.083,.053,.009),(.258,.189,.036),stain)
    pigment=paint(pigment,(.119,.044,.006),weather*.793)
    pigment=paint(pigment,(.398,.287,.133),scars*.69)
    pigment*=(1.228-.557*crimp+.059*e-.124*c-.18*mouth)[:,:,None]
    pigment=paint(pigment,(.442,.336,.056),.59*fringe)
    relief=.081*a+.037*b+.029*c+.012*d+.005*e-.049*scars
    relief+=(.43+.57*shoulder)*(.279*crimp+.031*fold)+.061*fringe
    normal=normal_map(relief,h/331.)
    normal=np.round(normal*112)/112
    light=(np.round(np.sqrt(pigment)*136)/136)**2
    return surface('m06',pigment_image('t00',light),0.,.351,image('t01',normal),.936)


def stem(lod,seed):
    n=(192,96,48)[lod]
    a,b,c=[field(n,m,seed+3*m) for m in (8,31,n)]
    pigment=paint((.262,.147,.007),(.593,.379,.039),.57*a+.31*b+.12*c)
    normal=normal_map(.057*a+.034*b+.019*c,.92)
    return surface('m07',pigment_image('t02',pigment),0.,.288,image('t03',normal),.711)
