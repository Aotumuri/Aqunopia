"""An ice-margin shoal fish. The jaws are superior, with a short protractile lip."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, EDGE, INK, Vector, TAU, blend, finishes, smooth, spline
from fins import web
from form import begin
from pelagic import Fish, cover, ocular

SMOKE=(.043,.068,.084)
TIN=(.332,.437,.446)
PEARL=(.811,.823,.682)
BRONZE=(.24,.183,.109)
PI=math.pi


def rig(body):
    result=body.joints(-.507)
    for i,side in enumerate((1,-1)):
        result.extend([
            (10+i,1,(.234,.002,.044*side),(.09,-.017,.092*side)),
            (12+i,1,(.217,-.064,.018*side),(.106,-.111,.05*side)),
            (14+i,0,(.314,.041,.033*side),(.259,-.016,.058*side))
        ])
    return result+[(16,0,(.411,-.006,0),(.495,.034,0))]


def head(g,b,i,side):
    def margin(t):
        return .296-.046*math.sin(PI*t)+.005*t*t,.067-.106*t-.021*t*t
    cover(g,b,i,side,margin,.065,.316,(.137,.213,.205))
    at=b.flank
    center=at(.383,.041,side)
    center.z+=.0043*side
    ocular(g,center,(.251,.242,side),.0296,(.994,.87,.61),(.021,.013,.009),(.133,.137,.128))
    if g.lod==2:
        return
    g.layer(0,SMOKE)
    for x,y,r in ((.431,.054,.0033),(.441,.052,.0021)):
        p=at(x,y,side)
        axis=Vector((.324,.38,side)).normalized()
        g.revolve(p,axis,[(r*1.24,-.001),(r,.001),(r*.76,.002),(r*.52,.001)],EDGE,16)
        g.lens(p+axis*.0012,(r*.56,r*.55,r*.55),INK,12)
    # Raised preopercular ridge below the orbit.
    g.layer(0,(.099,.182,.191))
    g.tube([at(x,y,side) for x,y in ((.345,.036),(.341,.013),(.342,-.007),
          (.351,-.023),(.377,-.025),(.404,-.015))],
          [.0002,.0018,.00197,.002,.00142,.00031],EDGE,8)


def jaws(g,b):
    # A dark wedge continues from the mouth corners across the inside of
    # the gape. The lower jaw is a tapered solid, not an outline.
    def rim(u):
        q=2.*u-1.
        return Vector((.482-.069*q*q,.041-.044*q*q,q*(.028+.0012*q*q+.004*math.sin(PI*q*q))))
    def mandible(u,v):
        p=rim(u)
        q=abs(2.*u-1.)
        p.x+=.013*(1.-q*q)-.063*v*v
        p.y-=.004+(.033-.026*q*q)*v
        p.z*=1.+.24*math.sin(PI*v)-.87*v*v
        return p
    g.layer(16)
    g.patch(28,9,EDGE,mandible,lambda u,v:blend(BRONZE,PEARL,.22+.76*v))
    g.layer(16,(.327,.238,.19))
    g.tube([mandible(i/28,0) for i in range(29)],
           [.0015+.0032*math.sin(PI*i/28) for i in range(29)],EDGE,9)
    g.layer(0,INK)
    g.patch(26,3,EDGE,lambda u,v:rim(u).lerp(mandible(u,.22),v))
    g.tube([rim(i/30) for i in range(31)],
           [.00063+.00221*math.sin(PI*i/30) for i in range(31)],EDGE,8)
    g.layer(0,(.214,.132,.095))
    g.tube([rim(i/30)+Vector((-.002,.0043,0)) for i in range(31)],.0027,EDGE,8)
    for side in (-1,1):
        g.layer(16,(.292,.319,.266))
        ps=[b.flank(x,y,side) for x,y in ((.38,-.012),(.416,-.006),(.437,.003),(.462,.018))]
        g.tube(ps+[mandible(1 if side>0 else 0,.02)],[.0002,.004,.005,.003,.0001],EDGE,8)


def tail(g):
    def at(u,v):
        q=2*u-1
        crease=math.sin(PI*u*17)**2
        reach=.072+.068*abs(q)**1.87-.012*q**12-.003*crease-.004*math.cos(u*PI*9)*abs(q)
        return Vector((-.383-reach*v,q*(.022+.079*v+.006*v*v),
                       v*(.0024*crease-.0041*v)))
    def tint(u,v):
        k=abs(2*u-1)
        ink=smooth(.81,.98,k)*.43+smooth(.48,.05,v)*.67
        return blend((.358,.431,.414),SMOKE,ink)
    g.layer(7)
    web(g,at,tint,17,.00143)


def stream(g,b,start,end,side,count,sail=False):
    # Detached first dorsal with stiff spines, long folds of the second
    # dorsal and anal fin gather against the tail on the power stroke.
    shape=[(0.,.006),(.093,.052),(.247,.056),(.53,.04),(.734,.021),(1.,.003)] if sail else [
        (0.,.009),(.062,.035),(.27,.037),(.62,.032),(.86,.029),(.96,.017),(1.,.004)]
    def at(u,v):
        x=start+(end-start)*u
        y=b.section(x)[0 if side>0 else 1]
        fold=math.sin(u*PI*count)**2
        sweep=(.016+.032*math.sin(PI*(.079+u*.79)))*v
        height=spline(shape,u)[0]-(.006 if sail else .0029)*fold+.0024*math.sin(39*u)*math.sin(7*u)
        return Vector((x-sweep,y+side*(v*height-.004-.18*sweep),
                       (.0016*fold+.006*math.sin(u*4.1))*v))
    def tint(u,v):
        col=blend(SMOKE,TIN,.27+.56*v) if side>0 else blend(TIN,PEARL,v*.51)
        return blend(col,BRONZE,.22*smooth(.83,1.,v))
    g.layer(b.spine)
    web(g,at,tint,count,.00118)


def paired(g,index,side,low):
    p=Vector((.217,-.064,.018*side)) if low else Vector((.234,.002,.044*side))
    def at(u,v):
        sweep=.61+.39*math.cos(PI*.91*(u-.14))
        radius=(.117 if low else .162)*v*sweep
        angle=.23+u*.44 if low else -.23+u*.77
        arch=.023*math.sin(PI*v)*(.45+.55*math.sin(PI*u))
        return p+Vector((-.006*u-radius*math.cos(angle),-.021*u-radius*math.sin(angle),
                         side*(.005-.006*u+radius*.29+arch)))
    def shade(u,v):
        return blend(PEARL if low else TIN,SMOKE,.77*(1.-v)**2+.16*math.sin(PI*u)**2)
    g.layer((12 if low else 10)+index)
    web(g,at,shade,5 if low else 16,.00107)
    if not low:
        g.layer(10+index,SMOKE)
        g.tube([at(j/8,.023) for j in range(9)],
               [.0014+.0038*math.sin(j*PI/8) for j in range(9)],EDGE,10)


def build(folder,lod):
    from argent import scales
    begin()
    b=Fish('silver',(.209,.088,-.038,-.161,-.259,-.331,-.386),.25)
    g=Anatomy(lod)
    b.loft(g)
    for i,side in enumerate((1,-1)):
        head(g,b,i,side)
        for low in (False,True):
            paired(g,i,side,low)
    jaws(g,b)
    stream(g,b,.19,.079,1,7,True)
    stream(g,b,.053,-.314,1,35)
    stream(g,b,.11,-.32,-1,34)
    tail(g)
    g.unit_uv()
    g.bind(finishes(scales(lod)),rig(b),folder/('silver-'+str(lod)+'.glb'))


if __name__=='__main__':
    for lod in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),lod)
