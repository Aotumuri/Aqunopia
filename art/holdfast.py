"""Branched haptera, rock substrate and basal sporophylls."""
import sys
from pathlib import Path
import math
import random
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, blend, Vector, TAU
from form import begin, Y
from bladder import radial
from lamina import lamina, stem
from finish import image, normal_map, field, surface
from livery import paint, ramp

STONE=2


def substratum(g):
    n=(192,96,48)[g.lod]
    a,b,c,d=[field(n,k,271+k) for k in (6,17,56,n)]
    col=paint((.019,.028,.023),(.132,.184,.137),.14*a+.44*b+.42*c)
    col=paint(col,(.275,.138,.082),ramp(.37,.68,a*.45+c*.17+b*.38))
    col*=.62+.63*d[:,:,None]
    height=a*.21+.41*b+.24*c+.21*d
    bump=normal_map(height,n/95)
    return surface('m08',image('t04',col,False),.026,.778,image('t05',bump),.78)


def crest(g):
    def rock(u,v):
        a=u*TAU
        h=math.sin(math.pi*(v-.5))
        radius=math.cos((v-.5)*3.096)**.776*(.45+.059*math.sin(7*a)+.054*math.sin(3*a+v))
        radius+=.028*math.sin(31*a+.71)*math.sin(v*21.)*math.sin(math.pi*v)
        y=.172*h-.011+.023*math.sin(a*6.+v*4.7)*math.sin(math.pi*v)
        return Vector((radius*math.cos(a),y,-.86*radius*math.sin(a)))
    g.layer(0)
    g.patch((71,37,15)[g.lod],(22,14,8)[g.lod],STONE,rock,
            lambda u,v:blend((.197,.24,.164),(.977,.931,.866),v),seal=True)


def tendrils(g,rng):
    for j in range(27):
        theta=2.4*j+rng.uniform(-.34,.34)
        size=rng.uniform(.244,.397)
        root=radial(theta)*rng.uniform(.003,.057)
        root.y=rng.uniform(.243,.302)
        end=radial(theta+rng.uniform(-.45,.45))*size
        end.y=.064+rng.uniform(-.064,.022)
        tint=blend((.412,.226,.137),(.932,.747,.512),rng.random())
        side=radial(theta+math.pi/2)
        path=[]
        for i in range(13):
            t=i/12
            p=root.lerp(end,t**1.51)
            p+=Y*(.041*math.sin(t*math.pi)-.019*math.sin(9*t+j))
            p+=side*(.016*math.sin(8*t+j*.29))
            path.append(p)
        if g.lod==2 and j%2: continue
        g.layer(0,tint)
        skip=(1,2,4)[g.lod]
        g.tube(path[::skip],[.0225-.015*i/12 for i in range(0,13,skip)],1,n=(8,5,4)[g.lod])
        if g.lod==2: continue
        for i in range(4,11,2 if not g.lod else 4):
            q=radial(theta+(.93 if (i//2)%2 else -.81))
            start=path[i]
            middle=start+q*.081-Y*.006
            tip=middle+q*.043-Y*.057
            g.tube([start,middle+Y*.006,tip],[.0095,.0077,.003],1,6)
            if not g.lod:
                g.tube([middle,middle-side*.043-Y*.01,tip-side*.052],[.006,.0041,.001],1,5)


def rosette(g,rng):
    for j in range(17):
        a=2.4*j+.9
        origin=radial(a)*.036+Y*.212
        lateral=radial(a+math.pi/2)
        length=rng.uniform(.284,.792)
        height=rng.uniform(.137,.403)
        if g.lod==2 and j%2: continue
        def tissue(u,v):
            w=(u*2-1)*(.02+math.sin(v*3.139)**.57)*(.068+.018*math.sin(j+26*v))
            p=origin+radial(a)*(length*v)+lateral*w
            p.y+=math.sin(v*2.981)*height+.024*math.sin(13*v+j)*v+w*math.sin(11*v+j)
            return p
        g.patch((7,3,2)[g.lod],(35,10,4)[g.lod],0,tissue,
                lambda u,v:blend((.137,.204,.118),(.682,.805,.621),v))


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    crest(g)
    tendrils(g,random.Random(249))
    rosette(g,random.Random(713))
    g.publish([lamina(lod,127),stem(lod,127),substratum(g)],folder/('anchor-'+str(lod)+'.glb'))


if __name__=='__main__':
    for tier in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),tier)
