"""Disc pigmentation and denticles in one continuous dorsal/ventral atlas."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import paint, ramp


def dorsal(z,v,a,b,c,noise):
    d=abs(z)
    col=paint((.002,.005,.011),(.026,.041,.052),.46*a+.32*b+.22*c)
    arch=v-.053*d+.074*np.cos(4.*d)+.076*noise+.043*(a-.5)
    # Broken Y marking. The center of the back stays dark.
    k=d-(.254-.423*arch)+.043*noise
    band=ramp(-.008,.058,k)*ramp(.204,.089,k)
    band*=ramp(.044,.191,arch)*ramp(.553,.41,arch)
    col=paint(col,(.436,.505,.469),band*(.179+.413*a+.46*b))
    # Uneven silver at the folded leading edge and pale wing tips.
    rim=ramp(.061,.012,v+.028*noise)*ramp(.104,.321,d)
    col=paint(col,(.226,.273,.268),rim*(.241+.49*b))
    col=paint(col,(.571,.639,.58),ramp(.916,.996,d+.023*noise)*ramp(.628,.88,v))
    spread=1.-ramp(.001,.293,d)
    col*=1.-.41*(spread*ramp(.25,.92,v))[:,:,None]
    # A few healed linear abrasions break up the smooth central field.
    for h,angle,back in [(.21,.28,.55),(.219,.32,.535),(-.56,-.125,.47),
                         (-.163,.051,.221),(.417,.319,.537),(.437,.212,.584),
                         (.128,.641,.396),(.13,.67,.399)]:
        distance=abs(v-back-angle*(z-h)+.004*noise)
        line=ramp(.005,.0009,distance)*ramp(.068,.018,abs(z-h))
        col=paint(col,(.137,.151,.132),line*.544)
    # A clouded dusting of pale denticles around worn, light margins.
    flank=ramp(.323,.687,b+.29*noise)
    pale=ramp(.58,.86,.47*b+.53*c+.26*noise)
    return paint(col,(.173,.246,.269),pale*flank*(.14+.39*band+.27*rim))


def ventral(z,v,b,c,noise):
    # The individual ventral spots are drawn from each swimmer's
    # birth phase. Preserve a shared surface beneath the pattern.
    d=abs(z)
    k=ramp(.041,.002,v+.009*noise)*ramp(.099,.285,d)+ramp(.711,.916,v-.037*noise)
    k=np.maximum(k,ramp(.659,.866,d+.05*noise))
    pale=paint((.462,.495,.449),(.837,.861,.799),.32*b+.22*c+.413)
    dark=paint((.005,.01,.021),(.047,.062,.069),b)
    k=np.maximum(k,ramp(.053,.007,abs(d-.113)+.61*abs(v-.488)+.029*noise)*.34)
    return paint(pale,dark,k)


def reduce_map(samples,lod):
    step=2**lod
    if step==1: return samples
    n=len(samples)//step
    return samples.reshape(n,step,n,step,3).mean((1,3))


def hide(lod):
    n=896
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    z=u*2.-1.
    q=np.minimum(v,1.-v)*2.
    a,b,c,d=[field(n,f,781+f) for f in (9,49,172,n)]
    fine=d-.5
    grain=.36*(a-.5)+.57*(b-.5)+.39*(c-.5)+.092*fine
    col=np.where((v<.5)[:,:,None],dorsal(z,q,a,b,c,grain),ventral(z,q,b,c,grain))
    # Cartilage radiates from the shoulder out towards the trailing
    # foil. Resample all levels from one field in linear light.
    span=abs(z)
    fan=q*(1.-.81*span)+.213*span+.086*np.sin(q*3.2+1.9*span)
    cartilage=np.cos((fan*128.+.61*grain+1.418*a)*np.pi)
    strength=ramp(.124,.472,span)*ramp(.257,.897,q)
    col*=(1.+.167*grain+.081*fine+.054*strength*cartilage)[:,:,None]
    relief=.056*fine+.047*grain+.23*a+.082*b+.069*c+.037*strength*cartilage
    normal=reduce_map(normal_map(relief,n/459),lod)
    normal=np.round(normal*64)/64
    col=reduce_map(col,lod)
    col=(np.round(np.sqrt(np.maximum(col,0))*68)/68)**2
    return surface('m78',image('t00',col,False),0.,.583,image('t01',normal),.69)


def detail(lod,reef=False):
    """Microrelief on eyes, lips and the rolled sensory lobes."""
    n=(384,192,96)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    a,b,c,d=[field(n,f,941+f) for f in (7,24,86,n)]
    row=(u+.028*a+.01*b+.006*np.cos(v*21.))*np.pi*91
    fold=(.62+.38*np.sin(v*4.))*np.cos(row)
    freckles=ramp(.585,.823,.48*b+.28*d+.24*c)
    h=.195*a+.079*b+.037*c+.068*d+.022*fold-.092*freckles
    tint=.56+.24*a+.16*b+.11*c+.09*d-.46*freckles+.071*fold
    if reef:
        h=.212*a+.095*b+.054*c+.068*d+.007*fold-.062*freckles
        tint=.532+.281*a+.19*b+.094*c+.121*d-.254*freckles+.012*fold
    col=tint[:,:,None]*np.array([.991,.967,.953])[None,None,:]
    normal=normal_map(h,n/201)
    if reef:
        # Only a neutral wash crosses this map. Preserve the hue and
        # reduce its single intensity axis before the colour transform.
        wash=(np.round(np.sqrt(np.clip(tint,0,1))*77)/77)**2
        col=wash[:,:,None]*np.array([.991,.967,.953])[None,None,:]
        normal=np.round(normal*72)/72
    return surface('m04',image('t04',col,False),.018,.433,image('t05',normal),1.)
