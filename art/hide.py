"""Disc pigmentation and denticles in one continuous dorsal/ventral atlas."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import paint, ramp


def spots(z,v,grain):
    # Broken, asymmetrical patches between the slits and along the rear.
    rng=np.random.default_rng(5087)
    mask=np.zeros_like(v)
    for j in range(58):
        if j<25:
            center=rng.uniform(-.05,.05)
            depth=rng.uniform(.234,.676)
        else:
            center=rng.uniform(-.48,.48)
            depth=.565+.268*abs(center)+rng.uniform(-.074,.105)
        r=rng.uniform(.002,.018)
        near=(abs(z-center)<2.3*r)&(abs(v-depth)<2.6*r)
        x=(z[near]-center)/r
        y=(v[near]-depth)/r
        pattern=(x+y*rng.uniform(-.63,.63))**2+(y*rng.uniform(.63,1.4))**2
        mask[near]=np.maximum(mask[near],ramp(1.12,.44,pattern+grain[near]))
    return mask


def dorsal(z,v,a,b,c,noise):
    d=abs(z)
    col=paint((.004,.008,.016),(.022,.044,.054),.46*a+.32*b+.22*c)
    arch=v-.053*d+.074*np.cos(4.*d)
    # Broken Y marking. The center of the back stays dark.
    k=d-(.254-.423*arch)+.011*noise
    band=ramp(.007,.047,k)*ramp(.162,.088,k)
    band*=ramp(.044,.191,arch)*ramp(.553,.41,arch)
    col=paint(col,(.436,.505,.469),band*(.55+.18*a+.19*b))
    # Uneven silver at the folded leading edge and pale wing tips.
    rim=ramp(.058,.012,v)*ramp(.076,.37,d)
    col=paint(col,(.226,.273,.268),rim*(.19+.43*b))
    col=paint(col,(.571,.639,.58),ramp(.916,.996,d+.023*noise)*ramp(.628,.88,v))
    spread=1.-ramp(.001,.293,d)
    col*=1.-.32*(spread*ramp(.25,.92,v))[:,:,None]
    # A few healed linear abrasions break up the smooth central field.
    for h,angle,back in [(.21,.28,.55),(.219,.32,.535),(-.56,-.125,.47),(-.163,.051,.221)]:
        distance=abs(v-back-angle*(z-h)+.004*noise)
        line=ramp(.005,.0009,distance)*ramp(.068,.018,abs(z-h))
        col=paint(col,(.137,.151,.132),line*.74)
    return col


def ventral(z,v,b,c,noise):
    d=abs(z)
    k=ramp(.114,.064,v+.023*noise)+ramp(.711,.916,v-.037*noise)
    k=np.maximum(k,ramp(.659,.866,d+.05*noise))
    pale=paint((.462,.495,.449),(.837,.861,.799),.32*b+.22*c+.413)
    dark=paint((.005,.01,.021),(.047,.062,.069),b)
    k=np.maximum(k,spots(z,v,noise))
    k=np.maximum(k,ramp(.046,.013,abs(d-.125)+.41*abs(v-.437))*.75)
    return paint(pale,dark,k)


def hide(lod):
    n=(896,448,224)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    z=u*2.-1.
    q=np.minimum(v,1.-v)*2.
    a,b,c,d=[field(n,f,781+f) for f in (9,49,172,n)]
    fine=d-.5
    grain=.36*(a-.5)+.57*(b-.5)+.39*(c-.5)+.092*fine
    col=np.where((v<.5)[:,:,None],dorsal(z,q,a,b,c,grain),ventral(z,q,b,c,grain))
    cartilage=np.cos((abs(z)*193.+q*(9.+16.*abs(z))+.73*grain)*np.pi)
    strength=ramp(.19,.43,abs(z))*ramp(.03,.51,q)
    col*=(1.+.067*grain+.073*fine+.046*strength*cartilage)[:,:,None]
    relief=.035*fine+.017*grain+.139*a+.062*b+.047*c+.041*strength*cartilage
    normal=np.round(normal_map(relief,n/459)*128)/128
    col=(np.round(np.sqrt(np.maximum(col,0))*128)/128)**2
    return surface('m00',image('t00',col,False),.009,.512,image('t01',normal),.69)


def detail(lod):
    """Microrelief on eyes, lips and the rolled sensory lobes."""
    n=(384,192,96)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    a,b,c,d=[field(n,f,941+f) for f in (7,24,86,n)]
    row=(u+.028*a+.01*b+.006*np.cos(v*21.))*np.pi*91
    fold=(.62+.38*np.sin(v*4.))*np.cos(row)
    freckles=ramp(.585,.823,.48*b+.28*d+.24*c)
    h=.195*a+.079*b+.037*c+.068*d+.022*fold-.092*freckles
    tint=.56+.24*a+.16*b+.11*c+.09*d-.46*freckles+.071*fold
    col=tint[:,:,None]*np.array([.991,.967,.953])[None,None,:]
    normal=normal_map(h,n/201)
    return surface('m04',image('t04',col,False),.018,.433,image('t05',normal),1.)
