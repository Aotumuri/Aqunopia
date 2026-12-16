"""Excavated tube sponges with folded cortex and a continuous inner sleeve."""
import math
from pathlib import Path
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, TAU, Vector, Y, begin
from colony import coordinates, fuse, publish
from cortex import channels, tissue, pigments, settlement
from epibionts import cover
from sleeves import tubes

sin,cos=math.sin,math.cos


def radial(a):
    return Vector((sin(a),0,cos(a)))


def path(rows,opening):
    # Keep the rim continuous as the wall thickens toward the foot.
    for i in range(rows):
        t=.923*i/rows
        radius=.762+.228*sin(t*2.863)+.106*t
        yield t,radius,0
    for t,r,f in [(.927,.973,0),(.958,.919,0),(.98,.845,0),(.991,.766,.08),
                  (1,.662,.23),(.999,opening+.039,.51),(.991,opening,.78),
                  (.979,opening,.91),(.952,opening+.038,1)]:
        yield t,r,f
    for i in range(24):
        t=.924-.762*i/23
        yield t,(opening+.078)*(.461+.539*sin(t*2.16)),1
    yield .138,.181,1
    yield .123,.06,1


class Column:
    def __init__(self,foot,h,r,theta,spread,rng):
        self.foot=foot
        self.h,self.r=h,r
        self.wind=radial(theta+.25*TAU)
        self.sweep=radial(theta)*h*spread
        self.phase=rng.uniform(0,TAU)
        self.slope=rng.uniform(-.26,.19)
        self.oval=rng.uniform(.849,.986)
        self.a,self.b=[rng.uniform(0,TAU) for _ in range(2)]
        self.open=rng.uniform(.441,.572)

    def axis(self,t):
        curve=self.r*.317*(sin(6*t+self.a)-sin(self.a))*t
        return self.foot+self.sweep*(.74*t+.26*t*t)+self.wind*curve+Y*(self.h*t)

    def surface(self,u,t,width,inner,furrows):
        angle=u*TAU+self.phase
        out=radial(angle)
        v=self.wind.dot(out)
        shoulder=.041*sin(3*angle+self.b)+.019*cos(7*angle+self.a-2*t)
        shoulder+=.052*cos(12*t+2*angle+self.phase)+.037*sin(21*t+angle+self.b)
        bank=self.slope*v-.89*out.dot(self.sweep)/self.h
        warp=.053*sin(4*angle+self.b)+.077*sin(2*angle+self.a)
        ring=(out+self.wind*v*(self.oval-1))*(self.r*width*(1+shoulder))
        p=self.axis(t)+ring+Y*(self.r*(bank+warp)*t*t*width)
        # Non-periodic tissue relief. The young collar and the inner
        # lumen have a finer texture than the outside of the animal.
        if inner<.9:
            fold=channels(Vector((p.x,-p.z,p.y)))
            strength=min(1.,(1-t)*10.)*(1-inner)
            amplitude=.104 if furrows else .049
            p+=out*(strength*self.r*amplitude*fold)
        return p

    def build(self,g,rims,cores,furrows):
        n=max(36,round(TAU*self.r/.00376))
        last=None
        for t,width,inner in path(max(25,round(self.h/.00392)),self.open):
            pts=[self.surface(i/n,t,width,inner,furrows) for i in range(n)]
            if t>.99:
                rims.extend(pts)
            if inner==1:
                cores.append(self.axis(t))
            loop=g.points(pts)
            if last is None:
                g.face(tuple(reversed(loop)),0)
            else:
                g.stitch(last,loop,0)
            last=loop
        g.face(last,0)


def colony(rng,folded):
    g=Form()
    rims,cores,columns=[],[],[]
    g.revolve((0,-.029,0),Y,[(.115,-.099),(.155,-.013),(.145,.071),(.076,.113)],0)
    # Tubes emerge in age groups, sharing a low, encrusted basal mass.
    if folded:
        heights=[.438,.312,.543,.42,.257,.486,.319]
        central=.471
    else:
        heights=[.244,.391,.281,.133,.31]
        central=.307
    def grow(p,h,r,a,spread):
        column=Column(p,h,r,a,spread,rng)
        columns.append(column)
        column.build(g,rims,cores,folded)
    grow(-Y*.026,central,.061 if folded else .044,.68,.033)
    for i,h in enumerate(heights):
        theta=TAU*i/len(heights)+rng.uniform(-.097,.12)+.246
        p=radial(theta)*rng.uniform(.069,.096)-Y*rng.uniform(.019,.056)
        r=min(h*.179,rng.uniform(.047,.067) if folded else rng.uniform(.038,.049))
        grow(p,h,r,theta,rng.uniform(.133,.362))
    for i in range(12):
        theta=TAU*i/12+.141
        p=radial(theta)*rng.uniform(.115,.147)-Y*rng.uniform(.0,.061)
        grow(p,rng.uniform(.105,.231),rng.uniform(.014,.032),theta+.21,rng.uniform(.19,.44))
    return g,coordinates(rims),coordinates(cores),columns


def produce(folder,folded):
    begin()
    g,rims,cores,columns=colony(Random(248 if folded else 572),folded)
    obj=fuse(g,.00189 if folded else .00168)
    name='sponge' if folded else 'ochre'
    limits=[54400,11800,2900] if folded else [33100,7880,1940]
    turf=cover(settlement(rims,cores),125 if folded else 72,61 if folded else 83)
    publish(obj,folder,name,tissue,pigments(rims,cores,folded),limits,5.37,turf,tubes(columns))


def stations(path):
    """Keep the main stems and the first ring of buds before a glTF arrives."""
    rows=['// From art/porifera.py. Foot, axis at half height, rim, radius and aperture in mm.']
    for name,folded in [('sponge',True),('ochre',False)]:
        *_,columns=colony(Random(248 if folded else 572),folded)
        rows.append('export const '+name+'=[')
        for c in columns:
            values=(*c.foot,*c.axis(.5),*c.axis(1),c.r,c.open*c.r)
            rows.append('  ['+','.join(str(round(t*1000)) for t in values)+'],')
        rows.append('] as const')
    path.write_text('\n'.join(rows)+'\n',encoding='utf-8')


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    if args[1:]==['stations']:
        stations(Path(args[0]))
    else:
        for kind in args[1:] or ['sponge','ochre']:
            if kind not in ('sponge','ochre'):
                raise ValueError(kind)
            produce(args[0],kind=='sponge')
