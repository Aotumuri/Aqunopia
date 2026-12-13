"""Woven and branching kelp haptera clasping the local rock."""
import math
import random
from mathutils.noise import noise
from form import Vector, Y, TAU
from anatomy import blend, smooth
from bladder import radial, along, AXIS


def crest(u,v):
    a=u*TAU
    h=math.sin(math.pi*(v-.5))
    radius=math.cos((v-.5)*3.096)**.768
    radius*=.451+.028*math.sin(4*a+.53)+.017*math.cos(7*a+v*2.56)
    p=Vector((radius*math.cos(a),.172*h-.011,-.898*radius*math.sin(a)))
    p.y+=.021*math.sin(a*6.+v*4.7)*math.sin(math.pi*v)
    # Relieve the crown without moving its buried centre. A shared
    # field positions the attachment tips on the same uplift.
    q=p*8.13
    wave=noise(q,noise_basis='PERLIN_NEW')+.43*noise(q*2.21,noise_basis='PERLIN_NEW')
    edge=math.sin(math.pi*v)
    p.x*=1.+.243*wave*edge
    p.z*=1.+.152*wave*edge
    p.y+=.038*wave*edge
    return p


def settle(theta,v):
    return crest(-theta/TAU,v)-Y*.022


def weave(g,path,base,tip,tone,sides):
    # Map each root at close to constant scale along its length.
    # The underside and the tissue caught under younger roots are darker.
    def pigment(p):
        k=.424+.526*smooth(.076,.239,p.y)
        return tuple(a*k for a in tone)
    g.layer(0,pigment)
    first=len(g.verts)
    n=len(path)
    radii=[base+(tip-base)*(j/(n-1))**.79 for j in range(n)]
    g.tube(path,radii,AXIS,n=sides)
    length=0.
    for j in range(n):
        if j: length+=(path[j]-path[j-1]).length
        for i in range(sides):
            g.uv[first+j*sides+i]=(.5-.47*math.cos(i*TAU/sides),length*13.1)


def cord(start,tip,side,bend,height,wave,ticks):
    def at(t):
        arch=math.sin(t*math.pi)
        p=start.lerp(tip,t**1.21)
        p+=side*(bend*arch+wave*math.sin(12.7*t+7.2*height)*arch)
        p+=side.cross(Y)*(math.sin(19.11*t)*arch*wave*.51)
        p.y+=height*arch*.925+.618*wave*math.sin(18.53*t)*arch
        # Settle on the surface near the distal turn instead of
        # aiming every tip directly towards a central point.
        p.y-=.008*smooth(.46,.867,t)*(1.-smooth(.86,1.,t))
        return p
    return [at(i/ticks) for i in range(ticks+1)]


def root(g,slot):
    rng=random.Random(7041+slot)
    a=slot*2.399963+rng.uniform(-.17,.21)
    side=radial(a+math.pi*.5)
    bud=radial(a)*rng.uniform(.004,.018)
    bud.y=rng.uniform(.187,.254)
    v=rng.uniform(.686,.941)
    end=settle(a,v)
    shade=rng.uniform(.12,.97)
    tone=blend((.198,.087,.033),(.894,.933,.709),shade)
    bend=rng.uniform(-.089,.077)+.026*math.sin(a*3.)
    rise=rng.uniform(.019,.075)
    main=cord(bud,end,side,bend,rise,rng.uniform(.015,.033),(23,12,6)[g.lod])
    radius=rng.uniform(.0061,.0103)*(1.+g.lod*.27)
    weave(g,main,radius,.00386,tone,(8,6,4)[g.lod])
    if g.lod>1: return
    for j in range(4):
        rng=random.Random(30304+slot*4+j)
        start=along(main,.243+.153*j+rng.random()*.091)
        direction=1. if j%2 else -1.
        angle=a+direction*rng.uniform(.136,.48)
        r=v+rng.uniform(-.058,.051)
        tip=settle(angle,r)
        child=cord(start,tip,side,-.029*direction,.023,.0163,(12,6)[g.lod])
        color=blend(tone,(1.,.863,.524),rng.random()*.67)
        if not g.lod or not j%2:
            weave(g,child,.00546,.0023,color,6 if not g.lod else 4)
        if g.lod: continue
        for t in (.38,.66):
            start=along(child,t)
            q=settle(angle+rng.uniform(-.248,.206),r+rng.uniform(-.012,.034))
            fork=cord(start,q,side,.013*direction,.016,.0093,8)
            weave(g,fork,.00273,.00119,color,4)


def clasp(g):
    # The moving stalks begin inside the neck at 0.243. Carry
    # their load down a fluted collar into the rock.
    def collar(u,v):
        a=TAU*u
        r=.017+.051*(1.-v)**1.42
        r*=1.+.17*math.sin(a*7.-v*1.41)+.083*math.sin(a*11.+v*3.)
        return radial(-a)*r+Y*(.103+.165*v)
    def hue(u,v):
        return blend((.17,.082,.029),(.669,.493,.222),v)
    g.patch((41,21,11)[g.lod],(13,8,4)[g.lod],AXIS,collar,hue,seal=True)
    for i in range(36 if g.lod!=2 else 19):
        root(g,i)
