"""Small encrusting animals settling on the rock and on older tissue."""
import math
import random
from form import Y, TAU, basis
from bladder import radial


def shell(g,slot,p,axis,radius,rng):
    # A tilted cone of six uneven plates around a recessed aperture.
    u,v=basis(axis,radial(rng.random()*TAU))
    h=rng.uniform(.617,1.263)
    skew=rng.uniform(-.263,.243)
    aspect=rng.uniform(.674,1.)
    shade=rng.uniform(.513,1.)
    profile=[
        (-.57,.817,.092),(.113,1.,.314),(.573,.864,.571),
        (1.,.586,1.),(.923,.39,.731),(.627,.329,.041)]
    if g.lod:
        profile=[profile[k] for k in (0,1,3,5)]
    n=6 if g.lod else 18
    last=None
    for z,r,tint in profile:
        loop=[]
        for i in range(n):
            a=TAU*i/n
            plate=math.sin(3.*a+.96)*.091+math.cos(2.*a)*.048
            seam=.121*math.cos(6.*a+.41)
            lift=z*h+max(0.,z)*(plate+seam)*.636
            width=r*(1.-seam+plate)
            q=axis*lift+u*(skew*z+width*math.cos(a))+v*(width*math.sin(a)*aspect)
            k,=g.points([p+q*radius])
            g.uv[k]=(.337+.076*math.cos(a)+.036*p.x,.047+.015*lift+.011*math.sin(a))
            c=tint*shade*(1.-seam)
            g.tint[k]=(c,.974*c,.872*c)
            loop.append(k)
        if last is None:
            g.face(list(reversed(loop)),slot)
        else:
            g.stitch(last,loop,slot,z<.99)
        last=loop
    g.face(last,slot)


def settle(g,bearing,slot):
    if g.lod==2:
        return
    for j in range(11):
        rng=random.Random(9090+j)
        a=rng.uniform(0.,TAU)
        anchor=radial(a)*rng.uniform(.121,.371)
        count=rng.randint(2,7)
        dominant=rng.uniform(.011,.022)
        for i in range(count if not g.lod else min(2,count)):
            child=random.Random(4133+11*j+i)
            r=dominant*(child.uniform(.276,.812) if i else 1.)
            offset=radial(a+2.4*i)*(dominant*1.82*math.sqrt(i))
            p,n=bearing.contact(anchor+offset)
            shell(g,slot,p,n.lerp(Y,.194).normalized(),r,child)
