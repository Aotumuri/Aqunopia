"""Relict coral framework under living colonies. Author in Y-up metres."""
from pathlib import Path
from random import Random
import sys
import math
sys.path.insert(0,str(Path(__file__).resolve().parent))

from mathutils import Vector
from mathutils.noise import noise
from form import Form, TAU, Y, begin
from colony import fuse, publish
from finish import surface


def curl(p):
    return noise(p,noise_basis='PERLIN_NEW')


def ray(a):
    return Vector((math.cos(a),0,-math.sin(a)))


def coral(g,p,radii,angle,seed,rough,steps):
    # Erode the bedding horizontally through the lobe. The axis of
    # the parting is shared with its neighbours, independent of slope.
    x,y,z=radii
    u=ray(angle)
    v=ray(angle+math.pi*.5)
    previous=None
    n=steps*2
    for i in range(steps+1):
        t=(i/steps-.5)*3.124
        reach=math.cos(t)**.851
        points=[]
        for j in range(n):
            a=TAU*j/n
            radial=(u*(x*math.cos(a))+v*(z*math.sin(a)))*reach
            q=p+radial+Y*(y*math.sin(t))
            block=curl(q*8.37)
            chip=curl(q*29.4)
            phase=42*q.y+6*q.x+7*q.z+1.71*block+seed
            split=math.exp(-8*(math.sin(phase)+.163*chip)**2)
            curve=.119*math.cos(3*a+seed)+.111*math.sin(6*a+phase*.43)
            wave=.378*block+.187*chip+.089*curl(q*71.61)
            d=1+rough*(wave+curve-.196*split)
            h=.311*wave-.083*split+.054*math.cos(phase)
            points.append(p+radial*d+Y*(y*(math.sin(t)+rough*h)))
        loop=g.points(points)
        if previous is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(previous,loop,0)
        previous=loop
    g.face(previous,0)


def remains(g,rng,a,p,reach):
    u=rng.uniform
    # An older fragment breaks across the basal growth. Its radial
    # buds stop short of the new colony. Some ridges retain broken tips.
    arm=ray(a)
    side=ray(a+math.pi*.5)
    start=p-Y*.041
    mid=p+arm*reach*.38+side*u(-.041,.041)
    end=p+arm*reach+Y*u(-.075,.017)
    width=u(.016,.038)
    path=[start,mid,mid.lerp(end,.69)+side*u(-.013,.013),end]
    g.tube(path,[width*.854,width,width*.79,width*.477],0,12)
    for i in range(rng.randint(2,6)):
        q=mid.lerp(end,u(.02,.851))
        head=q+arm*u(.007,.046)+side*u(-.061,.061)+Y*u(.008,.053)
        k=u(.21,.56)*width
        g.tube([q,q.lerp(head,.771)+side*u(-.009,.009),head],[1.24*k,k,.774*k],0,9)


def matrix(g,seed):
    # Re-occupy some of the broken shelves. Thin overlapping crusts
    # retain only the roots of older, tightly packed daughter branches.
    rng=Random(seed+1076)
    u=rng.uniform
    for i in range(rng.randint(11,21)):
        a=TAU*i/17+u(-.49,.49)
        x,z=ray(a),ray(a+math.pi*.5)
        p=x*u(.139,.257)+Y*u(-.132,-.069)
        r=u(.047,.111)
        step=x*r*.324+z*u(-.038,.107)
        dip=Y*u(.002,.027)+step
        plates=rng.randint(2,5)
        for j in range(plates):
            q=p+dip*(j/plates)
            t=a+u(-.546,.132)
            coral(g,q,(r*u(.89,1.217),u(.013,.031),r*.765),t,seed,1.13,11)
            p+=Y*u(.008,.027)
        # Stop at the old break rather than growing new parallel rods.
        n=rng.randint(5,21)
        for j in range(n):
            q=p+step*.58+z*u(-.76,.76)*r+x*u(-.36,.64)*r
            height=u(.016,.039)+.022*math.sin(j*4.796)**2
            out=Y*height+x*u(.012,.033)+z*u(-.014,.011)
            base=q-Y*.041
            width=u(.007,.019)
            tip=q+out
            lip=out.normalized()*width
            g.tube([base,q,tip-lip*.5,tip,tip+.27*lip],
                   [width*1.07,width,width*.777,width*.904,width*.621],0,8)
            if j%3==0:
                off=z*u(-.022,.024)
                g.tube([q,q+out*.32+off*.684,q+.762*out+off],
                       [width,width*.753,width*.526],0,7)


def reef(seed):
    g=Form()
    rng=Random(seed)
    u=rng.uniform
    angle=u(0,TAU)
    # Uninterrupted buried core and the intersection of several old
    # heads. The central hold remains continuous beneath the tissue.
    coral(g,Vector((0,-.239,0)),(.292,.26,.283),angle,seed,.627,57)
    coral(g,Vector((0,-.057,0)),(.196,.096,.168),angle+1.32,seed,.449,29)
    n=8 if seed==523 else 6 if seed==714 else 12
    for j in range(n):
        a=angle+TAU*j/n+u(-.231,.324)
        along=ray(a)
        depth=u(.092,.149)
        mass=u(.095,.166)
        foot=along*u(.129,.242)-Y*depth
        flat=seed==821 or j%3==1
        size=(mass,depth*u(.83,1.14),u(.086,.154))
        coral(g,foot,size,a+u(-.899,.833),seed,1.193,31)
        for i in range(rng.randint(2,5)):
            b=a+u(-.511,.525)
            c=foot+ray(b)*u(.018,.085)+Y*depth*u(.14,.614)
            r=u(.046,.128)
            w=u(.034,.062) if flat else u(.043,.074)
            coral(g,c,(r,w,.742*r),b+.365,seed,1.197,17)
        if flat:
            p=foot+along*.057+Y*depth*.252
            coral(g,p,(.143,.041,.097),a-.33,seed,.773,19)
        for k in range(rng.randint(1,4)):
            b=a+u(-.591,.652)
            p=ray(b)*u(.103,.188)+Y*u(-.083,-.034)
            remains(g,rng,b+u(-.847,.569),p,u(.109,.224))
    matrix(g,seed)
    return g


def stain(p,n,exposure):
    a=curl(p*11.143)
    b=curl(p*29.58)
    mottled=.787+.22*a+.179*b+.137*curl(p*67.)
    chalk=max(0.,min(1.,.381+.556*n.z+.326*a+.198*b))
    # Keep the sandy flats pale and the shelter visibly occluded.
    warm=(.411,.242,.211)
    shell=(.726,.673,.517)
    k=(.186+.934*exposure**.728)*mottled
    return tuple(k*(x+(y-x)*chalk) for x,y in zip(warm,shell))


def mineral(_lod):
    return surface('m77',(1.,1.,1.),.021,.746)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for seed in [int(a) for a in args[1:]] or [523,714,821]:
        begin()
        obj=fuse(reef(seed),.00321)
        rock=mineral(0)
        print('LOD variant',seed,flush=True)
        publish(obj,args[0],'reef-'+str(seed),lambda _:rock,stain,
                [42320,6800,1000],1.,unwrap=lambda mesh,scale:None)
