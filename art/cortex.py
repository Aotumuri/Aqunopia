"""Metric channels and a second, smaller layer of pores and epibionts."""
import math
import numpy as np
from mathutils.noise import noise
from mathutils import Vector
from finish import field, image, normal_map, surface


def gen(v):
    return noise(v,noise_basis='PERLIN_NEW')


def channels(p):
    # Warped ridges have a typical pitch of a few centimetres. This field
    # is sampled by both the sculpt and the colour bake, in Blender axes.
    q=p*52.
    q.z*=.84
    q+=Vector((gen(q*.564),gen(q*.64+Vector((4,5,4))),gen(q*.452)))*.61
    x=gen(q)+.39*gen(q*2.1)+.126*gen(q*4.92)
    return math.tanh(x*2.91)


def saturate(x):
    return max(0,min(1,x))


def settlement(rims,cores):
    def keep(p,n):
        if p.z<.046 or n.z<-.61 or rims.find(p)[2]<.017:
            return False
        axis,_,r=cores.find(p)
        if n.dot((p-axis).normalized())<.0 and r<.052:
            return False
        return channels(p)<-.21 and gen(p*8.43)>-.114
    return keep


def pigments(rims,cores,folded):
    def color(p,n,e):
        dist=rims.find(p)[2]
        axis,_,radius=cores.find(p)
        luminal=saturate((n.dot((axis-p).normalized())-.12)*1.96)*saturate((.047-radius)*130)
        lip=math.exp(-10521*dist*dist)
        wear=channels(p)
        aged=gen(p*11.3)+.36*gen(p*39.5)
        stain=saturate(.42+aged-.52*wear+.356*gen(p*83.))
        footing=saturate(1.-p.z*9.2)
        overgrown=saturate(1.81*stain+.64*footing-1.04)*(1-luminal)*(1-lip)
        red=.426+.168*wear+.141*aged
        green=.134+.064*wear+.103*aged
        blue=.054+.026*wear+.052*aged
        if not folded:
            red=.536+.278*aged+.09*wear
            green=.241+.199*aged+.051*wear
            blue=.034+.007*wear
        daylight=.138+.862*e
        flush=lip+.21*luminal
        k=daylight*(1.-.827*luminal*(1.-lip))*(1.-.421*footing)
        pigment=(red+.286*flush,green+.235*flush,blue+.053*flush)
        crust=(.082+.118*aged,.094+.098*aged,.046+.094*aged)
        return tuple(k*(a+(b-a)*overgrown) for a,b in zip(pigment,crust))
    return color


def tissue(lod):
    n=(512,256,128)[lod]
    a,b,c,d,e=[field(n,i,463+i) for i in (6,13,31,93,n)]
    wall=.34*b+.62*c+.21*d
    furrow=np.clip((.498-wall)*4.36,0.,1.)
    cone=np.clip((.49*d+.37*c+.14*b-.428)*2.67,0.,1.)**2
    pore=np.clip((.68*d+.32*e-.718)*6.6,0.,1.)
    brown=np.clip((.46*a+.32*b+.28*c-.61)*4.5,0.,1.)
    sand=np.clip((.41*c+.48*e+.11*d-.644)*4.87,0.,1.)
    grain=(e-.5)*.156
    height=.154*b+.132*c+.117*d+.27*cone-.211*furrow+grain+.137*sand-.237*pore
    k=.839+.149*a+.221*cone-.351*furrow+.36*grain-.532*pore-.32*brown
    color=np.stack([k,k*(.898+.081*b+.103*brown),k*(.826+.08*c+.22*brown)],axis=2)
    color+=sand[:,:,None]*np.array([.223,.309,.349],dtype='f')
    return surface('m0'+str(lod),image('t1'+str(lod),color,False),0,.795,
                   image('t2'+str(lod),normal_map(height,n/194)),.99)
