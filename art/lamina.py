"""Two-sided blades and floats. Longitudinal wrinkles, pits and healed margins."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import ramp, paint


def pigment_image(name,linear):
    # Blender stores this byte buffer verbatim in the sRGB PNG.
    # The shader's texture sampling undoes this encoding once.
    c=np.clip(linear,0,1)
    return image(name,np.where(c<.0031308,c*12.92,1.055*c**(1./2.4)-.055),False)


def tissue(lod,name,texture,skin,normal,rough,strength):
    # The lower tiers integrate the same physical patch. Filter linear
    # colour and signed slopes before quantizing the exported channels.
    def reduce(a):
        h,w,_=a.shape
        step=1<<lod
        return a.reshape(h//step,step,w//step,step,3).mean((1,3))
    albedo=(np.round(np.sqrt(reduce(skin))*91.)/91.)**2
    grain=np.round(reduce(normal)*82.)/82.
    light=pigment_image('t0'+str(texture),albedo)
    return surface(name,light,0.,rough,image('t0'+str(texture+1),grain),strength)


def lamina(lod,seed):
    h,w=1024,256
    v,u=np.mgrid[0:h,0:w].astype('f')
    u/=w
    v/=h
    a,b,c,d,e=[field(h,m,seed+m)[:,:w] for m in (9,37,97,317,h)]
    edge=abs(u-.5)*2.
    # Long folds split as one side stretches faster than the other.
    # Blend nearby frequencies in phase, so a ridge can die or divide.
    # Keep transverse saddles short and far below the main ridges.
    tau=np.float32(2.*np.pi)
    wind=.024*np.sin(9.6*v+1.1*a+4.13*u)+.058*(a-.5)
    station=u+wind+.037*(b-.5)+.009*(c-.5)
    station+=.012*np.sin(tau*(13.1*v+1.299*a+.123*b+.482*u))
    station+=.006*np.sin(tau*(28.*v+.628*b+2.62*u))
    axis=15.4*station+.062*d+1.31*np.sin(5.*u+5.74*v)
    fellow=19.9*station-.139*c+1.759*np.sin(4.8*u-4.19*v+.311*a)
    soft=ramp(.303,.661,.491*a+.342*b+.167*c)
    wave=np.cos(tau*axis)*(1.-soft)+np.cos(tau*fellow)*soft
    furrow=.5+.5*wave
    channels=furrow**1.43
    saddle=ramp(.704,.941,.61*b+.283*c+.107*d)
    pocket=.5+.5*np.cos(tau*(43.*v+.942*a+.191*b+.183*edge+.141*wave))
    loose=(.397+.603*ramp(.258,.643,.46*a+.21*b+.33*c))
    fringe=ramp(.936,.997,edge+.018*(c-.5))
    cap=ramp(.871,.094,edge)*ramp(.417,.077,v)
    scar=ramp(.689,.817,.426*c+.187*b+.253*d+.134*e)
    damage=ramp(.442,.941,v)*ramp(.493,.819,.49*a+.279*b+.192*c+.039*d)
    stain=ramp(.153,.762,.456*a+.334*b+.133*c+.077*d)
    pigment=paint((.091,.072,.012),(.239,.206,.052),stain)
    pigment=paint(pigment,(.322,.276,.05),cap*.361)
    pigment=paint(pigment,(.103,.034,.009),damage*.817)
    pigment=paint(pigment,(.472,.372,.119),scar*.54)
    pigment*=(1.069-.198*loose*channels-.129*saddle*pocket+.051*e-.064*c)[:,:,None]
    pigment=paint(pigment,(.621,.659,.371),fringe*.646)
    thin=ramp(.062,.259,v)*ramp(.974,.667,v)
    relief=.176*a+.051*b+.012*c+.005*d+.003*e-.095*scar
    relief+=(.471+.529*thin)*loose*(.279*channels+.194*saddle*pocket)+.048*fringe
    return tissue(lod,'m06',0,pigment,normal_map(relief,3.43),.458,.937)


def stem(lod,seed):
    n=496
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
    return tissue(lod,'m07',2,skin,normal_map(relief,n/249.),.361,.532)
