"""A small terminal gape, paired nasal openings, orbit and breathing cover."""
from math import cos, sin, pi, tau
from anatomy import BODY, EDGE, LENS, INK, Vector, blend, smooth

SOOT=(.013,.009,.011)


def eye(g,body,s):
    center=body.flank(.252,.052,s)-Vector((0,0,.00184*s))
    axis=Vector((.246,.118,s)).normalized()
    radius=.0194
    g.layer(0,(.009,.009,.016))
    g.revolve(center,axis,[(.027,-.009),(.024,-.002),(.0214,.002),(.0193,.0037),
                           (.014,.0057)],EDGE,39)
    def ring(u,v):
        a=u*tau
        r=radius*(.654+.359*v)
        x,y=cos(a)*r*1.08,sin(a)*r
        return center+Vector((x,y,-s*(.246*x+.118*y)))+axis*(.0081-.00391*v*v)
    def fibres(u,v):
        gleam=.108+.147*sin(u*tau*2+.1)+.106*cos(u*48*tau)+.074*sin(u*9*tau)
        return blend((.008,.016,.021),(.185,.173,.129),gleam*(.53+.47*sin(v*pi)))
    g.patch((76,41,17)[g.lod],4,LENS,ring,fibres,reverse=s<0)
    g.lens(center+axis*.0068,(.0141,.013,.0068),(.0007,.001,.0023),34)
    # A narrow bony knob above the eye interrupts the profile.
    a=body.flank(.281,.093,s)
    b=body.flank(.282,.116,s)
    c=Vector((.308,.14,s*.024))
    g.layer(0,(.013,.016,.021))
    g.tube([a,b,b.lerp(c,.645),c],[.011,.0087,.0048,.002],EDGE,n=15)
    if g.lod!=2:
        g.layer(0,(.362,.53,.63))
        g.tube([a+axis*.01,b+axis*.008,b.lerp(c,.63)+axis*.003,c+axis*.001],
               [.0013,.0019,.0011,.0004],EDGE,7)
        for x,y in ((.296,.038),(.308,.029)):
            p=body.flank(x,y,s)
            g.layer(0,(.036,.052,.064))
            g.revolve(p,axis,[(.0037,-.0026),(.003,.0011),(.0017,.0007)],EDGE,14)
            g.layer(0,INK)
            g.revolve(p,axis,[(.00187,-.0009),(.00187,.00129)],EDGE,12)


def gape(g,body):
    hinge=Vector((.403,-.089,0))
    def arch(t,upper):
        return Vector((.492-.041*t**2,-.084+upper*(.0057-.0046*t*t)-.004*t*t,
                       .018*t*(1.13-.19*t*t)))
    # A continuous dark pocket folds inward as the jaw closes.
    def throat(u,v):
        t=2*u-1
        p=arch(t,1).lerp(arch(t,-1),v)
        p.x-=.004+.017*sin(v*pi)*cos(t*1.44)
        return p
    g.layer(lambda p:{0:smooth(-.094,-.079,p.y),16:smooth(-.079,-.094,p.y)},(.069,.019,.025))
    g.patch(26,9,EDGE,throat)
    for sign in (1,-1):
        color=(.045,.028,.021) if sign>0 else (.095,.052,.054)
        g.layer(0 if sign>0 else 16,color)
        path=[arch(i/16-1,sign) for i in range(33)]
        g.tube(path,[.00415-.0022*(i/16-1)**2 for i in range(33)],EDGE,n=13)
        if not g.lod:
            g.layer(0 if sign>0 else 16,(.142,.084,.079))
            g.tube([p+Vector((.0024,-.0025*sign,0)) for p in path[5:-5]],.00091,EDGE,8)
    for s in (-1,1):
        g.layer(16,(.097,.076,.065))
        g.tube([hinge+Vector((-.022,-.007,s*.013)),body.flank(.422,-.097,s),
                Vector((.457,-.098,.011*s)),arch(s*.326,-1)],
               [.008,.0091,.008,.0063],EDGE,n=11)
        g.layer(0,SOOT)
        g.tube([body.flank(.361,-.101,s),body.flank(.399,-.09,s),arch(s*.977,1)],
               [.0006,.0016,.0014],EDGE,n=8)


def operculum(g,body,i,s):
    def line(u):
        return .179-.043*sin(pi*u)+.053*u*u, .074-.283*u
    g.layer(0,INK)
    g.tube([body.flank(*line(j/28),s) for j in range(29)],
           [.00073+.00413*sin(pi*j/28) for j in range(29)],EDGE,n=8)
    def point(u,v):
        x,y=line(u)
        p=body.flank(x+(1.-v)*.087,y,s)
        p.z+=s*(sin(pi*u)**.946*(.0039+.0031*v)-.0032*(1.-v)**2-.001)
        return p
    def move(p):
        base=smooth(.208,.139,p.x)
        return {14+i:base,0:1.-base}
    g.layer(move)
    g.patch((38,18,9)[g.lod],(11,7,4)[g.lod],BODY,point,reverse=s>0,
            uv=lambda u,v:body.atlas(point(u,v),s))
    if g.lod!=2:
        g.layer(move,lambda p:blend((.018,.017,.019),(.391,.578,.714),smooth(-.057,-.172,p.y)))
        path=[point(j/36,1) for j in range(37)]
        g.tube(path,[.00031+.0009*sin(j*pi/36) for j in range(37)],EDGE,7)


def features(g,body):
    for i,s in enumerate((1,-1)):
        eye(g,body,s)
        operculum(g,body,i,s)
    gape(g,body)
