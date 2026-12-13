"""A slow pelagic predator with a blunt snout and small paired dorsals."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, BODY, EDGE, LENS, INK, TAU, Vector, blend, finishes
from finish import surface
from foils import appendages
from form import begin
from selachian import Sleeper

PI=math.pi
GUM=(.47,.243,.181)


def orbit(g,b,s):
    center=b.point(.392,1.546*s)
    axis=Vector((.307,.034,s)).normalized()
    # The orbital ridge, socket and shadow are part of the head loft.
    # Seat the iris below that ridge, protruding only at the lens.
    center+=axis*.00087
    g.layer(0,(.018,.019,.023))
    g.revolve(center,axis,[(.00681,-.001),(.0066,.00133),(.00561,.00304),
                           (.00411,.0034)],EDGE,38)
    def iris(u,v):
        t=TAU*u
        x,y=math.cos(t),math.sin(t)
        r=.00321+.00247*v
        return center+r*Vector((x,y,-s*(.292*x+.034*y)))+axis*(.00433-.00111*v*v)
    def blue(u,v):
        f=.44+.23*math.cos(TAU*u*9+.71*v)-.28*math.sin(TAU*u)+.19*math.sin(TAU*u*28+v)
        return blend((.004,.009,.021),(.026,.038,.046),f*(1.-v*.56))
    g.patch((64,35,18)[g.lod],5,LENS,iris,blue)
    g.lens(center+axis*.00403,(.0041,.00426,.00179),(.0074,.0108,.0168),36)


def inlet(g,b,s):
    # Fit both edges to the recessed snout, including its medial slope.
    def surface(u,v):
        t=TAU*u
        r=1.-.91*v
        ca,sa=math.cos(t),math.sin(t)
        a=1.822-r*(.214*sa+.051*ca)
        x=.459+.0094*r*(ca-.172*sa)
        q=b.point(x,a*s)
        roll=.00118*math.sin(v*PI*1.43)+.0006*v
        return q+Vector((.58,-.4,s))*(roll+.0015*v*v-.00028)
    def tint(u,v):
        c=blend((.151,.139,.117),(.086,.057,.052),.5+.45*math.sin(12*u))
        return blend(c,INK,min(1.,v*2.))
    g.layer(0)
    g.patch((46,24,12)[g.lod],(11,6,4)[g.lod],BODY,surface,tint,reverse=s<0)
    # A small dermal flap separates incurrent and excurrent openings.
    def arch(u,v):
        t=u*2-1
        a=1.828+.032*t-.118*v*(1.-t*t)
        q=b.point(.459+.0064*t,a*s)
        return q+Vector((.51,-.29,s))*(.0022+.0014*v)
    g.patch((14,9,6)[g.lod],5,BODY,arch,lambda u,v:blend((.044,.031,.028),(.033,.025,.02),v))
    if g.lod==2:
        return
    p=b.point(.336,1.22*s)
    z=Vector((.17,.21,s)).normalized()
    g.layer(0,(.062,.054,.057))
    g.revolve(p,z,[(.0038,-.0018),(.0036,.00027),(.0025,.00068),(.0012,.00041)],EDGE,20)
    g.lens(p+z*.00062,(.0019,.0013,.00062),INK,14)


def dental(g,b):
    if g.lod==2:
        return
    for upper in (True,False):
        n=42 if upper else 47
        joint=0 if upper else 16
        sign=1 if upper else -1
        def at(t,dx):
            return b.point(b.jaw+sign*dx,PI+t*1.04)
        g.layer(joint,GUM)
        gum=[at(j/n*2-1,.00438) for j in range(n+1)]
        g.tube(gum,[.00016+.0011*math.sin(PI*j/n) for j in range(n+1)],EDGE,7)
        g.layer(joint,(.38,.324,.237))
        for j in range(n):
            t=(j+.5)/n*2-1
            p=at(t,.00433)
            v=.96-.53*t*t
            q=p+Vector((-sign*v*.00305,.00204,v*(.00009 if upper else .0006)))
            u=(at(t+1/n,.0048)-at(t-1/n,.0048)).normalized()
            w=(.00053 if upper else .00137)*v
            ids=g.points([p-u*w,p+u*w,p+Vector((0,.0017,0)),q])
            for tri in ((0,1,2),(0,3,1),(1,3,2),(2,3,0)):
                g.face(tuple(ids[i] for i in tri),EDGE,False)


def build(folder,lod):
    begin()
    b=Sleeper()
    g=Anatomy(lod)
    b.loft(g)
    appendages(g,b)
    for side in (1,-1):
        orbit(g,b,side)
        inlet(g,b,side)
    dental(g,b)
    materials=finishes(surface('m44',(1.,1.,1.),.017,.586))[:3]
    g.bind(materials,b.rig(),folder/('sleeper-'+str(lod)+'.glb'),.0138)


if __name__=='__main__':
    for lod in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),lod)
