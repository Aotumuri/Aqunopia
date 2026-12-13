"""An upright bush of short, warty branches. Y-up, in metres before export."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Vector, Y, TAU, basis, begin
from colony import coordinates, fuse, publish
from corallites import tissue

sin,cos=math.sin,math.cos


def horizontal(angle,length=1):
    return Vector((length*cos(angle),0,length*sin(angle)))


def knot(g,p,d,r,h):
    # Rounded verruca with a blunt apex and a broad living shoulder.
    g.revolve(p,d,[(.82*r,-.84*r),(1.01*r,.09*h),(.934*r,.56*h),
                  (.745*r,.811*h),(.459*r,.965*h),(.17*r,h)],0,n=9)


def shoot(g,rng,p,q,w,tops,lips):
    u=rng.uniform
    main=(q-p).normalized()
    d=(main*.52+Y*.48).normalized()
    length=(q-p).length
    axis=q-d*length*.48
    v1,v2=basis(d)
    fat=u(.893,1.217)*w
    g.tube([p,p.lerp(axis,.61),axis,axis.lerp(q,.56),q,
            q+d*.52*fat,q+d*.82*fat,q+d*.97*fat],
           [1.22*w,w,.93*fat,1.136*fat,fat,.816*fat,.523*fat,.229*fat],0,n=17)
    tops.append(q+d*fat)
    a=u(0,TAU)
    for j in range(int(u(21,36))):
        a+=u(2.15,2.64)
        lateral=v1*cos(a)+v2*sin(a)
        t=j/35
        along=(.38-1.35*t)*min(.061,length*.674)
        center=q+d*along
        if along>fat*.51:
            along=fat*u(.42,.74)
            center=q+d*along
        face=(lateral+d*u(.007,.58)).normalized()
        anchor=center+lateral*fat*(.647 if along>fat*.36 else .839)
        r=u(.00323,.00752)
        h=r*u(1.19,2.143)
        knot(g,anchor,face,r,h)
        lips.append(anchor+face*h)
    for j in range(4):
        a+=1.563
        direction=(d+v1*cos(a)*.36+v2*sin(a)*.36).normalized()
        p=q+d*.61*fat+(v1*cos(a)+v2*sin(a))*.412*fat
        r=u(.003,.0068)
        knot(g,p,direction,r,1.73*r)
        lips.append(p+direction*1.73*r)


def thicket(seed):
    rng=Random(seed)
    u=rng.uniform
    g,tops,lips=Form(),[],[]
    g.revolve((0,0,0),Y,[(.073,-.062),(.093,-.024),(.086,.01),(.061,.033),(.042,.049)],0)
    for i in range(13):
        a=2.398*i+u(-.25,.25)
        radius=math.sqrt((i+.382)/13)*u(.141,.17)
        reach=horizontal(a,radius)
        high=.193-radius*radius*2.08+u(-.024,.028)
        head=reach+Y*high
        p=reach*.21-Y*u(.012,.031)
        elbow=reach*.679+Y*(high*u(.414,.551))
        shoulder=elbow.lerp(head,.449)
        r=u(.017,.024)
        g.tube([p,p.lerp(elbow,.5),elbow,shoulder],
               [1.74*r,1.52*r,r*1.105,r],0,n=16)
        count=rng.choice((3,4,5,6))
        for j in range(count):
            turn=a+TAU*j/count+u(-.34,.34)
            limb=horizontal(turn,u(.026,.049))
            end=head+limb+Y*(u(-.019,.023)-.476*limb.dot(reach.normalized()))
            start=shoulder.lerp(elbow,u(0.,.55))
            shoot(g,rng,start,end,u(.0102,.0184),tops,lips)
        if i%3:
            shoot(g,rng,elbow,head+Y*.018,u(.014,.024),tops,lips)
    print('LOD shooting axes',len(tops),'verrucae',len(lips),flush=True)
    return g,coordinates(tops),coordinates(lips)


def pigments(tips,lips):
    def color(p,n,e):
        high=max(0,min(1,(p.z-.026)*7.37))
        young=math.exp(-1438*tips.find(p)[2]**2)
        wart=math.exp(-14482*lips.find(p)[2]**2)
        band=sin(56*p.x+83*p.z+1.17*sin(p.y*68))*.043
        k=(.096+.942*e**.716)*(.37+.686*high+band)
        flush=min(1,.909*wart+.237*young+.052*high)
        # Thin living tissue over pale, porous limestone. Around the foot
        # the oldest branches have patchy cover and a dark algal film.
        dapples=.37*sin(p.x*331+sin(p.y*264))+sin(p.z*168+p.y*122)*.279
        fade=max(0,min(1,(.114-p.z)*10.64+dapples*.28-.23*wart))
        living=(.276+.696*flush**1.24,.128+.47*flush**1.73,.047+.491*flush**2.1)
        silt=(.268+.154*dapples,.196+.187*dapples,.107+.091*dapples)
        return tuple(k*((1-fade)*a+fade*b) for a,b in zip(living,silt))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    g,tops,lips=thicket(648)
    obj=fuse(g,.00141)
    publish(obj,args[0],'verrucosa',tissue,pigments(tops,lips),[59800,9630,1510],21.65)
