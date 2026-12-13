"""Green sea turtle. Y-up, forward along +X, one length unit."""
from pathlib import Path
import sys
import math
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, EDGE, Vector, WHITE, smooth, spline, TAU
from finish import surface
from form import begin
from carapace import shell, keratin
from cheeks import integument
from terrapin import features

# Span parameter, longitudinal centre, height, radius, half chord
# and half thickness. The lower paddle is a compact steering surface.
FORE=[
    (0,.156,-.026,.054,.056,.046),(.124,.182,-.027,.113,.061,.049),
    (.245,.214,-.032,.167,.068,.044),(.36,.252,-.039,.214,.049,.038),
    (.515,.281,-.044,.282,.058,.023),(.639,.28,-.044,.346,.073,.016),
    (.765,.253,-.038,.411,.079,.013),(.872,.211,-.028,.465,.06,.009),
    (.946,.168,-.019,.5,.042,.006),(.981,.145,-.011,.512,.024,.004),
    (1,.132,-.009,.517,.004,.002),
]
AFT=[
    (0,-.212,-.041,.052,.042,.048),(.182,-.276,-.042,.093,.052,.038),
    (.365,-.346,-.047,.123,.051,.032),(.551,-.411,-.049,.169,.07,.019),
    (.715,-.461,-.044,.211,.083,.014),(.879,-.501,-.037,.245,.062,.011),
    (.975,-.52,-.036,.27,.033,.007),(1,-.519,-.035,.277,.004,.0025),
]


def centre(front,s,v):
    x,y,z,_,_=spline(FORE if front else AFT,v)
    return Vector((x,y,z*s))


def joints():
    bones=[(0,None,(-.12,0,0),(.24,0,0)),(1,0,(.24,0,0),(.334,0,0)),
           (2,1,(.334,0,0),(.506,.013,0)),(3,0,(-.31,-.016,0),(-.492,-.022,0))]
    for i,s in enumerate([1,-1]):
        for front,keys in [(True,[.263,.436,.601,.816,1.]),(False,[.34,.632,1.])]:
            root=(10 if front else 20)+i*4
            for j,v in enumerate(keys[:-1]):
                bones.append((root+j,root+j-1 if j else 0,
                              centre(front,s,v),centre(front,s,keys[j+1])))
    return bones


def paddle(front,s,u,v):
    x,y,z,a,b=spline(FORE if front else AFT,v)
    t=u*TAU
    k=math.sin(t)
    q=math.cos(t)
    width=smooth(.31,.83,v)
    y+=b*q*(1.+.272*k*width)+.006*(1.-k*k)*width
    if front:
        x+=k*a*(1.-.129*width)
        z+=k*a*.34*width
    else:
        x+=k*a*.638
        z+=k*a*.721
    return Vector((x,y,s*z))


def attachment(front,i,p):
    v=(abs(p.z)-.054)/.463 if front else (-p.x-.212)/.31
    keys=[.174,.322,.493,.681,.898] if front else [.155,.511,.82]
    root=(10 if front else 20)+i*4
    for j in range(len(keys)-1):
        if v<=keys[j+1]:
            w=smooth(keys[j],keys[j+1],v)
            return {root+j-1 if j else 0:1.-w,root+j:w}
    return root+len(keys)-2


def limbs(g):
    for i,s in enumerate([1,-1]):
        for front in (True,False):
            g.layer(lambda p:attachment(front,i,p))
            n=(38,24,14)[g.lod]
            m=((60,34,19) if front else (39,27,14))[g.lod]
            g.patch(n,m,5,lambda u,v:paddle(front,s,u,v),uv=lambda u,v:(v,u),
                    seal=True,reverse=s>0)
            p=paddle(front,s,.237,.592 if front else .693)
            g.layer(lambda p:attachment(front,i,p),(.549,.362,.168))
            d=Vector((.015,-.002,.004*s) if front else (.007,-.001,.009*s))
            g.tube([p-d*.39,p,p+d*.67,p+d+Vector((0,-.005,0))],
                   [.005,.0047,.003,.0008],EDGE,12)
    def tail(u,v):
        t=u*TAU
        r=.049*(1.-v**1.4)+.0007
        return Vector((-.256-.244*v,-.023+r*math.cos(t)-.029*v,.822*r*math.sin(t)))
    g.layer(lambda p:{0:smooth(-.41,-.31,p.x),3:smooth(-.31,-.41,p.x)})
    g.patch(g.resolution(30),g.resolution(24),5,tail,uv=lambda u,v:(v*.491,u),
            reverse=True,seal=True)


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    shell(g)
    features(g)
    limbs(g)
    mats=[keratin(lod,False),surface('m53',WHITE,.017,.416),
          surface('m46',WHITE,.069,.19),keratin(lod,True),
          integument(lod,True),integument(lod,False)]
    g.bind(mats,joints(),folder/('chelonia-'+str(lod)+'.glb'),.025)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for lod in range(3):
        build(Path(args[0]),lod)
