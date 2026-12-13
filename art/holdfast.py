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
from lamina import pigment_image, stem
from haptera import clasp, crest
from finish import image, normal_map, field, surface
from livery import paint, ramp

STONE=2


def substratum(g):
    n=(288,144,64)[g.lod]
    a,b,c,d=[field(n,k,271+k) for k in (6,17,56,n)]
    col=paint((.017,.021,.019),(.078,.116,.107),.14*a+.44*b+.42*c)
    col=paint(col,(.153,.067,.063),ramp(.37,.68,a*.45+c*.17+b*.38))
    # Coral crust catches the high grains. Fine pits and specks must
    # resolve from above without radial streaks at the crown of the rock.
    e=field(n,n,113)
    crust=ramp(.389,.712,a*.35+c*.34+b*.19+d*.12)
    spots=ramp(.733,.854,e*.49+c*.24+d*.27)*ramp(.419,.638,.51*b+.49*c)
    col=paint(col,(.069,.066,.027),crust)
    col=paint(col,(.146,.129,.091),.75*spots)
    col*=(.68+.461*d+.178*e)[:,:,None]
    height=a*.201+.39*b+.226*c+.141*d+.082*e+.116*crust-.164*spots
    bump=normal_map(height,n/95)
    return surface('m08',pigment_image('t04',col),.026,.778,image('t05',bump),.78)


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
        return (p.x*1.45+.587,p.z*1.45+.533)
    g.patch((87,41,17)[g.lod],(27,15,9)[g.lod],STONE,crest,
            lambda u,v:blend((.197,.24,.164),(.977,.931,.866),v),seal=True,uv=uv)


def rosette(g,rng):
    for j in range(9):
        # Leave the clasp exposed between short basal sporophylls.
        a=j*2.4+1.13
        origin=radial(a)*.012+Y*.224
        lateral=radial(a+math.pi/2)
        length=rng.uniform(.202,.461)
        height=rng.uniform(.089,.301)
        phase=rng.random()*TAU
        if g.lod==2 and j%2: continue
        def tissue(u,v):
            edge=2.*u-1.
            w=edge*(.031+math.sin(v*3.139)**.621)*(.034+.006*math.sin(j+22*v+phase))
            p=origin+radial(a)*(length*v)+lateral*(w+.061*math.sin(7*v+phase)*v)
            p.y+=math.sin(v*2.67)*height+.019*math.sin(17*v+j+edge*3.)*v+w*math.sin(8*v+j)
            return p
        g.patch((7,3,2)[g.lod],(32,14,5)[g.lod],0,tissue,
                lambda u,v:blend((.207,.156,.044),(.541,.592,.423),v),
                uv=lambda u,v:(u,v+j*.123))



def build(folder,lod):
    begin()
    g=Base(lod)
    stone(g)
    clasp(g)
    rosette(g,random.Random(713))
    leaves=ribbon(lod)
    leaves.name='m06'
    g.publish([leaves,stem(lod,127),substratum(g)],folder/('anchor-'+str(lod)+'.glb'),.067)


if __name__=='__main__':
    for tier in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),tier)
