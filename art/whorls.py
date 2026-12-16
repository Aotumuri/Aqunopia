"""Tapered foliose growth from a common, eroded skeleton."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from scrolls import layout
from form import Form, TAU, Vector, Y, begin
from colony import coordinates, fuse, publish
from lamella import Fans
from reticulum import tissue

sin,cos=math.sin,math.cos


def leaf(g,origin,row,margin,projection):
    n=243
    angle,width,height,a,b,c,d,e,tilt,curl,reach,sweep=row
    axis=Vector((sin(angle),0,cos(angle)))
    across=Vector((cos(angle),0,-sin(angle)))
    center=origin+width*axis*reach
    projection.plates.append((center.x,center.z,width,axis.x,axis.z,sweep))
    tag=len(projection.plates)

    def ring(i,t,under):
        q=-i*TAU/n
        arm=sin(4*q+b)+.52*sin(2*q+e)
        bite=.092*max(0.,sin(5*q+e))**14*max(0.,cos(3*q+b))
        fold=.051*sin(6*q+.83*arm+a)+.037*sin(11*q+b)+.014*sin(19*q+c)
        edge=fold+.008*cos(33*q+c)+.004*sin(77*q+e)+.0019*sin(95*q+b)-bite
        r=width*t*(.891+.173*cos(q)+edge)
        p=center+r*(axis*cos(q)+across*sin(q)*sweep)
        flare=.84+.426*cos(q+d)+.198*sin(3*q+e)
        wave=.048*sin(5*q+1.42*t+a)+.026*cos(11*q-t+c)+.017*sin(15*q+t+d)
        pleat=.008*cos(36*q+.52*sin(t*9)+c)+.004*sin(63*q+e)
        ridge=.0039*cos(94*q+.27*sin(t*16)+d)*t**3
        rise=curl*flare*t*t+tilt*t*cos(q+b)+(wave*t+pleat)*t**1.85+ridge
        # The rear of each shelf runs into older growth instead of
        # forming a second free lip inside the adjacent bowl.
        back=max(0.,-cos(q))**2*t*t
        rise-=back*(.209+.43*curl)
        lobes=max(0.,sin(9*q+b+2*t+.37*sin(26*q)))**6
        rise+=.056*lobes*math.exp(-65*(t-.784)**2)
        ribs=.011*max(0,sin(9*q+b+1.26*t))**4
        distance=math.hypot(p.x,p.z)
        throat=max(0,1-distance/.234)**1.56
        gauge=.0098+.0017*sin(7*q+b)+width*(.141+ribs)*(1-t)**1.52
        gauge+=width*.073*back+throat*(.084+.022*sin(7*q+b+3*t))
        return p+Y*(width*rise+height-under*gauge)

    rings=[(j/25,0.) for j in range(1,25)]+[(.994,.119),(1,.46),(.994,.886)]
    rings+=[(j/25,1.) for j in range(24,0,-1)]
    last=None
    for t,under in rings:
        pts=[ring(j,t,under) for j in range(n)]
        if t==1:
            margin.extend(p for i,p in enumerate(pts) if cos(i*TAU/n)>-.427)
        loop=g.points(pts)
        if last is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(last,loop,0)
        last=loop
        projection.tag(g,tag if under<=.49 else -tag)
    g.face(last,0)
    projection.tag(g,0)


def skeleton(g):
    # Flutes grow together below the youngest shelf. The top tapers into
    # its thicker inner tissue without exiting through the exposed face.
    last=None
    for r,h in [(.117,-.112),(.159,-.02),(.136,.051),(.108,.12),(.081,.221),
                (.067,.268),(.057,.303),(.029,.321),(.014,.326)]:
        def petal(i):
            q=i*TAU/114
            radial=cos(6*q+.573*sin(q*4+7*h)+h*4.2)+.74*sin(9*q+4.1*h)
            rad=r*(1+.143*radial+.055*sin(24*q+6*h)+.052*cos(11*q-7*h))
            return Vector((cos(q)*rad+.038*h,h,-sin(q)*rad+.055*h))
        loop=g.points(petal(i) for i in range(114))
        if last is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(last,loop,0)
        last=loop
    g.face(last,0)


def plates(wide):
    g=Form()
    fans=Fans()
    skeleton(g)
    fans.tag(g,0)
    margin=[]
    for i,row in enumerate(layout(wide)):
        origin=Vector((.047*cos(i),-.01,.041*sin(i)))
        leaf(g,origin,row,margin,fans)
    return g,coordinates(margin),fans.build(g)


def pigments(margin,fans):
    def color(p,n,e):
        dist=margin.find(p)[2]
        remote=min(1.,max(0.,(math.hypot(p.x,p.y)-.068)/.127))
        lip=math.exp(-8340*dist*dist)*remote*min(1.,.257+e)
        line=sin(231*dist+2.22*sin(p.y*43+p.x*31))
        flow=sin(49*p.x+23*p.z+1.82*sin(p.y*37)+.73*sin(p.z*61))
        rind=sin(p.x*189+p.z*171+2.3*sin(p.y*83))
        k=(.069+1.0*e**1.11)*(.79+.112*n.z+.067*line+.091*flow+.103*rind)
        shade=.5+.5*sin(p.x*16+p.z*12+sin(p.y*29))
        f=.126*flow+.167*rind
        living=(.346+.191*shade+.353*lip,.122+.103*shade+.397*lip,.081+.074*shade+.361*lip)
        old=(.239+.143*flow,.174+.113*shade+.217*f,.133+.109*rind)
        base=fans.leaf(p)
        active=1. if base>0 else (.331 if base<0 else .459+.23*n.z)
        active=min(1,max(0,active+.26*lip+.27*f-.24*max(0,.57-e)))
        return tuple(k*((1-active)*a+active*b) for a,b in zip(old,living))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    if args[1:] not in ([],['wide']):
        raise ValueError('Supply a destination and optionally wide')
    form,margin,fans=plates(len(args)>1)
    obj=fuse(form,.00316)
    publish(obj,args[0],'whorls',tissue,pigments(margin,fans),[70124,13500,2700],8.1,
            unwrap=fans.unwrap,tangents=False)
