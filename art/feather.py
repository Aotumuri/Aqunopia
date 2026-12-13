"""Colonial filter feeder in metre units. Feathered rows on a fleshy axial polyp."""
from pathlib import Path
import sys
from math import cos,sin,pi
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form,basis,X,Y,Z,TAU,begin,export
from colony import canopy,apply
from pinnate import head,install
from finish import field,normal_map,surface,image


def mix(a,b,k):
    return tuple(s*(1-k)+t*k for s,t in zip(a,b))


# Linear albedos. The fourth channel locates tissue capable of emitting.
SILT=(.176,.064,.053,0.)
WINE=(.163,.077,.113,0.)
VEIN=(.537,.381,.432,.012)
FLESH=(.691,.532,.547,.036)
CAP=(.694,.673,.717,.077)
ROWS=24


def stem(t):
    return Y*t+X*(.057*t*t-.024*sin(6.23*t))+Z*(.072*t**2.6-.016*t)


def radius(t):
    return .0118-.0087*t+.00076*sin(12.83*t)+.0047*max(0.,1.-t/.046)**2


class Feather(Form):
    def __init__(self,lod):
        super().__init__(lod)
        self.colors=[]
        self.sites=[]

    def paint(self,colors):
        self.colors.extend(colors)
        assert len(self.verts)==len(self.colors)

    def strand(self,rows,n,flute=0.):
        old=ref=None
        for j,(p,r,pigment) in enumerate(rows):
            u,v=basis(rows[min(j+1,len(rows)-1)][0]-rows[max(0,j-1)][0],ref)
            ref=u
            loop=[]
            tones=[]
            for i in range(n):
                a=i*TAU/n
                k=flute*cos(a*6+.076*j)
                loop.append(p+(u*cos(a)+v*sin(a))*r*(1.+k))
                tones.append(mix(pigment,WINE,max(0.,-k*1.73)))
            ring=self.points(loop)
            self.paint(tones)
            if old: self.stitch(old,ring,0)
            else: self.face(ring[::-1],0)
            old=ring
        self.face(old,0)

    def stalk(self):
        base=[(-Y*.184,.012,SILT),(-Y*.103,.023,SILT),(-Y*.021,.0184,SILT)]
        count=(95,32,12)[self.lod]
        for j in range(count):
            t=.924*j/(count-1)
            albedo=mix(WINE,VEIN,.214+.586*t+.196*sin(21.*t))
            albedo=mix(SILT,albedo,min(1.,max(0.,(t-.011)*9)))
            base.append((stem(t),radius(t),albedo))
        base.extend([(stem(.939),.0032,FLESH),(stem(.946),.0014,CAP)])
        self.strand(base,(23,10,6)[self.lod],(.071,.052,.0)[self.lod])
        if self.lod: return
        # Oblique wrinkles run from the bulb into a thinner trunk.
        rng=Random(39647)
        for j in range(47):
            t=rng.uniform(.003,.139)
            a=rng.uniform(0,TAU)
            rows=[]
            for i in range(7):
                k=i/6
                y=t+.017*k
                az=a+.713*k
                r=radius(y)*(.919+.117*sin(pi*k))
                q=stem(y)+(X*sin(az)+Z*cos(az))*r
                tint=mix(SILT,VEIN,t*3.267)
                rows.append((q,.00027+.00083*sin(pi*k),tint))
            self.strand(rows,5)
        for j in range(7):
            a=(j+.29)*TAU/7
            rows=[]
            for i in range(31):
                y=.012+.901*i/30
                r=radius(y)*.871
                d=a+.164*cos(8*y+3*a)
                rows.append((stem(y)+(X*sin(d)+Z*cos(d))*r,.00127-.000684*y,VEIN))
            self.strand(rows,5)

    def row(self,i,sign):
        rng=Random(12383+i*83+sign*1811)
        t=(i+.505+.19*sign+rng.uniform(-.177,.194))/ROWS
        h=.079+.844*t**1.197
        width=(.029+.195*sin(pi*t**.896)**.62)*(1.19-t*.31)*rng.uniform(.879,1.103)
        foot=stem(h)
        side=X*sign
        # Two banks face the passing current. Distal leaves lean upwards.
        angle=.24+.39*sin(6.63*t+sign*.717)+rng.uniform(-.129,.191)
        d=side*cos(angle)+Z*sin(angle)
        across=Z*cos(angle)-side*sin(angle)
        sweep=.729*t-.438+rng.uniform(-.087,.086)
        curl=.211*sin(19.*t+sign*1.628)
        back=.262+.117*sin(21*t+sign)
        def trace(v):
            lift=sweep*v+(.116+.081*sin(h*11.+sign))*v*v+.026*sin(v*8.+h*13.)*v
            return foot+(d*v+Y*lift+across*(back*v*v+curl*sin(pi*v)*v))*width
        n=(18,8,4)[self.lod]
        k=(9,5,3)[self.lod]
        thick=(.00397,.00423,.00786)[self.lod]
        old=None
        for j in range(n+1):
            v=j/n
            center=trace(v)
            r=thick*(1.34+.39*sin(pi*v)**.63-.852*v)*(.93+.115*sin(56*v+23*h))
            tissue=mix(WINE,FLESH,.391+.411*v+.162*t)
            pts=[]
            colors=[]
            for a in range(k):
                theta=sign*a*TAU/k
                y,z=cos(theta),sin(theta)
                pts.append(center+(Y*(y-.27*z)+across*z*.618)*r)
                bright=max(0.,.619*y+.57*z)
                color=mix(tissue,CAP,bright**3)
                if self.lod==2:
                    level=.061+.043*cos(29*t+13*v)
                    color=(*color[:3],level*max(.413,bright)+.049)
                colors.append(color)
            loop=self.points(pts)
            self.paint(colors)
            if old: self.stitch(old,loop,0)
            else: self.face(loop[::-1],0)
            old=loop
        self.face(loop,0)
        if self.lod==2: return
        count=max(3,round(width/.0127))
        for j in range(count):
            v=.068+.932*(j+.667+rng.uniform(-.141,.158))/count
            q=trace(v)
            a=-.49+.201*sin(11.*v+13*h+sign)+1.624*(j%2)+rng.uniform(-.126,.171)
            direction=(across*cos(a)+Y*sin(a)+d*(.622*v+rng.uniform(-.37,.336))).normalized()
            length=rng.uniform(.0129,.0182)*(.81+.274*sin(pi*v))
            variety=rng.choices(range(4),weights=(.161,.271,.309,.259))[0]
            self.sites.append((variety,q,direction,length,rng.random()*TAU))
            if self.lod==1:
                sleeve=.291 if variety<2 else .202
                self.strand([(q,.0023,WINE),(q+direction*length*.46,sleeve*length,(.17,.058,.086,.362)),
                             (q+direction*length*.771,.0017,VEIN)],4)


