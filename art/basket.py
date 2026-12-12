"""Deep filter feeders. Grow the canals, supporting ridges and sieve from one curve."""
import math
from pathlib import Path
from random import Random
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form, Vector, TAU, X, Y, Z, begin, export
from colony import canopy
from finish import field, image, normal_map, surface

sin,cos=math.sin,math.cos


def radial(a):
    return X*sin(a)+Z*cos(a)


class Basket:
    def __init__(self,foot,h,r,theta,tilt,phase):
        self.foot=Vector(foot)
        self.h=h
        self.r=r
        self.theta=theta
        self.phase=phase
        self.sweep=radial(theta)*h*tilt
        self.rake=radial(theta+TAU*.25)

    def center(self,t):
        return (self.foot+Y*(self.h*t)+self.sweep*(.42*t+.58*t*t)
                +self.rake*(.16*self.r*t*sin(6*t+self.phase)))

    def surface(self,u,t,scale=1.):
        a=TAU*u+self.phase+.19*t+.046*sin(3*TAU*u+9*t)
        bank=sin(a-self.theta+.61)*.124+.051*cos(4*a+2*self.phase)+.032*cos(8*a+5*t)
        r=self.r*(.468+.693*sin(t*1.945)**.91+.16*math.exp(-((t-.183)/.114)**2))
        r*=scale*(1.+.064*sin(3*a-1.31*t)+.038*cos(5*a+7*t)+.041*sin(13*t+a))
        return self.center(t)+radial(a)*r+Y*(self.r*bank*t)

    def point(self,u,t):
        # Cells follow the rim warp. Intermediate loops do not tear when
        # the wall curves or the aperture changes width.
        return self.surface(u,t,1),self.surface(u,t,.911)


class Weave(Form):
    def __init__(self,lod):
        super().__init__(lod)
        self.colors=[]

    def color(self,c):
        self.colors.extend([c]*(len(self.verts)-len(self.colors)))

    def loops(self,b,n,t):
        pts=[b.point(i/n,t) for i in range(n)]
        outside=self.points(row[0] for row in pts)
        self.color((.704,.644,.567))
        inside=self.points(row[1] for row in pts)
        self.color((.38,.258,.192))
        return outside,inside

    def window(self,b,u,t,du,dt,front,back,ratio):
        # Transition from four shared corners to an irregular round lumen.
        k=sin(19*u+41*t)
        u+=du*.073*k
        t+=dt*.063*cos(14*u+64*t)
        pts=[]
        for i in range(8):
            a=TAU*(i-3)/8
            width=(.96+.11*sin(i+24*t-39*u))*.487*ratio
            pts.append(b.point(u+du*cos(a)*width,t+dt*sin(a)*width*(1.+.14*k)))
        near=self.points(row[0] for row in pts)
        self.color((.398,.307,.228))
        far=self.points(row[1] for row in pts)
        self.color((.169,.115,.091))
        for j in range(4):
            a,b,c=2*j,(2*j+1)%8,(2*j+2)%8
            h=(j+1)%4
            self.face((front[j],front[h],near[b]),0,True)
            self.face((front[j],near[b],near[a]),0,True)
            self.face((front[h],near[c],near[b]),0,True)
            self.face((back[h],back[j],far[b]),0,True)
            self.face((back[j],far[a],far[b]),0,True)
            self.face((back[h],far[b],far[c]),0,True)
        self.stitch(near,far,0,False)

    def wall(self,b,n,m,rng,openwork):
        prev=None
        for j in range(m+1):
            now=self.loops(b,n,j/m)
            if not j:
                self.stitch(now[1],now[0],0)
                self.face(now[1],0)
            else:
                for i in range(n):
                    f,w=[(prev[k][i-1],prev[k][i],now[k][i],now[k][i-1]) for k in (0,1)]
                    a=(i-.5)/n
                    t=(j-.5)/m
                    if openwork and j>=m*.21 and j<m and rng.random()>.21:
                        size=(.536+.162*sin(TAU*4*a+7*t)+rng.uniform(-.163,.147))*min(1.,t*2.4)
                        self.window(b,a,t,1/n,1/m,f,w,size)
                    else:
                        self.face(f,0,True)
                        self.face(w[::-1],0,True)
            prev=now
        self.stitch(prev[0],prev[1],0)

    def whorls(self,b,n,count):
        # Continuous knuckles growing out of the outer tissue. Interrupted
        # diagonals age differently on the sheltered and upstream sides.
        for j in range(count):
            prev=None
            for i in range(n+1):
                t=.09+.891*i/n
                a=j/count+.647*t+.014*sin(7*t+b.phase+2*j)
                h=(.038+.139*t)*(.74+.28*cos(17*t+j))
                w=(.41+.48*t)*.011
                row=self.points([b.surface(a-w,t,.968),b.surface(a,t,1.+h),b.surface(a+w,t,.968)])
                self.color((.919,.848,.713))
                if prev: self.stitch(prev,row,0,closed=False)
                prev=row
        if self.lod: return
        for j in range(7):
            t0=.14+.123*(j%3)
            path=[b.surface(j/7-t*.654,t,1.002) for t in np.linspace(t0,.969,24)]
            self.tube(path,b.r*.021,0,5)
            self.color((.89,.815,.65))

    def crown(self,b,n,rng):
        self.tube([b.surface(i/n,1,.974) for i in range(n+1)],b.r*.073,0,7)
        self.color((.972,.919,.827))
        if self.lod>1: return
        count=6 if not self.lod else 3
        # Woven terminal membrane spans the outflow without sealing it.
        for k in range(2):
            for j in range(1-count,count):
                theta=math.asin((j+.28*sin(4.17*j+k))/count)
                a=b.surface(.25*k+theta/TAU,1,.98)
                c=b.surface(.25*k+.5-theta/TAU,1,.98)
                axis=b.rake if k else radial(b.theta)
                self.tube([a.lerp(c,t)+Y*b.r*(.811-.137*k+.075*sin(j))*(t*(1-t))
                           +axis*b.r*.092*sin(14*t+j)*sin(t*TAU*.5)
                           for t in [0,.19,.34,.5,.67,.81,1]],b.r*.019,0,5)
        self.color((.772,.69,.587))
        if self.lod: return
        for j in range(34):
            a=j/34
            p=b.surface(a,1,.974)
            h=rng.uniform(.067,.238)*b.r
            self.tube([p,p+Y*(h*.66),p+(p-b.center(1))*.057+Y*h],
                      [.018*b.r,.011*b.r,.002*b.r],0,4)
        self.color((.981,.918,.756))

    def bulb(self,b,rng):
        if self.lod==2: return
        n=29 if self.lod==0 else 10
        for i in range(n):
            a=i/n
            d=(b.surface(a,.171)-b.center(.171)).normalized()
            s=(1.+rng.random()*.64)*b.r
            self.tube([b.surface(a,.211,.941),b.surface(a,.113,1.04),b.foot+d*s*.87+Y*b.h*.048,
                       b.foot+d*s-Y*.025],[.073*b.r,.061*b.r,.029*b.r,.011*b.r],0,5)
        self.color((.647,.39,.203))


