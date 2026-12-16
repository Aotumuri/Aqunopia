"""Fused gorgonian skeleton, cortex and feeding polyps."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from form import Form, begin
from finish import field, image, normal_map, surface
from colony import fuse, publish
from cortex import gen, saturate
from plume import grow, record
from calices import polyps


def tissue(lod):
    n=(384,192,96)[lod]
    a,b,c,d=[field(n,i,619+i) for i in (8,21,75,n)]
    cups=np.clip((.43*b+.57*c-.639)*6.,0.,1.)
    lips=np.exp(-32*(cups-.451)**2)
    relief=.14*b+.153*c+.109*d+.115*lips-.184*cups
    light=.664+.134*a+.15*b+.106*d-.191*cups
    pigment=np.stack([light+.208*lips,light*.864+.31*lips,light*.906+.26*lips],axis=2)
    return surface('m'+str(54+lod),image('t1'+str(lod),pigment,False),0,.674,
                   image('t2'+str(lod),normal_map(relief,n/179)),.79)


def pigments(axis):
    def color(p,n,e):
        mottled=gen(21*p)+.39*gen(63*p)+.18*gen(177*p)
        worn=saturate(.28+gen(9*p)+.28*mottled)
        age=saturate(1.23-7.13*p.z+.63*gen(p*15))
        vein=math.exp(-5437*axis.find(p)[2]**2)
        tips=saturate(.27+.61*p.z+.32*mottled-.36*vein)
        k=(.116+.84*e)*(.916+.47*mottled-.132*worn)
        flesh=(.293+.357*tips,.027+.061*tips+.041*worn,.056+.047*worn+.052*tips)
        crust=(.127+.14*worn,.077+.106*worn,.048+.052*worn)
        return tuple(k*(a+(b-a)*age) for a,b in zip(flesh,crust))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    form=Form()
    axis,shoots,branches=grow(form)
    record(Path(args[0])/'sprigs.ts',*branches)
    if '--axes-only' not in args:
        obj=fuse(form,.00158)
        publish(obj,args[0],'lacewing',tissue,pigments(axis),[131400,28400,9350],6.34,decorate=polyps(shoots,args[0]))
