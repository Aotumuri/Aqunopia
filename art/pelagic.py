"""Landmarks shared by the skinned and instanced shoal meshes."""
import json
import math
from pathlib import Path
from anatomy import BODY, EDGE, LENS, TAU, Vector, blend, smooth, spline


class Fish:
    def __init__(self,kind,pivots,skull):
        path=Path(__file__).resolve().parents[1]/'src'/'geometry'/(kind+'.json')
        self.sections=json.loads(path.read_text())
        self.pivots=pivots
        self.skull=skull
        self.root=self.sections[0][0]
        self.nose=self.sections[-1][0]

    def joints(self,tail):
        joints=[(0,None,(self.pivots[0],0,0),(self.skull,0,0))]
        for i,x in enumerate(self.pivots):
            tip=self.pivots[i+1] if i+1<len(self.pivots) else tail
            joints.append((i+1,i,(x,0,0),(tip,0,0)))
        return joints

    def spine(self,p):
        start=self.skull
        for i,pivot in enumerate(self.pivots):
            if p.x>=pivot:
                f=smooth(start,pivot,p.x)
                return {i:1.-f,i+1:f}
            start=pivot
        return {len(self.pivots):1.}

    def section(self,x):
        return spline(self.sections,x)

    def point(self,x,angle):
        top,bottom,width,h=self.section(x)
        up=math.cos(angle)
        y=h+up*(top-h if up>0 else h-bottom)
        w=width*(1.-.069*math.sin(3.7*up)+.046*up)
        return Vector((x,y,math.sin(angle)*w))

    def latitude(self,x,y,side):
        top,bottom,_,h=self.section(x)
        q=(y-h)/max(.0001,top-h if y>h else h-bottom)
        return side*math.acos(min(1.,max(-1.,q)))

    def flank(self,x,y,side):
        return self.point(x,self.latitude(x,y,side))

    def atlas(self,p,side):
        t=self.latitude(p.x,p.y,side)/TAU
        return (p.x-self.root)/(self.nose-self.root),t if side>0 else 1+t

    def loft(self,g):
        g.layer(self.spine)
        g.patch((48,28,14)[g.lod],(92,48,23)[g.lod],BODY,
                lambda u,v:self.point(self.root+(self.nose-self.root)*v,TAU*u),
                seal=True,uv=lambda u,v:(v,u))


def ocular(g,center,axis,radius,iris,dark,base,pupil_scale=1.):
    """Socket, limbal ring, tapering iris fibres and a convex clear pupil."""
    z=Vector(axis).normalized()
    y=Vector((0,1,0))
    x=y.cross(z).normalized()
    y=z.cross(x)
    def ring(profile,color):
        g.layer(0,color)
        g.revolve(center,z,[(r*radius,h*radius) for r,h in profile],EDGE,44)
    ring([(1.21,-.46),(1.2,-.164),(1.13,.05),(1.03,.15),(.88,.18)],base)
    ring([(1.064,.04),(1.016,.18),(.939,.218),(.914,.18),(.85,.14)],dark)
    def point(u,v):
        a=u*TAU
        r=(.435*pupil_scale+(.959-.435*pupil_scale)*v)*radius
        return center+(x*math.cos(a)+y*math.sin(a))*r+z*((.356-.157*v*v)*radius)
    def tint(u,v):
        angle=TAU*u
        fibre=.115*math.cos(37*angle+v*1.34)+.088*math.sin(14*angle+v*.6)
        fine=.076*math.cos(63*angle-4*v) if g.lod==0 else 0
        k=.71+fibre+fine-.22*math.sin(angle)+.103*math.cos(4*angle)
        k*=.41+.59*math.sin(v*math.pi)**.42
        return blend(dark,blend(iris,(.138,.323,.31),.61*(.5+.5*math.cos(3.7*angle+1.4*v))),k)
    g.patch((128,54,24)[g.lod],(9,6,3)[g.lod],LENS,point,tint)
    def pupil(u,v):
        a=u*TAU
        b=(v-.5)*3.14
        cap=pupil_scale*(x*(.477*math.cos(a)*math.cos(b))+y*(.515*math.sin(b)))
        return center+radius*(cap+z*(.312-.188*math.sin(a)*math.cos(b)))
    g.patch((46,26,14)[g.lod],(24,13,7)[g.lod],LENS,pupil,
            lambda u,v:(.0014,.0027,.0041),seal=True)


def cover(g,body,index,side,margin,reach,hinge,hue,crease=(.028,.009,.008),ridge=True):
    """Protect the branchial cavity with a separately moving bony plate."""
    def point(u,v):
        x,y=margin(u)
        p=body.flank(x+reach*(1-v),y,side)
        p.z+=side*((.0029+.0026*v)*math.sin(math.pi*u)**.72-.0031*(1-v)**2-.0005)
        return p
    n=(30,18,9)[g.lod]
    g.layer(0,crease)
    g.tube([body.flank(*margin(j/n),side) for j in range(n+1)],
           [.0003+(.0035 if ridge else .0016)*math.sin(math.pi*j/n) for j in range(n+1)],EDGE,7)
    def weights(p):
        w=smooth(hinge,hinge-reach,p.x)
        return {0:1.-w,14+index:w}
    g.layer(weights)
    g.patch(n,(12,7,4)[g.lod],BODY,point,reverse=side>0,
            uv=lambda u,v:body.atlas(point(u,v),side))
    if g.lod==0 and ridge:
        for v,width,shade in ((1.,.00094,hue),(.51,.00056,blend(hue,(.95,.85,.58),.34))):
            g.layer(weights,shade)
            g.tube([point(j/n,v) for j in range(n+1)],width,EDGE,6)
