"""Pleated fins of a fast coastal swimmer."""
import math
from anatomy import EDGE, Vector, blend, smooth, spline
from fins import web

PI=math.pi
AMBER=(.612,.376,.039)
LEMON=(.781,.527,.087)
TEAL=(.036,.081,.086)
PEWTER=(.337,.367,.283)


def caudal(g):
    # A deeply forked tail. The central rays are short and the leading
    # rays curl slightly towards one another at the free tip.
    def at(u,v):
        s=2*u-1
        a=abs(s)
        fold=math.sin(PI*19*u)**2
        span=.059+.091*a**1.56-.008*a**16-.00083*fold
        x=-.355-span*v+.017*a**3*math.sin(PI*v)
        y=.001+s*(.018+(.069+.052*a**4)*v-.009*v*v)
        z=v*(.0014*fold-.0024*v+.003*s*s)
        return Vector((x,y,z))
    def tint(u,v):
        q=abs(u*2-1)
        k=.837*smooth(.89,1.,q)+.461*smooth(.18,0.,v)
        c=blend(AMBER,LEMON,.34+.44*math.sin(PI*v))
        return blend(c,TEAL,k)
    g.layer(7)
    web(g,at,tint,19,.00141)
    if g.lod<2:
        for s in (-1,1):
            g.layer(7,blend(AMBER,TEAL,.26))
            pts=[Vector((-.352,.001,s*.014)),Vector((-.369,.001,s*.012))]
            pts+=[at(.5,.5)+Vector((0,0,s*.004)),at(.5,.92)]
            g.tube(pts,[.0021,.0039,.0027,.00024],EDGE,8)


def median(g,b,start,end,side,n,stiff=False):
    if stiff:
        outline=[(0.,.012),(.137,.041),(.26,.049),(.588,.033),(.86,.018),(1.,.006)]
    else:
        outline=[(0.,.011),(.054,.054),(.11,.058),(.21,.034),(.46,.026),
                 (.74,.017),(.93,.017),(.986,.026),(1.,.015)]
    def at(u,v):
        rest=start+(end-start)*u
        sweep=.017+.047*math.sin(PI*(.241+u*.73))**2
        x=rest-v*sweep*(.836+.164*v)
        y=b.section(x)[0 if side>0 else 1]
        fold=math.sin(PI*n*u)**2
        height=spline(outline,u)[0]-(.004 if stiff else .0014)*fold
        depth=.005 if stiff else .004
        z=.00094*fold+(.0021 if stiff else .0062)*math.sin(u*6.97)
        return Vector((x,y+side*(v*height-depth),z*v))
    def tint(u,v):
        shade=blend(TEAL,AMBER,.15+.38*v) if side>0 else blend(PEWTER,LEMON,.46+.31*v)
        shade=blend(shade,TEAL,(.47 if side>0 else .29)*smooth(.27,.01,u))
        return blend(shade,LEMON,smooth(.716,1.,v)*(.14 if stiff else .63))
    g.layer(b.spine)
    web(g,at,tint,n,.00119)
    if stiff and g.lod<2:
        for i in range(1,n):
            u=i/n
            g.layer(b.spine,blend(AMBER,TEAL,.62))
            g.tube([at(u,v) for v in (0.,.34,.74,1.,1.044)],
                   [.00131,.00112,.00096,.00072,.00017],EDGE,6)


def paired(g,i,s,low):
    pivot=Vector((.165,-.103,.021*s)) if low else Vector((.204,.009,.067*s))
    def at(u,v):
        if low:
            reach=.132*v*(1.-.49*u**1.62)
            angle=.184+.37*u+.097*(1.-v)
            return pivot+Vector((-.017*u-reach*math.cos(angle),
                                 -.005*u-reach*math.sin(angle),s*(.011*u+.036*v)))
        angle=-.112+.631*u
        reach=.127*v*(1.-.442*u**1.93+.065*math.sin(PI*u))
        height=-.029*u-reach*math.sin(angle)
        arch=.021*math.sin(PI*v)*(.54+.46*math.sin(PI*u))
        return pivot+Vector((-.012*u-reach*math.cos(angle),height,s*(.002+.26*reach+arch)))
    def tint(u,v):
        c=blend(TEAL,PEWTER,.18+.71*v) if not low else blend(PEWTER,LEMON,.84*v)
        return blend(c,AMBER,.35*smooth(.72,.966,v))
    g.layer((12 if low else 10)+i)
    web(g,at,tint,5 if low else 18,.00124)
    if not low:
        g.layer(10+i,blend(TEAL,PEWTER,.18))
        g.tube([at(j/8,.017) for j in range(9)],
               [.0021+.0042*math.sin(j*PI/8) for j in range(9)],EDGE,11)


def appendages(g,b):
    median(g,b,.219,.082,1,7,True)
    median(g,b,.061,-.304,1,34)
    median(g,b,-.067,-.302,-1,20)
    for i,s in enumerate((1,-1)):
        for low in (False,True):
            paired(g,i,s,low)
    if g.lod<2:
        for x in (-.032,-.048):
            y=b.section(x)[1]
            g.layer(b.spine,PEWTER)
            g.tube([(x,y+.005,0),(x-.006,y-.006,0),(x-.014,y-.011,0)],
                   [.0028,.00179,.00019],EDGE,8)
    caudal(g)
