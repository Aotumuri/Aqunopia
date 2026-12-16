"""Two reef swimmers with hinged gill covers and articulated pectoral fins."""
from pathlib import Path
from math import sin, cos, pi, sqrt
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, EDGE, INK, Vector, blend, finishes, smooth
from form import begin
from pelagic import Fish, ocular, cover
from prism import pigment
from webbing import paired, median, caudal


class Swimmer(Fish):
    def __init__(self,kind):
        self.initial=kind=='surge'
        self.small=kind=='chromis'
        knots=(.228,.134,.042,-.032,-.113,-.182,-.237) if self.small else (
            .158,.053,-.047,-.145,-.241,-.313,-.363)
        super().__init__('wrasse' if self.initial else kind,knots,.291 if self.small else .222)
        self.eye=(.418,.029,.0282) if self.small else (.327,.062,.0147)
        if self.initial:
            self.eye=(.331,.061,.0161)
            # Younger animals have a more tapered forehead.
            self.sections=[(x,top-.012*smooth(.251,.39,x)*smooth(.49,.421,x),
                            bottom,width*(1.-.077*smooth(.476,.372,x)),axis)
                           for x,top,bottom,width,axis in self.sections]
        self.pectoral=(.281,-.011) if self.small else (.155,-.011)
        self.pelvic=(.226,-.134) if self.small else (.151,-.119)
        self.hinge=(.314,.043) if self.small else (.246,.058)
        self.mandible=(.429,-.032,0) if self.small else (.404,-.049,0)

    def point(self,x,a):
        p=super().point(x,a)
        # Scaled rays extend beyond the narrow end of the axial skeleton.
        t=smooth(self.root+.08,self.root,x)
        p.x-=(.024 if self.small else .04)*t*sin(a)**2
        p.z*=1.-.673*t*t
        # Broad muscle below the orbit with a hollow before the lip.
        cheek=smooth(self.hinge[0]-.037,self.eye[0],x)*smooth(.472,self.eye[0],x)
        p.z+=.0036*cheek*sin(a)*smooth(.26,-.43,cos(a))
        return p

    def spine(self,p):
        # The whole throat blends into the moving dentary. The upper jaw
        # stays rigid and the crease closes without a loose plate below.
        if p.x>self.mandible[0]:
            t=(.496-p.x)/(.049 if self.small else .098)
            margin=(.035 if self.small else .009)-(.034 if self.small else .054)*t
            w=smooth(self.mandible[0],.472,p.x)*smooth(margin+.001,margin-.016,p.y)
            return {0:1.-w,16:w}
        return super().spine(p)

    def anchor(self,side,ventral=False):
        return self.flank(*(self.pelvic if ventral else self.pectoral),side)

    def rig(self):
        bones=self.joints(-.5)
        for i,side in enumerate((1,-1)):
            c=self.flank(*self.hinge,side)
            a=self.anchor(side)
            b=self.anchor(side,True)
            mid=a+Vector((-.079,.012,.041*side))
            end=a+Vector((-.168,.036,.098*side))
            bones.extend([
                (10+i,1,a,mid),
                (12+i,1,b,b+Vector((-.131,-.024,.032*side))),
                (14+i,0,c,c+Vector((-.05,-.079,.009*side))),
                (17+i,10+i,mid,end),
                (19+i,10+i,mid,end+Vector((.019,-.089,0))),
            ])
        bones.append((16,0,self.mandible,(.495,.032 if self.small else .008,0.)))
        return bones


