"""A reef manta. X follows the head, Y is up, Z spans the disc."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin
from finish import surface
from anatomy import Anatomy, BODY, EDGE, Vector, blend, finishes, smooth, spline
from hide import hide, detail
from lobes import head
from spiracle import mould, groove
from branchial import band, hinges
from pectoral import disc_weights,RIBS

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
STEM=(-.33,-.465,-.633,-.812,-.985,-1.155)
SLATE=(.011,.021,.031)
BORDER=(.094,.116,.119)
TAU=math.tau


def gap(z):
    d=abs(z)/.154
    return .0511*max(0.,1.-d**3.27)**.619*(.975+.014*math.cos(14.*d))


def measure(z,v,side):
    # Chord parameter from the intake to the flexible trailing edge.
    a=abs(z)
    front,back,height,arch=spline(PLAN,a)
    x=front*(1.-v)+back*v
    bell=math.sin(math.pi*v)
    span=math.exp(-a*a*11.)
    mid=arch*bell+.018*span*(v-.46)+.031*a*a*a-.013*a
    h=height*bell**.514*(1.21-.467*v)
    mouth=gap(z)
    # Bring the front of the head around a wide, gently bowed opening.
    x+=mouth*(.163*math.cos(a*27.)-.043)*max(0.,1.-v*3.)**2
    mid+=.066*mouth*math.cos(a*13.)*max(0.,1.-v*4.)**2
    h+=mouth*max(0.,1.-v*4.)**2
    # The shoulder contains the eye and the proximal edge of the head fin.
    ridge=math.exp(-((a-.169)/.031)**2-((v-.19)/.23)**2)
    h+=.0125*ridge*bell**.29
    h+=.021*math.exp(-((a-.19)/.017)**2-((x-.395)/.039)**2)*bell**.19
    ripples=math.sin(v*11.+a*7.)*.003*smooth(.62,.96,v)*smooth(.17,.58,a)
    return mould(Vector((x,mid+side*h+keel(v,a,side,span)+ripples,z)))


def keel(v,a,side,span):
    if side<0: return -.005*span*math.sin(math.pi*v)
    return .0086*span*math.sin(math.pi*v)*math.exp(-a*a*433)


def stations(level,fine):
    half=(86,53,32)[level]
    values=[]
    for i in range(half):
        a=i/half
        b=(i+1)/half
        count=1
        start=a*(.312+.688*a**2.62)
        end=b*(.312+.688*b**2.62)
        if fine and .159<end and start<.224:
            count=(6,4,3)[level]
        values.extend(start+(end-start)*k/count for k in range(count))
    values.append(1.)
    return [-v for v in values[:0:-1]]+values


class Sheet:
    """Join the crowded orbital grid back into the ordinary disc."""
    def __init__(self,g,side):
        self.g=g
        self.side=side
        self.span=[stations(g.lod,fine) for fine in (False,True)]
        self.last=None

    def start(self,t):
        return self.span[t<(.231 if self.side>0 else .054)]

    def finish(self,row):
        if self.side>0:
            row.reverse()
        if self.last:
            if len(self.last)==len(row):
                self.g.stitch(self.last,row,BODY,True,False)
            else:
                self.reduce(row)
        self.last=row

    def reduce(self,row):
        indices={d:i for i,d in enumerate(self.span[1])}
        for k,(a,b) in enumerate(zip(row,row[1:])):
            i,j=indices[self.span[0][k]],indices[self.span[0][k+1]]
            mid=(i+j)//2
            for p in range(i,j):
                self.g.face((self.last[p],self.last[p+1],a if p<mid else b),BODY,True)
            self.g.face((self.last[mid],b,a),BODY,True)


def disc(g):
    g.layer(disc_weights)
    back=Sheet(g,1)
    m=(72,42,26)[g.lod]
    for i in range(m+1):
        v=.5-.5*math.cos(math.pi*(i/m)**1.19)
        row=[]
        for z in back.start(v):
            p=measure(z,v,1)
            row.extend(g.points([p]))
            g.uv[-1]=(.5+.5*z,.5*v)
            g.tint[-1]=groove(p)
        back.finish(row)
    band(g,Sheet(g,-1),disc_weights,measure)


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
    joints.extend(hinges(measure))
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
    g.patch((16,10,7)[g.lod],(51,31,16)[g.lod],4,tail,
        lambda u,v:blend(SLATE,(.477,.468,.412),smooth(-.28,-.71,math.cos(u*TAU))*.71),
        reverse=True,seal=True)


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    disc(g)
    head(g,measure,disc_weights)
    filament(g)
    fins(g)
    materials=finishes(hide(lod))[:3]+[detail(lod,reef=True),surface('m79',(1.,1.,1.),.03,.479)]
    g.bind(materials,skeleton(),folder/('ray-'+str(lod)+'.glb'),occlusion=.126)


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for tier in range(3):
        build(folder,tier)
