"""Branched haptera, rock substrate and basal sporophylls."""
import sys
from pathlib import Path
import math
import random
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, blend, accessibility, TAU
from form import begin, Y
from bladder import radial
from bullskin import ribbon
from lamina import pigment_image
from bearing import Bearing, triangular
from cirripeds import settle
from haptera import crest
from holdcast import cast, attach
from finish import image, normal_map, field, surface
from livery import paint, ramp

STONE=2


def root_surface(lod):
    # Older, thicker brown tissue with a scattering of healed white
    # pits. The younger margins receive more amber from the vertex tint.
    n=(224,112,56)[lod]
    a,b,c,d,e=[field(n,k,k+414) for k in (5,18,54,93,n)]
    grain=.238*a+.277*b+.246*c+.157*d+.082*e
    skin=paint((.097,.028,.012),(.587,.339,.112),grain)
    patches=ramp(.522,.771,.48*b+.37*a+.15*d)
    bits=ramp(.703,.841,.239*b+.337*e+.274*c+.15*d)
    skin=paint(skin,(.047,.026,.019),.89*patches)
    skin=paint(skin,(.644,.536,.313),bits)
    relief=.113*a+.037*b+.028*c+.012*d+.006*e-.046*bits
    return surface('m07',pigment_image('t02',skin),0.,.437,
                   image('t03',normal_map(relief,n/156)),.732)


def substratum(g):
    n=(364,164,72)[g.lod]
    a,b,c,d,e=[field(n,k,271+k) for k in (6,17,56,129,n)]
    f=field(n,n,113)
    light=ramp(.19,.876,.27*b+.42*c+.19*d+.12*e)
    col=paint((.014,.016,.018),(.116,.131,.113),light)
    # Dark wine-red lobes step over the stone, chalky at their edges.
    seam=.35*a+.254*b+.219*c+.13*d+.047*e
    lip=ramp(.498,.537,seam)
    crust=ramp(.524,.579,seam)
    col=paint(col,(.186,.091,.089),lip)
    col=paint(col,(.129,.041,.053),crust)
    col=paint(col,(.068,.051,.018),ramp(.518,.762,d*.321+c*.314+b*.29+e*.075))
    grains=ramp(.691,.881,e*.19+c*.18+d*.31+f*.32)
    pits=ramp(.32,.138,.31*d+.34*e+.21*f+.14*b)
    col=paint(col,(.449,.378,.257),.72*grains)
    col*=(.404+.512*d+.317*e+.267*f-.516*pits)[:,:,None]
    height=a*.179+.39*b+.216*c+.177*d+.061*e+.033*f
    height+=.063*lip+.094*crust+.084*grains-.139*pits
    # Reserve the low edge for the shell plates and their finer relief.
    v=np.arange(n,dtype='f')[:,None]/n
    band=ramp(0.,.016,v)*ramp(.117,.087,v)
    shell=paint((.178,.125,.062),(.731,.684,.587),ramp(.237,.763,.43*c+.57*d))
    col=paint(col,shell,band)
    height=height*(1.-band)+(.349+.081*c+.041*d)*band
    bump=np.round(normal_map(height,n/114)*97.)/97.
    col=(np.round(np.sqrt(np.maximum(0.,col))*107.)/107.)**2
    return surface('m08',pigment_image('t04',col),.026,.748,image('t05',bump),.83)


class Base(Anatomy):
    def mesh(self,materials,occlusion):
        obj=super().mesh(materials,0.)
        # A contact bake on each tier keeps light under the folds
        # independent of the shadow quality selected in the viewer.
        shade=np.asarray(accessibility(obj,occlusion),dtype='f')
        color=obj.data.color_attributes['Color'].data
        values=np.empty((len(color),4),dtype='f')
        color.foreach_get('color',values.ravel())
        values[:,:3]*=(.123+.877*shade[:,None])
        color.foreach_set('color',values.ravel())
        return obj


def stone(g):
    g.layer(0)
    def uv(u,v):
        p=crest(u,v)
        return (.5+p.x*.856,.556+p.z*.823)
    g.patch((87,41,17)[g.lod],(27,15,9)[g.lod],STONE,crest,
            lambda u,v:blend((.197,.24,.164),(.977,.931,.866),v),seal=True,uv=uv)


def rosette(g,rng):
    # Young upright sheets overlap broad, tattered basal leaves. A short
    # bare stalk, cupped central rib and waved margins precede the tears.
    g.layer(0)
    for j in range(9):
        a=j*2.4+1.13
        origin=radial(a)*.007+Y*.222
        lateral=radial(a+math.pi/2)
        length=rng.uniform(.134,.412)
        height=rng.uniform(.081,.234)
        phase=rng.random()*TAU
        twist=rng.uniform(-1.751,2.69)
        bend=rng.uniform(1.572,3.612)
        width=rng.uniform(.022,.056)
        age=rng.uniform(.317,.846)
        if g.lod==2 and j%2: continue
        def tissue(u,v):
            edge=2.*u-1.
            rim=edge**2
            wave=math.sin(v*5.34+phase)
            c=math.sin(v*43.+phase*edge+3.1*u)
            crimp=math.sin(v*17.+2.5*edge+phase)
            w=width*(.027+math.sin(v*3.126)**.793)
            w*=1.+.124*crimp+.072*c
            w*=1.-.43*rim*math.exp(-((v-.74-.063*edge)*21.)**2)
            t=v+(.007*c-.029*rim+.012*edge)*v**6
            theta=twist*v+.32*wave
            out=radial(a)
            p=origin+out*(length*t**1.14)+lateral*(.039*wave*t)
            p.y+=math.sin(t*bend)*height+.0076*crimp*t*t
            face=(lateral*math.cos(theta)+Y*math.sin(theta))*edge
            normal=Y*math.cos(theta)-lateral*math.sin(theta)
            fold=.26*rim-.09*math.exp(-edge**2*75.)
            return p+w*(face+normal*(fold+.263*rim*c+.163*crimp))
        def color(u,v):
            k=(1.-age*.37)*(.674+.326*abs(u*2.-1.)**2)
            return tuple(k*f for f in blend((.323,.21,.054),(.674,.761,.496),v))
        g.patch((12,5,2)[g.lod],(48,17,6)[g.lod],0,tissue,color,
                uv=lambda u,v:(u,.591*v+j*.123))


def build(folder,lod,shells):
    begin()
    g=Base(lod)
    stone(g)
    rock=triangular(g)
    if shells is None:
        shells=cast(rock)
    attach(g,shells)
    settle(g,Bearing(g),STONE)
    rosette(g,random.Random(713))
    leaves=ribbon(lod)
    leaves.name='m06'
    g.publish([leaves,root_surface(lod),substratum(g)],folder/('anchor-'+str(lod)+'.glb'),.079)
    return shells


if __name__=='__main__':
    master=None
    for tier in range(3):
        master=build(Path(sys.argv[sys.argv.index('--')+1]),tier,master)
