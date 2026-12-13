"""Serial fin rays, a swept tail and an articulated third dorsal spine."""
import json
from pathlib import Path
from math import sin, cos, pi
from anatomy import EDGE, FIN, Vector, blend, smooth, spline
from saddle import bars

RAYS=4

BLACK=(.006,.006,.016)
BLUE=(.347,.593,.748)
WARM=(.768,.427,.013)
OPAL=(.742,.817,.826)
outline=json.loads((Path(__file__).resolve().parents[1]/'src/geometry/idol.json').read_text())
MAST=outline['mast']
KEEL=outline['keel']
knots=[p[0] for p in outline['pennant'][:-1]]


def blade(g,point,dye,rays,radius,alpha=False):
    n=(3*rays,2*rays,max(10,rays//2))[g.lod]
    m=(14,8,5)[g.lod]
    g.patch(n,m,FIN if alpha else RAYS,point,dye,uv=lambda u,v:(rays*u/64,v))
    # Rays rise from the web and taper before the flexible rim.
    for j in (0,rays):
        u=j/rays
        stations=(9,6,4)[g.lod]
        path=[point(u,k/stations) for k in range(stations+1)]
        pitch=max(.001,(path[-1]-path[0]).length)
        if pitch<.006: continue
        def grain(p):
            v=min(1,(p-path[0]).length/pitch)
            return blend(dye(u,v),(.676,.592,.429),.004+.017*v)
        g.color=grain
        factor=radius*1.57
        g.tube(path,[factor*(1-.87*k/stations) for k in range(stations+1)],EDGE,
               6 if g.lod==0 else 4)


def median(g,body,drive,up):
    s=1 if up else -1
    rays=47 if up else 37
    def at(u,v):
        root,x,y=spline(MAST if up else KEEL,u)
        base=body.section(root)[0 if up else 1]-.012*s
        fold=sin(pi*u*rays)**2
        px=root+(x-root)*v-.011*sin(pi*v)*sin(pi*u)
        py=base+(y-base)*v-s*.0029*fold*v**4
        z=(.00081*fold+.0063*sin(7.11*u+.69*v))*v
        return Vector((px,py,z))
    def tint(u,v):
        x,y,_=at(u,v)
        fore,aft=bars(y)
        c=blend(BLACK,(.882,.641,.04),smooth(.002,-.006,x-aft))
        c=blend(c,(.846,.751,.132) if up else OPAL,smooth(-.004,.004,x-fore))
        if up:
            c=blend(c,OPAL,smooth(.025,.074,x)+smooth(.094,.036,u))
            c=blend(c,BLACK,smooth(.114,.169,x)*smooth(.319,.241,y))
            c=blend(c,OPAL,smooth(.197,.16,u)*smooth(.291,.322,y))
        else:
            c=blend(c,BLACK,smooth(.034,.073,x))
        c=blend(c,BLUE,smooth(.0071,.001,abs(x-aft-.014)))
        return blend(c,BLUE,smooth(.914,1.,v)*(.93 if not up or u>.219 else .03))
    def anchor(p):
        if not up or p.y<.262:
            return drive(p)
        f=smooth(.262,.339,p.y)
        if p.y>.34: return pennant_weights(p)
        factors={k:v*(1-f) for k,v in drive(p).items()}
        for k,v in pennant_weights(p).items():
            factors[k]=v*f
        return factors
    g.layer(anchor)
    blade(g,at,tint,rays,.00109)


def pennant_weights(p):
    x=knots
    for j in range(1,len(x)):
        if p.x>x[j]:
            f=smooth(x[j-1],x[j],p.x)
            return {19+j:1-f,20+j:f}
    return {27:1.}


def pennant(g,path):
    # Closed fluted ribbon narrows to a flexible thread. Width and
    # thickness both taper, including the face seen when banking.
    stations=[(i,x,y) for i,(x,y) in enumerate(path)]
    n=len(path)-1
    def pos(u,v):
        x,y=spline(stations,v*n)
        width=.0011+.0165*(1.-v)**2.69
        height=sin(u*2*pi)*width
        breadth=cos(u*2*pi)*(.00061+.0037*(1-v)**2)
        return Vector((x,y+height,breadth+.007*sin(v*9.)*v))
    def dye(u,v):
        return blend((.356,.622,.767),OPAL,.68+.194*cos(u*2*pi)+.126*sin(4.*pi*v))
    g.layer(pennant_weights)
    g.patch((14,9,6)[g.lod],(55,32,16)[g.lod],EDGE,pos,dye,seal=True)


def tail(g,drive):
    def point(u,v):
        r=2*u-1
        x=-.282+v*(-.126-.082*abs(r)**1.96+.012*smooth(.942,1.,abs(r)))
        y=(.043+v*(.084+.014*abs(r)))*r-.001+.009*v*r*r
        z=.00084*sin(u*19*pi)**2*v-.011*v*v*(1.-r*r)
        return Vector((x,y,z))
    def dye(u,v):
        taper=.984-.061*sin(u*pi)
        c=blend(BLACK,(.023,.022,.043),v)
        c=blend(c,OPAL,smooth(.021,.001,v))
        return blend(c,BLUE,smooth(taper-.037,taper+.03,v))
    g.layer(drive)
    blade(g,point,dye,19,.00119)


def paired(g,i,s):
    def at(u,v):
        arch=sin(pi*u)
        x=.136-.013*u-v*(.142+.035*arch-.041*u)
        y=-.064+.048*u+v*(.011+.13*u+.023*arch)
        z=s*(.06+.062*v+.024*sin(pi*v)+.00091*sin(18*pi*u)**2*v)
        return Vector((x,y,z))
    def hue(u,v):
        c=blend((.032,.045,.048),(.528,.561,.496),v)
        return blend(c,WARM,smooth(.32,.017,v)*smooth(.53,.09,u))
    g.layer(10+i)
    blade(g,at,hue,18,.00079,True)
    g.layer(10+i,(.92,.419,.003))
    g.tube([at(0,.042),at(.17,.009),at(.43,.038)],[.0034,.0056,.0017],EDGE,9)
    def low(u,v):
        x=.141-.044*u-v*(.083+.083*(1-u)**3)
        y=-.237-.023*u-v*(.103-.084*u)
        return Vector((x,y,s*(.016+v*(.051-.027*u))))
    g.layer(12+i)
    blade(g,low,lambda u,v:blend(BLACK,BLUE,smooth(.047,.003,u)),6,.00149)


def fins(g,body,drive,path):
    median(g,body,drive,True)
    median(g,body,drive,False)
    pennant(g,path)
    tail(g,drive)
    for i,s in enumerate((1,-1)):
        paired(g,i,s)
