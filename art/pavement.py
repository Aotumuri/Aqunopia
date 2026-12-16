"""Remnant ledges exposed along the bedding plane. Y-up, in metres."""
from pathlib import Path
from random import Random
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from mathutils import Vector
from form import Form, Y, begin
from colony import fuse, publish
from apron import coral, curl, mineral, ray, remains


def shelf(g,seed,rng):
    u=rng.uniform
    # A solid central root reaches under the sand on both sides.
    long=seed==812
    plate=seed==491
    half=.344 if long else .286
    breadth=.132 if long else .191
    sweep=u(-.16,.16)
    axis=math.pi*.5+sweep
    along=ray(axis)
    normal=ray(axis-math.pi*.5)
    coral(g,-.141*Y,(half,.166,breadth),axis,seed,.713,48)
    n=7 if long else 10
    for i in range(n):
        t=i/(n-1)*2-1
        left=normal*(u(-.86,.86)*breadth*(1-.38*t*t))
        c=along*(.937*t*half)+left
        r=u(.094,.174)
        dip=u(-.421,.38)
        angle=axis+dip+(1.17 if i%3==0 else 0.)
        width=r*u(.618,.913)
        cover=u(.021,.063)
        coral(g,c-.072*Y,(r,.072+cover,width),angle,seed,1.183,23)
        if plate or i%3==2:
            # Bedding seams stop and restart where the next stratum
            # resisted dissolution. A younger lip grows past the break.
            for j in range(rng.randint(2,4)):
                crown=c+ray(angle)*u(-.046,.046)+Y*(cover-.029+.013*j)
                coral(g,crown,(r*.932,u(.013,.029),width),angle-.13,seed,.959,16)
        for j in range(rng.randint(3,7)):
            a=u(0,math.tau)
            q=c+ray(a)*u(.012,.079)+Y*cover*.763
            k=u(.021,.078)
            h=k*(u(.284,.588) if plate else u(.506,.911))
            coral(g,q,(k,h,.727*k),a,seed,1.14,12)
        if not plate and (i%2 or seed==237):
            a=axis+u(-1.41,1.41)+(math.pi if i>n*.5 else 0.)
            remains(g,rng,a,c+Y*(cover+.012),u(.067,.157))


def fossils(g,seed):
    # Broken hollow stems on an older surface. The buried ends extend
    # through the mineral bed. Each exit follows its own local axis.
    rng=Random(seed+293)
    u=rng.uniform
    for i in range(rng.randint(3,7)):
        p=Vector((u(-.071,.071),u(.012,.051),u(-.218,.218)))
        a=u(0,math.tau)
        bank=ray(a)
        across=ray(a+math.pi*.5)
        for j in range(rng.randint(3,8)):
            foot=p+bank*u(-.037,.044)+across*u(-.044,.047)
            axis=(Y+bank*u(.037,.724)+across*u(-.496,.427)).normalized()
            r=u(.011,.034)
            top=u(.029,.067)
            bottom=foot-Y*.077
            g.tube([bottom,foot,foot+axis*(top-.018)],[r*1.49,r*1.09,r*.978],0,10)
            if r>.018:
                g.ring(foot+axis*(top-.015),axis,r,r*u(.34,.597),.043,0,16,.003)
            else:
                g.tube([foot,foot+axis*top],[r*1.013,r*.471],0,8)


def strand(seed):
    g=Form()
    shelf(g,seed,Random(seed))
    if seed!=491:
        fossils(g,seed)
    return g


def limestone(p,n,exposure):
    s=curl(p*13.516)
    t=curl(p*49.184)
    v=max(0.,min(1.,.221+.553*n.z+.392*s+.241*t))
    shade=(.138+.949*exposure**.943)*(.752+.324*s+.114*t+.198*curl(p*103.))
    old=(.331,.282,.177)
    fresh=(.871,.762,.573)
    return tuple(shade*(a+v*(b-a)) for a,b in zip(old,fresh))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for seed in [int(a) for a in args[1:]] or [491,812,237]:
        begin()
        obj=fuse(strand(seed),.00317)
        rock=mineral(0)
        print('LOD variant',seed,flush=True)
        publish(obj,args[0],'shoal-'+str(seed),lambda _:rock,limestone,
                [21840,3840,720],1.,unwrap=lambda mesh,scale:None)
