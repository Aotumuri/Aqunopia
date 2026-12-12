"""Median and paired fins. Connect rays with pleated, translucent webs."""
import math
from anatomy import EDGE, FIN, BONE, Vector, blend, smooth, spline

GOLD=(.96,.526,.014)
MILK=(.733,.846,.735)
DARK=(.006,.016,.039)
BLUE=(.032,.142,.302)


def web(g,point,pigment,rays,thickness,outline=False):
    n=(rays*2,rays,max(6,rays//2))[g.lod]
    m=(10,7,4)[g.lod]
    g.patch(n,m,FIN,point,pigment,uv=lambda u,v:(u*rays/40,v))
    if outline:
        # Continuous pigmented edging follows the tips of the flexible rays.
        path=[point(i/n,1.) for i in range(n+1)]
        color=g.color
        g.color=pigment(.44,1.)
        g.tube(path,.00149,EDGE,6)
        g.color=color
    # Keep the tips and leading spines dimensional. Fine recessed rays use
    # filtered relief at each LOD to avoid broken highlights on thin edges.
    for j in range(rays+1):
        if j!=0 and j!=rays and (g.lod>0 or rays!=38 or j>=9): continue
        u=j/rays
        values=[i/m for i in range(m+1)]
        path=[point(u,v) for v in values]
        factor=1.36 if j==0 or j==rays else 1.
        radius=[factor*thickness*(1.-.827*v) for v in values]
        def ray(p):
            v=min(1.,(p-path[0]).length/max(.0001,(path[-1]-path[0]).length))
            return blend(pigment(u,v),BONE,.038+.091*v)
        g.color=ray
        g.tube(path,radius,EDGE,5 if g.lod>0 else 7)


def median(g,body,side):
    # Leading spines have separate triangular peaks. The soft rays sweep
    # farther back and gather into a rounded trailing corner.
    top=side>0
    count=38 if top else 30
    fixed=9 if top else 3
    margin=[(0.,.011),(.072,.063),(.28,.079),(.52,.102),(.74,.12),
            (.839,.105),(.91,.068),(.966,.026),(1.,.006)]
    def at(u,v):
        x=(.23 if top else .099)-(.461 if top else .338)*u
        y=body.section(x)[0 if top else 1]
        fold=math.sin(math.pi*count*u)**2
        height=spline(margin,u)[0]-(.0068 if u*count<fixed else .0021)*fold
        h=.85+.15*math.cos(.5*math.pi*u)
        dx=(.008+.078*math.sin(math.pi*(.052+.74*u)))*(.39+.61*smooth(1.,.857,u))
        dx+=.011*math.sin(math.pi*v)*(.3+.7*u)
        return Vector((x-v*dx, y+side*(v*height*h-.009),.00161*v*fold+.017*v*math.sin(u*7.)))
    def shade(u,v):
        ripples=.5+.5*math.cos(2*math.pi*u*count)
        center=blend((.904,.313,.004),GOLD,.69*v+.3*ripples) if top else blend(BLUE,MILK,.63+.35*v)
        bar=smooth(.68,.787,v)*smooth(.979,.888,v)
        return blend(center,DARK,bar*(.86 if top else 1.))
    web(g,at,shade,count,.00147,True)


def caudal(g):
    # The white fan has a recessed, double-banded trailing margin.
    def at(u,v):
        y=2*u-1
        fold=math.sin(math.pi*19*u)**2
        dx=.144+.061*y*y*y*y-.004*fold
        return Vector((-.313-v*dx-.003*math.sin(v*math.pi),
                       y*(.031+v*.116+.022*v*v*abs(y)),
                       -.005*v*v+.0027*fold*v))
    def shade(u,v):
        flank=abs(u-.5)*2
        stripe=v+.082*flank*flank
        base=blend(GOLD,MILK,smooth(.077,.31,v))
        k=smooth(.202,.31,stripe)*smooth(.505,.402,stripe)
        l=smooth(.668,.791,v)*smooth(.995,.923,v)
        return blend(base,DARK,max(k,l,smooth(.89,1.,flank)))
    web(g,at,shade,19,.00178,True)


def paired(g,i,side,pelvic):
    if pelvic:
        g.layer(12+i)
        p=Vector((.123,-.176,side*.022))
    else:
        g.layer(10+i)
        p=Vector((.144,-.035,side*.069))
    def at(u,v):
        stretch=.951-.347*u+.147*math.sin(math.pi*(1.18*u+.03))
        a=.106+u*.843+.314*(1.-v)**2
        if pelvic:
            a=.213+.378*u
            reach=.137*v*stretch
            return p+Vector((-.013*u-reach*math.cos(a),-.006*u-reach*math.sin(a),
                         side*(.02+.029*u)*v))
        reach=.178*v*stretch
        arch=math.sin(math.pi*u)
        return p+Vector((.005*u-reach*math.cos(a),-.028*u-reach*math.sin(a)+.026*v,
                         side*(-.002+.126*v-.071*v*v+.024*v*arch+.013*arch*math.sin(math.pi*v))))
    def shade(u,v):
        base=blend(DARK,MILK,.27+.73*v) if pelvic else blend(BLUE,(.791,.543,.054),smooth(.072,.74,v))
        return blend(base,MILK,.34*smooth(.76,1.,v))
    web(g,at,shade,5 if pelvic else 15,.00132)
    if not pelvic:
        g.layer(10+i,BLUE)
        g.tube([at(j/6,.037) for j in range(7)],[.002,.006,.0085,.009,.0085,.006,.002],EDGE,12)


def appendages(g,body,spine):
    for i,side in enumerate((1,-1)):
        g.layer(spine)
        median(g,body,side)
        for ventral in (True,False):
            paired(g,i,side,ventral)
    g.layer(7)
    caudal(g)
