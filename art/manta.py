"""A reef manta. X follows the head, Y is up, Z spans the disc."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin
from anatomy import Anatomy, BODY, EDGE, Vector, blend, finishes, smooth, spline
from hide import hide, detail
from finish import surface
from lobes import head

# Distance from midline, leading and trailing edges, half thickness, camber.
PLAN=[
    (0.,.456,-.391,.106,.027),(.071,.457,-.38,.103,.027),
    (.132,.454,-.337,.092,.022),(.173,.447,-.318,.079,.021),
    (.191,.424,-.318,.072,.019),(.217,.343,-.317,.061,.018),
    (.249,.302,-.312,.053,.017),(.319,.271,-.298,.044,.016),
    (.49,.185,-.253,.031,.014),(.702,.058,-.212,.023,.016),
    (.853,-.067,-.185,.016,.019),(.958,-.141,-.188,.009,.011),
    (.995,-.177,-.193,.004,.005),(1.,-.192,-.193,.001,0.),
]
RIBS=(.16,.27,.386,.51,.64,.77,.89)
STEM=(-.33,-.465,-.633,-.812,-.985,-1.155)
SLATE=(.011,.021,.031)
BORDER=(.094,.116,.119)
TAU=math.tau


def gap(z):
    return .038*smooth(.149,.074,abs(z))*(1.-.26*(z/.149)**2)


def measure(z,v,side):
    # Chord parameter from the intake to the flexible trailing edge.
    a=abs(z)
    front,back,height,arch=spline(PLAN,a)
    x=front*(1.-v)+back*v
    bell=math.sin(math.pi*v)
    span=math.exp(-a*a*11.)
    mid=arch*bell+.018*span*(v-.46)+.031*a*a*a-.013*a
    h=height*bell**.514*(1.21-.467*v)
    h+=gap(z)*max(0.,1.-v*4.)**2
    # The shoulder contains the eye and the proximal edge of the head fin.
    ridge=math.exp(-((a-.169)/.031)**2-((v-.19)/.23)**2)
    h+=.0125*ridge*bell**.29
    h+=.021*math.exp(-((a-.19)/.017)**2-((x-.395)/.039)**2)*bell**.19
    ripples=math.sin(v*11.+a*7.)*.003*smooth(.62,.96,v)*smooth(.17,.58,a)
    return Vector((x,mid+side*h+keel(v,a,side,span)+ripples,z))


def keel(v,a,side,span):
    if side<0: return -.005*span*math.sin(math.pi*v)
    return .01*span*math.sin(math.pi*v)*math.exp(-a*32)


def project(x,z,side):
    front,back,_,_=spline(PLAN,abs(z))
    v=min(1.,max(0.,(x-front)/(back-front)))
    return measure(z,v,side)


def atlas(p,side):
    front,back,_,_=spline(PLAN,abs(p.z))
    v=(p.x-front)/(back-front)
    return .5+.5*p.z,.5*v if side>0 else 1.-.5*v


def disc_weights(p):
    a=abs(p.z)
    if a<.16:
        w=smooth(.285,.459,p.x)*smooth(-.012,-.053,p.y)*smooth(.16,.127,a)
        return {0:1.-w,30:w}
    offset=1 if p.z>0 else 11
    for j,current in enumerate(RIBS):
        center=current+.066
        if a<=center:
            previous=RIBS[j-1]+.066 if j else .16
            f=smooth(previous,center,a)
            return {offset+j-1 if j else 0:1.-f,offset+j:f}
    return offset+6


def disc(g):
    g.layer(disc_weights)
    # Concentrate span stations at the mouth corners and leading edge.
    def z(u):
        d=2*u-1
        return d*(.49+.51*d*d)
    def chord(v):
        return .5-.5*math.cos(math.pi*v)
    for side in [1,-1]:
        def uv(u,v):
            a=.5*chord(v)
            return .5+.5*z(u),a if side>0 else 1.-a
        g.patch((130,88,52)[g.lod],(66,37,21)[g.lod],BODY,
                lambda u,v:measure(z(u),chord(v),side),reverse=side>0,uv=uv)


def skeleton():
    joints=[(0,None,(0,0,0),(.407,.0,.0))]
    for i,side in enumerate((1,-1)):
        base=1+10*i
        def rib(a):
            front,back,_,_=spline(PLAN,a)
            return (front*.61+back*.39,0.,a*side)
        for j,start in enumerate(RIBS):
            end=RIBS[j+1] if j<6 else 1.
            joints.append((base+j,base+j-1 if j else 0,rib(start),rib(end)))
        joints.extend([
            (31+2*i,0,(.376,-.021,side*.147),(.522,-.013,side*.156)),
            (32+2*i,31+2*i,(.522,-.013,side*.156),(.652,0.,side*.162)),
        ])
    joints.append((30,0,(.254,-.063,0),(.463,-.047,0)))
    for j,start in enumerate(STEM):
        end=STEM[j+1] if j<5 else -1.367
        joints.append((21+j,20+j if j else 0,(start,0.,0.),(end,0.,0.)))
    return joints


def fins(g):
    g.layer(0)
    # A swept, tapered dorsal behind the paired pelvic flaps.
    def ridge(u,v):
        a=TAU*u
        x=-.296-.127*v+(.084-.061*v-.016*v*v)*math.cos(a)
        y=.021+.128*v-.017*math.cos(a)*v
        z=.0172*(1.-v**.59)*math.sin(a)
        return Vector((x,y,z))
    g.patch((22,14,10)[g.lod],(14,10,6)[g.lod],EDGE,ridge,
            lambda u,v:blend(SLATE,BORDER,.64*smooth(.87,1.,v)),reverse=True,seal=True)
    for side in [1,-1]:
        def paddle(u,v):
            a=TAU*u
            x=-.327-.113*v+.051*math.cos(a)*(1.-v**1.82)
            z=(.056+.031*v+.048*math.sin(a)*(1.-v**1.82))*side
            return Vector((x,-.004-.043*math.sin(v*math.pi*.81),z))
        g.patch((24,16,10)[g.lod],(9,6,4)[g.lod],EDGE,paddle,
            lambda u,v:blend(SLATE,BORDER,v*.35),seal=True)


def filament(g):
    def influence(p):
        for j,x in enumerate(STEM):
            if p.x>x-.087:
                a=STEM[j-1] if j else -.274+.087
                f=smooth(a-.087,x-.087,p.x)
                return {20+j if j else 0:1.-f,21+j:f}
        return 26
    def tail(u,v):
        a=TAU*u
        r=.0198*math.exp(-v*17.)+.0092*(1.-v**1.22)+.001
        return Vector((-.292-v*1.076,.006+.016*math.sin(v*7.)+.96*r*math.cos(a),
                       .037*v*v+.011*v*math.sin(v*10.)+r*math.sin(a)))
    g.layer(influence)
    g.patch((16,10,7)[g.lod],(51,31,16)[g.lod],EDGE,tail,
        lambda u,v:blend(SLATE,(.477,.468,.412),smooth(-.28,-.71,math.cos(u*TAU))*.71),
        reverse=True,seal=True)


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    disc(g)
    head(g,measure,project,disc_weights,atlas)
    filament(g)
    fins(g)
    materials=finishes(hide(lod))[:3]+[detail(lod),surface('m05',(.127,.138,.136),0.,.918)]
    g.bind(materials,skeleton(),folder/('ray-'+str(lod)+'.glb'),occlusion=.126)


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for tier in range(3):
        build(folder,tier)
