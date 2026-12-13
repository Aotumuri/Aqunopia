"""Woven and branching kelp haptera clasping the local rock."""
import math
import random
from mathutils.noise import noise
from form import basis, Vector, Y, TAU
from anatomy import smooth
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


def weave(g,path,width,tip,n,phase):
    # A flattened, slightly lobed strap spreads out over the stone.
    # Preserve lateral orientation through the descent to each pad.
    lateral=None
    count=len(path)-1
    last=None
    for j,p in enumerate(path):
        t=j/count
        forward=path[min(count,j+1)]-path[max(0,j-1)]
        guide=lateral if lateral is not None else Y.cross(forward)
        lateral,vertical=basis(forward,guide)
        flare=1.+.836*math.exp(-((t-.846)*7.1)**2)
        radius=(width*(1.-.68*t)+tip*t)*flare
        radius*=1.+.142*math.sin(13.9*t+phase)+.059*math.cos(18.5*t)
        if j==count:
            radius*=.26
        thin=.913-.548*smooth(.1,.93,t)
        loop=[]
        for i in range(n):
            a=i*TAU/n
            k=1.+.091*math.cos(2.*a+2.*t+phase)+.063*math.sin(3.*a+t*7.)
            q=lateral*math.cos(a)+vertical*(thin*math.sin(a))
            idx,=g.points([p+q*(radius*k)])
            loop.append(idx)
        if last is None:
            g.face(tuple(reversed(loop)),AXIS)
        else:
            g.stitch(last,loop,AXIS,True)
        last=loop
    g.face(last,AXIS)


def cord(rock,start,end,bend,height,phase,ticks):
    q,_=rock.contact(start)
    free=start.y-q.y
    side=(end-start).cross(Y).normalized()
    points=[]
    for i in range(ticks+1):
        t=i/ticks
        arch=math.sin(t*math.pi)
        drift=bend*(arch+.462*math.sin(7.143*t+phase)*arch)
        p=start.lerp(end,t**1.13)+side*drift
        hit,_=rock.contact(p)
        clearance=free*(1.-smooth(.037,.948,t))
        lift=arch*height*(1.+.216*math.sin(9.4*t+phase))
        touch=smooth(.654,.997,t)*.009
        points.append(hit+Y*(clearance+lift-touch))
    points[0]=start
    for _ in range(2):
        points=[start]+[(a+b*2.+c)*.25 for a,b,c in zip(points,points[1:],points[2:])]+[points[-1]]
    return points


def root(g,rock,slot):
    rng=random.Random(7041+slot)
    a=slot*2.399963+rng.uniform(-.26,.31)
    bud=radial(a)*rng.uniform(.004,.017)
    bud.y=rng.uniform(.188,.252)
    # Older layered tissue piles on the upslope shoulder. The youngest
    # exposed fans spread further into the open on the other side.
    distance=rng.uniform(.091,.269)+.056*math.cos(a-.46)
    distance=max(distance,.107)
    end=radial(a)*distance
    age=rng.uniform(.786,1.11)
    bend=rng.uniform(-.094,.091)+.021*math.sin(a*3.)
    phase=rng.uniform(0.,TAU)
    head=rng.uniform(.022,.078)
    stem=cord(rock,bud,end,bend,head,phase,29)
    girth=age*rng.uniform(.0131,.0232)
    weave(g,stem,girth,.00277,10,phase)
    for j in range(3):
        rng=random.Random(30304+slot*4+j)
        start=along(stem,.216+.206*j+rng.random()*.103)
        direction=1. if j%2 else -1.
        angle=a+direction*rng.uniform(.142,.694)
        radius=min(.361,distance*rng.uniform(.86,1.04)+rng.uniform(.011,.082))
        tip=radial(angle)*radius
        lift=rng.uniform(.013,.049)
        arc=-.037*direction-.016*math.sin(a*7.)
        child=cord(rock,start,tip,arc,lift,phase,16)
        weave(g,child,rng.uniform(.00684,.01246),.00251,8,phase)
        for t in (.384,.671):
            fork=angle+rng.uniform(.128,.351)*(1 if t<.5 else -1)
            q=radial(fork)*min(.373,radius+rng.uniform(-.037,.018))
            foot=cord(rock,along(child,t),q,.013*direction,.0113,phase,10)
            weave(g,foot,.0053,.00211,6,phase)


def clasp(g,rock):
    # The moving stalks begin inside the neck at 0.243. Carry
    # their load down a fluted collar into the rock.
    def collar(u,v):
        a=TAU*u
        r=.017+.051*(1.-v)**1.42
        r*=1.+.17*math.sin(a*7.-v*1.41)+.083*math.sin(a*11.+v*3.)
        return radial(-a)*r+Y*(.103+.165*v)
    g.patch(41,13,AXIS,collar,seal=True)
    for i in range(26):
        root(g,rock,i)
