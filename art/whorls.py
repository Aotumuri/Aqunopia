"""Reef-building foliose colonies with offset, fluted shelves."""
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


def leaf(g,rng,origin,angle,width,height,margin):
    n=160
    a,b,c,d,e=[rng.random()*TAU for _ in range(5)]
    tilt=rng.uniform(.06,.42)
    curl=rng.uniform(.19,.46)
    axis=Vector((sin(angle),0,cos(angle)))
    across=Vector((cos(angle),0,-sin(angle)))
    center=origin+width*axis*rng.uniform(.32,.59)
    sweep=rng.uniform(.57,.86)

    def ring(i,t,under):
        q=-i*TAU/n
        edge=.062*sin(6*q+a)+.043*sin(11*q+b)+.016*sin(17*q+c)+.009*cos(33*q+c)
        edge-=.104*max(0.,sin(7*q+e))**8*max(0.,cos(3*q+b))
        r=width*t*(.891+.173*cos(q)+edge)
        p=center+r*(axis*cos(q)+across*sin(q)*sweep)
        # Growth is greatest in the direction away from the parent shelf.
        flare=.79+.39*cos(q+d)+.22*sin(3*q+e)
        wave=.086*sin(5*q+1.42*t+a)+.033*cos(11*q-t+c)+.027*sin(15*q+t+d)
        pleat=.011*cos(36*q+.2*sin(t*9)+c)+.005*sin(54*q+e)
        rise=curl*flare*t*t+tilt*t*cos(q+b)+(wave*t+pleat)*t**1.85
        return p+Y*(width*rise+height-under*(.011+width*.087*(1-t)))

    rings=[(j/21,0.) for j in range(1,21)]+[(.996,.17),(1,.49),(.993,.86)]
    rings+=[(j/21,1.) for j in range(20,0,-1)]
    last=None
    for t,under in rings:
        pts=[ring(j,t,under) for j in range(n)]
        if t==1:
            margin.extend(pts)
        loop=g.points(pts)
        if last is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(last,loop,0)
        last=loop
    g.face(last,0)
    # Every plate grows out from the same accreting column.
    anchor=center+Y*(height-.019)
    g.tube([origin-Y*.063,origin+Y*height*.73,anchor],
           [.047,.046,.064],0,n=16)


def plates(seed):
    rng=Random(seed)
    g=Form()
    margin=[]
    g.revolve((0,0,0),Y,[(.15,-.112),(.188,-.013),(.117,.097),(.072,.222),(.053,.304)],0,n=22)
    for i in range(10):
        angle=2.39996*i+rng.uniform(-.22,.22)
        w=rng.uniform(.277,.395)*(1.-i*.039)
        origin=Vector((.047*cos(i),-.01,.041*sin(i)))
        leaf(g,rng,origin,angle,w,i*.038+rng.uniform(-.009,.021),margin)
    return g,coordinates(margin)


def texture(lod):
    n=(384,192,96)[lod]
    a,b,c,d=[field(n,i,119+i) for i in (8,27,81,n)]
    y,x=np.mgrid[0:n,0:n].astype('f')/n
    v=y*20+b*.52+a*1.77
    u=x*23+.5*np.floor(v+.5)+.49*c+2.1*a
    r=np.hypot(u-np.floor(u+.5),v-np.floor(v+.5))
    lip=np.exp(-138*(r-.257)**2)
    eye=np.exp(-46*r*r)
    height=.071*d+.076*c+.084*b+.079*lip-.137*eye
    k=.487+.123*b+.169*c+.103*d+.152*lip-.33*eye
    pigment=np.stack([k,k*.96+.061*lip,k*.92],axis=2)
    return surface('m0'+str(lod),image('t1'+str(lod),pigment,False),0,.682,
                   image('t2'+str(lod),normal_map(height,n/177)),.87)


def pigments(margin):
    def color(p,n,e):
        dist=margin.find(p)[2]
        lip=math.exp(-2760*dist*dist)
        angle=math.atan2(p.x,p.y)
        ridge=sin(71*angle+2.2*sin(p.x*23.4)+5.*sin(angle*4+p.z*2.8))
        band=sin(168*dist+.8*sin(p.y*21+p.x*31))
        scale=(.38+.61*e)*(.74+.153*n.z+.069*band+.067*ridge+.11*lip)
        shade=.5+.5*sin(p.x*14+p.z*8+sin(p.y*29))
        ivory=.59*lip
        return (scale*(.57+.18*shade+.26*lip),scale*(.057+.108*shade+ivory),
                scale*(.089+.047*shade+.74*ivory))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    form,margin=plates(611)
    obj=fuse(form,.00389)
    publish(obj,args[0],'whorls',texture,pigments(margin),[38500,10300,2230],4.5)
