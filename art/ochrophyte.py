"""Wrinkled brown blades, clustered sori and old pits on the stipe."""
import numpy as np
from finish import image, normal_map, field, surface
from livery import ramp, paint
from lamina import pigment_image


def finish(lod,name,skin,depth,width,grain,gloss,amplitude):
    def reduce(a):
        k=(1,2,4)[lod]
        return a.reshape(len(a)//k,k,width//k,k,3).mean(axis=(1,3))
    base=reduce(skin)
    normal=reduce(normal_map(depth,grain))
    idx=name[-1]
    return surface(name,pigment_image('t0'+idx,(np.round(np.sqrt(base)*142)/142)**2),
                   0.,gloss,image('t1'+idx,np.round(normal*104.)/104.),amplitude)


def membrane(lod):
    h,w=704,152
    v,u=np.mgrid[:h,:w].astype('f')
    v/=h
    u/=w
    a,b,c,d,e,f=[field(h,k,719+k)[:,:w] for k in (5,21,48,129,302,h)]
    edge=np.abs(2.*u-1.)
    # Shallow furrows running towards a thin, rippled margin. Jointed
    # brown patches occupy the lower part of each older side blade.
    cuticle=.39*a+.25*b+.193*c+.123*d+.044*e
    rib=.5+.5*np.cos(6.283* (7.37*u+.69*a+.561*b+.262*c+.067*d))
    crease=.5+.5*np.cos(6.283*(27.*v+1.2*a+.465*b+.511*c+.81*u+.144*e))
    ripple=crease**3*(.26+.74*edge)*ramp(.28,.66,.49*c+.51*b)
    mouths=ramp(.062,.31,v)*ramp(.863,.624,v)
    sori=ramp(.36,.59,.287*a+.284*b+.235*c+.115*d+.079*e)
    sori*=mouths*ramp(.798,.524,edge+.292*(b-.5))
    gold=ramp(.857,.989,edge+.033*(d-.5))
    thin=ramp(.68,1.,v)*ramp(.283,.672,.63*c+.213*d+.157*e)
    wear=ramp(.656,.867,.341*d+.239*e+.196*f+.224*c)
    pigment=paint((.127,.061,.013),(.427,.324,.069),ramp(.143,.854,cuticle))
    pigment=paint(pigment,(.112,.061,.018),.891*sori)
    pigment=paint(pigment,(.569,.396,.113),.68*gold+.261*thin)
    pigment=paint(pigment,(.621,.487,.258),wear)
    pigment*=(.824+.094*rib+.217*f-.1*ripple)[:,:,None]
    h=.086*a+.029*b+.014*c+.008*d+.004*e+.003*f
    h+=.052*ripple+.033*rib+.015*gold+.028*sori-.039*wear
    return finish(lod,'m65',pigment,h,w,3.1,.418,.86)


def stipe(lod):
    h,w=320,80
    a,b,c,d,e=[field(h,k,k+427)[:,:w] for k in (9,31,85,171,h)]
    u=np.arange(w,dtype='f')[None,:]/w
    ridge=.5+.5*np.sin(6.283*(12.*u+.516*a+.206*b+.067*c))
    skin=.331*a+.233*b+.222*c+.136*d+.078*e
    spots=ramp(.614,.828,.143*b+.291*c+.307*d+.259*e)
    bark=paint((.134,.051,.012),(.584,.394,.148),skin)
    bark=paint(bark,(.623,.551,.422),spots)
    return finish(lod,'m66',bark,.058*skin+.024*ridge-.047*spots,w,2.42,.458,.739)
