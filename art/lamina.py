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
    # Long channels and shallow saddles alternating down the blade.
    # Interrupt the ridges with crooked transverse folds and allow
    # them to converge as they approach a lifted margin.
    axis=u+.039*np.sin(21.*v+.7*a+3.782*u)+.05*(a-.5)
    fold=17.4*axis+1.36*b+.493*c+.11*d+1.43*np.sin(4.*u+7.*v)
    furrow=.5+.5*np.cos(6.2832*fold)
    steps=67.*v+1.68*a+.653*b+.263*c+.133*d+.213*furrow+1.73*edge**2
    saddle=.5+.5*np.cos(6.2832*steps)
    tight=ramp(.213,.72,.57*a+.31*b+.12*c)
    paths=ramp(.103,.371,v)*ramp(.981,.68,v)
    corrugation=(.21+.79*tight)*(.59*furrow**1.386+.372*saddle+.056*furrow*saddle)
    foldline=ramp(.648,.977,furrow)*ramp(.27,.637,.67*b+.33*c)
    fringe=ramp(.938,.994,edge+.014*(c-.5))
    cap=ramp(.838,.03,edge)*ramp(.31,.11,v)
    scar=ramp(.68,.826,.391*c+.19*b+.246*d+.173*e)
    damage=ramp(.481,.932,v)*ramp(.49,.81,.47*a+.236*b+.211*c+.083*d)
    stain=ramp(.17,.738,.528*a+.219*b+.137*c+.116*d)
    pigment=paint((.078,.047,.009),(.257,.217,.058),stain)
    pigment=paint(pigment,(.376,.289,.063),cap*.413)
    pigment=paint(pigment,(.107,.033,.006),damage*.823)
    pigment=paint(pigment,(.442,.382,.158),scar*.671)
    pigment*=(1.296-.862*corrugation+.121*foldline+.067*e-.131*c)[:,:,None]
    pigment=paint(pigment,(.612,.52,.154),fringe*.734)
    relief=.103*a+.041*b+.018*c+.012*d+.004*e-.087*scar
    relief+=(.648+.352*paths)*(.314*corrugation+.04*foldline)+.064*fringe
    return tissue(lod,'m06',0,pigment,normal_map(relief,3.43),.414,.934)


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