def head(g,b,i,s):
    def operculum(t):
        if b.small:
            return .316-.027*sin(pi*t)+.024*t*t,.067-.156*t
        return .244-.058*sin(.87*pi*t)+.018*t**4,.085-.197*t
    rim=(.067,.377,.379) if b.small else (.071,.286,.249)
    cover(g,b,i,s,operculum,.062,b.hinge[0]+.018,rim,(.013,.035,.042),ridge=False)
    x,y,r=b.eye
    center=b.flank(x,y,s)
    center.z+=.001*s
    axis=Vector((.544 if b.small else .258,.153,s)).normalized()
    ocular(g,center,axis,r,(.096,.755,.838) if b.small else (.851,.627,.224),
           (.009,.031,.064),(.048,.241,.296) if b.small else (.094,.261,.228),
           1.304 if b.small else 1.073)
    if g.lod==2:
        return
    # An arched supraorbital ridge fades back into the forehead.
    arch=[]
    for j in range(29):
        a=.04+3.23*j/28.
        p=b.flank(x+r*1.236*cos(a),y+r*1.22*sin(a),s)
        p.z+=s*.00069
        arch.append(p)
    g.layer(0,(.046,.237,.248) if b.small else (.363,.079,.104))
    g.tube(arch,[r*(.014+.086*sin(pi*j/28)) for j in range(29)],EDGE,6)
    # The openings in the nasal capsule have separate low rims.
    pores=[(.458,.041,.0025),(.47,.036,.0018)] if b.small else [
        (.389,.052,.0021),(.42,.044,.00182),(.435,.033,.0027)]
    for x,y,r in pores:
        p=b.flank(x,y,s)
        g.layer(0,(.044,.265,.281) if b.small else (.329,.083,.086))
        g.revolve(p,axis,[(r*1.52,-.0016),(r*1.23,.0001),(r,.0013),(r*.69,.0012)],EDGE,13)
        g.lens(p+axis*.00076,(r*.71,r*.61,r*.67),INK,11)
    if g.lod:
        return
    # Thin ventral creases under the bony cover.
    for k in range(3):
        path=[]
        for j in range(15):
            x,y=operculum(.684+.289*j/14)
            p=b.flank(x-.006-k*.004,y-.001*sqrt(j),s)
            p.z+=s*.00012
            path.append(p)
        g.layer(0,blend(rim,(.126,.196,.208),.54))
        g.tube(path,[.00011+.00045*sin(pi*j/14) for j in range(15)],EDGE,5)


def muzzle(g,b):
    small=b.small
    pink=(.459,.325,.274) if small else (.093,.221,.237)
    blue=(.184,.461,.501) if small else (.041,.271,.285)
    bottom=(.393,.498,.406) if small else (.031,.344,.317)
    upper=.035 if small else .009
    reach=.049 if small else .098
    deep=.034 if small else .054
    thickness=.0034 if small else .0051
    def lip(u):
        q=2*u-1
        x=.496-reach*q*q
        y=upper-deep*q*q-.0056*sin(pi*q*q)+.0012*sin(2*pi*q*q)
        width=abs(b.flank(x,y,1).z)+.0015
        z=max(abs(q)*(.054 if small else .066)*(.97-.3*q*q),width*smooth(.24,.407,abs(q)))
        return Vector((x,y,z if q>0 else -z))
    def lower(u,v):
        p=lip(u)
        q=2*u-1
        k=q*q
        p.x+=(.001 if small else -.0031)*(1-k)-v*v*(.021 if small else .039)
        p.y-=thickness*(1.09-.67*k)+v*(.016 if small else .029)*(1.-.631*k)
        side=b.flank(p.x,p.y,1).z
        width=side*smooth(.0,.51,abs(q))
        p.z=(1.-v*v)*p.z+v*v*width*(-1. if q<0 else 1.)*.841
        p.z*=1.+.083*sin(pi*v)-.13*v
        return p
    n=(36,23,15)[g.lod]
    def jaw(p):
        w=smooth(b.mandible[0],.466,p.x)
        return {0:1.-w,16:w}
    g.layer(jaw)
    g.patch(n,(11,7,4)[g.lod],EDGE,lower,lambda u,v:blend(blue,bottom,smooth(.05,.81,v)))
    g.layer(0,(.029,.012,.019))
    g.patch(n,4,EDGE,lambda u,v:lip(u).lerp(lower(u,.192),v))
    for up in (True,False):
        g.layer(0 if up else jaw,pink if up else blue)
        centers=[]
        radii=[]
        for j in range(n+1):
            t=j/n
            c=lip(t) if up else lower(t,.018)
            c.y+=thickness*(.76 if up else -.27)
            centers.append(c)
            radii.append(thickness*(.12+.92*sin(pi*t)**.94))
        g.tube(centers,radii,EDGE,12)
    g.layer(0,INK)
    g.tube([lip(j/n) for j in range(n+1)],thickness*.185,EDGE,7)


def build(folder,kind,lod):
    begin()
    g=Anatomy(lod)
    b=Swimmer(kind)
    b.loft(g)
    muzzle(g,b)
    for i,s in enumerate((1,-1)):
        head(g,b,i,s)
        paired(g,b,i,s)
    for top in (False,True):
        median(g,b,top)
    caudal(g,b)
    materials=finishes(pigment(b,lod))
    materials[2].name='m46'
    materials[3].name='m75' if b.small else 'm74'
    g.unit_uv()
    g.bind(materials,b.rig(),folder/(kind+'-'+str(lod)+'.glb'),.009)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for kind in args[1:] or ('wrasse','chromis','surge'):
        for lod in range(3):
            build(Path(args[0]),kind,lod)
