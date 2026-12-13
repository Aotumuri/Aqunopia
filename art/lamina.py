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
    n=(496,248,124)[lod]
    w=n//4
    v,u=np.mgrid[0:n,0:w].astype('f')
    v/=n
    u/=w
    # Crossfade the spare columns to wrap each field around the shaft.
    def strip(k):
        f=field(n,k,seed+3*k)
        mix=ramp(.04,.96,u)
        return f[:,:w]*(1.-mix)+f[:,-w:]*mix
    a,b,c,d,e=[strip(k) for k in (7,31,73,151,n)]
    channels=.5+.5*np.cos(6.2832*(11.*u+.366*a+.191*b+.042*d))
    scar=ramp(.639,.818,.286*b+.43*c+.211*d+.073*e)
    wear=ramp(.562,.797,.53*a+.28*b+.19*c)
    grain=.24*a+.292*b+.22*c+.191*d+.057*e
    skin=paint((.137,.049,.009),(.489,.317,.059),grain)
    skin=paint(skin,(.083,.038,.014),.841*wear)
    skin=paint(skin,(.446,.428,.219),.76*scar)
    skin*=(.971+.104*e-.251*channels**3)[:,:,None]
    relief=.103*a+.046*b+.029*c+.015*d+.007*e+.037*channels-.133*scar
    normal=np.round(normal_map(relief,n/213.)*111.)/111.
    light=(np.round(np.sqrt(skin)*127.)/127.)**2
    return surface('m07',pigment_image('t02',light),0.,.39,image('t03',normal),.736)
