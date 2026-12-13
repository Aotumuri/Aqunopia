"""A periodic triplet of frozen layers for directional transmission."""
import sys
import math
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from finish import field

N=1024
rng=np.random.default_rng(1614713)
u=rng.uniform


def window(x,y,r):
    d=math.ceil(r+.51)
    ix,iy=round(x),round(y)
    dx=np.arange(-d,d+1,dtype=np.float32)
    return dx+ix-x,(dx+iy-y)[:,None],np.ix_((iy+dx.astype(int))%N,(ix+dx.astype(int))%N)


def chip(layer,x,y,length,width,angle,glow):
    dx,dy,key=window(x,y,max(length,width)*1.08)
    co,si=math.cos(angle),math.sin(angle)
    s=(dx*co+dy*si)/length
    t=(dy*co-dx*si)/width
    side=np.maximum(abs(s),abs(t))
    corner=abs(s)+abs(t)*.58
    extent=np.maximum(side,corner-.173)
    spread=.171+.96/width
    alpha=np.clip((1.-extent)/spread+.27,0.,1.)
    scale=glow*(1.-.15*s-.16*t)
    bevel=np.maximum(0.,1.-abs(extent-.91)/spread)
    change=scale*alpha+bevel*(.093*(s+.59*t)+.51*glow)
    layer[key]+=change


def cluster(layer,bank,n):
    for i in range(n):
        x,y=u(0,N,2)
        angle=u(0,math.tau)
        scale=u(.46,1.47)
        mass=bank[round(y)%N,round(x)%N]
        for j in range(int(3+11*mass)):
            heading=angle+rng.normal(0.,.62)
            r=u(.5,31.)*scale
            cx,cy=x+r*math.cos(heading),y+r*math.sin(heading)
            length=scale*u(4,17)
            width=length*(.119+.72*u()**1.6)
            chip(layer,cx,cy,length,width,heading,u(-.31,.29)*(.41+mass))


def shiver(layer,x,y,angle,distance,power):
    # Branches advance into the body of the ice. Width and contrast die
    # away towards a hairline tip, leaving clear facets between faults.
    while distance>2:
        length=min(distance,u(3.7,16.))
        angle+=rng.normal(0,.227)
        dx=math.cos(angle)*length
        dy=math.sin(angle)*length
        chip(layer,x+dx*.5,y+dy*.5,length*.776,u(.73,2.23),angle,power)
        x+=dx
        y+=dy
        distance-=length
        power*=.951
        if distance>25 and u()<.2:
            shiver(layer,x,y,angle+rng.choice([-1,1])*u(.4,1.16),distance*u(.14,.51),power*.61)


def build(path):
    mass=field(N,6,541)*.64+field(N,19,215)*.36
    film=np.zeros((N,N,3),dtype=np.float32)
    film[:,:,0]=.46+.23*(field(N,61,51)-.5)
    film[:,:,1]=.34+.46*mass
    film[:,:,2]=.418+.31*(field(N,23,99)-.5)
    cluster(film[:,:,0],mass,1450)
    cluster(film[:,:,1],1.-mass,1840)
    for i in range(197):
        shiver(film[:,:,2],*u(0,N,2),u(0,math.tau),u(19.,244.),u(.136,.48))
    for i in range(12410):
        x,y=u(0,N,2)
        r=u(.51,1.67)
        chip(film[:,:,2],x,y,r*u(1.21,3.68),r,u(-.64,.48),u(-.38,.46))
    film+=rng.normal(0.,.028,film.shape)
    with path.open('wb') as f:
        f.write(f'P6\n{N} {N}\n255\n'.encode())
        f.write(np.rint(np.clip(film,0.,1.)*255.).astype(np.uint8).tobytes())


if __name__=='__main__':
    build(Path(sys.argv[sys.argv.index('--')+1]))