def tissue(lod):
    n=(256,128,64)[lod]
    a,b,c,d= [field(n,i,i+721) for i in (9,32,81,n)]
    strand=np.clip(.26*b+.52*c+.22*d-.523,0,.46)
    pits=np.clip((.25*a+.42*b+.33*d-.636)*5.2,0,1)
    relief=.26*a+.27*b+.13*c+.06*d+.19*strand-.351*pits
    tone=.796+.118*a+.081*b+.13*strand-.291*pits
    rgb=np.stack([tone,tone*.98+.021*c,tone*.934+.073*b],axis=2)
    return surface('m14',image('t14',rgb,False),.008,.586,
                   image('t15',normal_map(relief,n/106)),.79)


def pigments(g,obj):
    mesh=obj.data
    exposure=canopy(obj)
    colors=np.ones((len(mesh.vertices),4),dtype='f')
    for v,tint in zip(mesh.vertices,g.colors,strict=True):
        p=v.co
        s=.44+.56*min(1.,max(0.,p.z*3.05))
        k=(.123+.877*exposure(p,v.normal))*s
        m=.5+.5*sin(18*p.x+6*p.z+3*sin(8*p.z-17*p.y))
        stain=.67+.21*m+.12*cos(21*p.z+7*p.y-6*p.x)
        k*=stain*(.609 if not g.lod else .469)
        colors[v.index,:3]=np.multiply(tint,[k*(.813+.148*m),k*(.922+.062*m),k*(.941+.242*m)])
    layer=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',np.clip(colors,0,1).ravel())
    mesh.color_attributes.active_color=layer
    mesh.update()


def colony(folder,lod):
    begin()
    g=Weave(lod)
    a=Basket((-.054,-.087,.021),1.05,.133,5.11,.216,.215)
    b=Basket((.112,-.037,-.142),.723,.097,1.995,.316,.683)
    c=Basket((.091,-.029,.149),.391,.068,.591,.31,1.82)
    for i,sponge in enumerate([a,b,c]):
        rng=Random(593+i)
        n=[[19,16,12],[16,12,9],[9,8,6]][lod][i]
        m=[[27,22,15],[14,12,9],[6,5,4]][lod][i]
        g.wall(sponge,n,m,rng,lod==0)
        if lod<2: g.whorls(sponge,(42,19)[lod],(8,6)[lod])
        if i==0 or lod<2: g.crown(sponge,2*n,rng)
        g.bulb(sponge,rng)
    obj=g.object('g01',[tissue(lod)],uv_scale=4.1)
    pigments(g,obj)
    export(folder/('basket-'+str(lod)+'.glb'),vertex_color=True)
    print('LOD',lod,len(g.verts),'vertices',sum(len(p)-2 for p in g.polys),'triangles')


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for level in range(3): colony(folder,level)