def cortex(lod):
    n=(192,96,32)[lod]
    a,b,c,d=[field(n,i,i+1737) for i in (8,23,54,n)]
    flecks=np.maximum(0.,.21*b+.28*c+.51*d-.723)
    folds=np.sin(.64*np.arange(n)*TAU*50/n+4.37*a+2.21*b)
    relief=.12*a+.073*b+.112*c+.032*d+.168*flecks+.019*folds
    tone=.753+.103*a+.052*b+.078*d+.331*flecks
    rgb=np.stack([tone,tone*.862+.164*b,tone*.891+.119*c],axis=2)
    return surface('m59',image('t59',rgb,False),0,.481,
                   image('t60',normal_map(relief,n/83)),.706)


def paint(g,obj):
    mesh=obj.data
    exposure=canopy(obj)
    colors=np.asarray(g.colors,dtype='f')
    for v in mesh.vertices:
        p=v.co
        light=.291+.709*exposure(p,v.normal)
        stain=.93+.083*sin(31*p.z+8.*p.x+1.741*sin(39.*p.y))
        colors[v.index,:3]*=light*stain
    layer=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',np.clip(colors,0,1).ravel())
    mesh.color_attributes.active_color=layer
    mesh.update()


def colony(folder,lod):
    begin()
    g=Feather(lod)
    g.stalk()
    for i in range(ROWS):
        for sign in [-1,1]: g.row(i,sign)
    skin=cortex(lod)
    obj=g.object('g01',[skin],uv_scale=6.239)
    paint(g,obj)
    if lod==0:
        apply(obj,'TRIANGULATE')
        oral=skin.copy()
        oral.name='m60'
        templates=[]
        for i in range(4):
            shape=Feather(0)
            head(shape,i)
            model=shape.object('g'+str(i+2),[oral],uv_scale=1.12)
            paint(shape,model)
            apply(model,'TRIANGULATE')
            # The smallest retracted mouths have no exposed pinnules.
            # Preserve the open silhouettes further into the collapse.
            apply(model,'DECIMATE',ratio=.253 if i<2 else .179,use_collapse_triangulate=True)
            templates.append(model)
        print('LINKS',len(g.sites))
        install(templates,g.sites)
    export(folder/('feather-'+str(lod)+'.glb'),vertex_color=True,linked=lod==0)
    print('LOD',lod,len(g.verts),'vertices',sum(len(p)-2 for p in g.polys),'triangles')


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for lod in range(3): colony(folder,lod)
