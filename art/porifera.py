"""An excavated, folded bouquet with a common substrate and satellite growth."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form, TAU, Vector, Y, begin
from finish import field, image, normal_map, surface
from colony import coordinates, fuse, publish

sin,cos=math.sin,math.cos


def radial(a):
    return Vector((sin(a),0,cos(a)))


def path():
    # An uneven exterior, a thinner toroidal lip and a long taper down
    # into the cavity. Only the foot and the inside bottom are capped.
    for i in range(30):
        t=i/30
        yield t,.77+.27*sin(t*2.83)+.08*t,0
    for t,r,f in [(.989,.924,0),(.998,.90,.27),(1,.847,.5),(.993,.8,.73),(.969,.77,1)]:
        yield t,r,f
    for i in range(24):
        t=.94-.801*i/23
        yield t,.77*(1-.48*(1-t)**2),1
    yield .11,.21,1
    yield .096,.083,1


def tube(g,origin,h,r,theta,rng,rims,cores):
    n=56
    a,b,c,d=[rng.random()*TAU for _ in range(4)]
    lean=radial(theta)*h*rng.uniform(.159,.57)
    wind=radial(theta+.5*math.pi)
    oval=rng.uniform(.71,1.)
    tilt=rng.uniform(-.39,.49)
    droop=rng.uniform(.082,.22)
    # Canals and scars are tied to the same parameter space as the rim.
    def point(i,t,width,inner):
        angle=TAU*i/n
        ridge=.038*cos(13*angle+c+3.8*t)+.023*sin(7*angle+b-4.1*t)
        flutes=.06*sin(4*angle+a-1.5*t)+.046*sin(6*angle+d+1.6*t)
        bulge=.097*sin(9*t+c+2*angle)+.057*cos(17*t+3*angle+b)
        f=flutes+bulge+(1-inner*.71)*ridge
        axis=radial(angle)
        sleeve=axis+wind*(oval-1)*wind.dot(axis)
        ring=sleeve*r*width*(1+f)
        rim=sin(angle+d)*tilt+.117*sin(4*angle+b)+droop*sin(2*angle+a)
        rim-=.157*max(0.,sin(6*angle+2*b))**8
        stem=origin+lean*(.33*t+.67*t*t)+wind*(r*.49*(sin(5*t+c)-sin(c))*t)
        return stem+ring+Y*(h*t+r*rim*t**2)
    last=None
    for t,width,inner in path():
        pts=[point(i,t,width,inner) for i in range(n)]
        if t==1:
            rims.extend(pts)
        if inner==1:
            cores.append(sum(pts,Vector())/len(pts))
        loop=g.points(pts)
        if last is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(last,loop,0)
        last=loop
    g.face(last,0)


def bouquet(rng):
    g=Form()
    rims,cores=[],[]
    g.revolve((0,-.041,0),Y,[(.197,-.117),(.257,-.01),(.231,.079),(.124,.168)],0)
    # Conjoined basal axes and a few young tubes sheltered at the margin.
    tube(g,-Y*.063,.837,.103,.3,rng,rims,cores)
    for i,(h,r) in enumerate([(.93,.079),(.66,.109),(.831,.071),(.538,.081),(.72,.076),(.42,.084),(.34,.072)]):
        theta=TAU*i/7+rng.uniform(-.21,.21)
        p=radial(theta)*rng.uniform(.105,.195)-Y*rng.uniform(.057,.113)
        tube(g,p,h,r,theta,rng,rims,cores)
    for i in range(10):
        theta=TAU*i/10+.346
        p=radial(theta)*rng.uniform(.184,.226)-Y*.07
        tube(g,p,rng.uniform(.145,.321),rng.uniform(.027,.052),theta+.11,rng,rims,cores)
    return g,coordinates(rims),coordinates(cores)


def texture(lod):
    n=(512,256,128)[lod]
    a,b,c,d,e=[field(n,i,185+i) for i in (7,18,51,108,n)]
    sponge=.41*d+.24*b+.35*c
    cup=np.clip((sponge-.614)*5.,0.,1.)
    rim=np.exp(-230*(sponge-.638)**2)
    grain=(e-.5)*.097
    valleys=.7*a+.3*b
    relief=.38*valleys+.19*c+.109*d+grain-.391*cup+.084*rim
    value=.46+.39*valleys+.19*d+grain+.097*rim-.449*cup
    pigment=np.stack([value,value*.92+.077*c,value*.88+.044*d],axis=2)
    return surface('m0'+str(lod),image('t1'+str(lod),pigment,False),0,.74,
                   image('t2'+str(lod),normal_map(relief,n/202)),.94)


def pigments(rims,cores):
    def color(p,n,e):
        dist=rims.find(p)[2]
        lip=math.exp(-1966*dist*dist)
        bank=max(0.,min(1.,p.z*2.2+.1*sin(p.y*21+p.x*13)))
        k=(.29+.71*e)*(.436+.451*bank+.197*lip)
        warm=.5+.5*sin(14*p.x-8*p.y+3.44*p.z+1.78*cos(6*p.z-4*p.y))
        # Detect inward cavity walls by the local axis. Fade to the lip
        # instead of painting a hard outline around the opening.
        axis=cores.find(p)[0]
        inner=min(1.,max(0.,n.dot((axis-p).normalized())*2.-.32))
        k*=1.-.963*inner*(1.-math.exp(-dist*23))
        return k*(.748+.109*warm+.21*lip), k*(.118+.175*warm+.319*lip), k*(.021+.041*warm+.192*lip)
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    form,rims,cores=bouquet(Random(127))
    obj=fuse(form,.0037)
    publish(obj,args[0],'sponge',texture,pigments(rims,cores),[42600,11800,2950],3.8)
