"""A laterally spreading, perforated fan. The mesh is grown on a folded surface."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from form import Form, Vector, Y, TAU, begin
from finish import field, image, normal_map, surface
from colony import fuse, publish, coordinates

sin,cos=math.sin,math.cos


def membrane(u,v):
    x=u*(.83+.38*v)+.042*sin(8*v)+.053*v-.009
    y=v+.022*sin(12*x+v*7)+.009*cos(24*x-v*8)
    z=v*(.114*sin(8*u+2.9*v)+.052*cos(19*u-3*v))+.04*sin(10*v+2*u)+.015*cos(18*x+9*y)
    return Vector((x,y,z))


def footprint(x,y):
    r=math.hypot((x+.019)*1.66,(y-.532)*2.12)
    q=math.atan2(y-.532,x)
    e=r-(1.+.047*sin(q*7)+.081*sin(q*4-1)+.031*cos(q*15)+.017*cos(q*23))
    # Old tears extend in from the open margin.
    slit=abs(x-.27-.28*(y-.61)+.017*cos(21*y))<.006+.065*(y-.67)
    notch=(x+.269)**2+((y-.81)*.51)**2<.032**2
    return e<0 and y>.118+.133*abs(x) and not slit and not notch


def lace(g,rng):
    # The dual of a scattered triangulation follows the current and splits
    # into three at each union. Vary the axial length with growth direction.
    from mathutils.geometry import delaunay_2d_cdt
    seeds=[Vector((rng.uniform(-1.25,1.25),rng.uniform(-.11,1.15))) for _ in range(2350)]
    points,_,triangles,*unused=delaunay_2d_cdt(seeds,[],[],0,1e-6,False)
    vertices,edges,prev=[],[],{}
    for i,tri in enumerate(triangles):
        center=sum((points[j] for j in tri),Vector((0.,0.)))/3
        u,v=center
        x=.613*u*(.71+.48*v)+.023*sin(15*v+u*8)
        y=v+.016*sin(21*u-9*v)-.084*x**2
        p=membrane(x,y)
        p.z+=rng.uniform(-.00184,.00184)
        vertices.append((p,footprint(x,y)))
        for j in range(3):
            key=tuple(sorted((tri[j-1],tri[j])))
            if key in prev:
                edges.append((i,prev[key]))
            prev[key]=i
    for a,b in edges:
        p,live=vertices[a]
        q,neighbour=vertices[b]
        if not (live and neighbour) or rng.random()<.048:
            continue
        d=(q-p).normalized()
        r=rng.uniform(.00185,.00348)*(1.+.26*abs(d.y))
        g.tube([p-d*r*.81,q+d*r*.81],[r*1.17,r*.93],0,n=6)
    print('LOD lattice',len(vertices),len(edges),flush=True)


def ribs(g,rng):
    skeleton=[]
    g.revolve((0,-.018,0),Y,[(.083,-.048),(.079,.006),(.046,.034),(.03,.146)],0)
    for i in range(8):
        angle=i*TAU/8
        r=Vector((sin(angle),0,cos(angle)))
        g.tube([Y*.06,Y*.018+r*.062,r*.137-Y*.049], [.029,.022,.009],0)

    def rib(x,y,a,b,r,k):
        points=[]
        radii=[]
        for j in range(12):
            f=j/11
            u=x+(a-x)*f+.013*sin(f*6.28)*sin(a*23)
            v=y+(b-y)*f
            points.append(membrane(u,v))
            radii.append(r*(1.-.59*f+.06*sin(j*2.35)))
        g.tube(points,radii,0)
        if k<=1:
            for start,end in zip(points,points[1:]):
                skeleton.extend(start.lerp(end,j/6) for j in range(6))
        if k<2:
            for i in range(3):
                f=.36+i*.27+rng.uniform(-.037,.037)
                xx=x+(a-x)*f+.013*sin(f*6.28)*sin(a*23)
                yy=y+(b-y)*f
                dx,dy=a-x,b-y
                turn=(i-1)*.94+.057
                ax=xx+.58*dx+turn*.66*dy
                by=yy+.65*dy-turn*.45*dx
                if footprint(ax,by):
                    rib(xx,yy,ax,by,r*.514,k+1)
    for a,b in [(-.41,.311),(-.32,.49),(-.115,.65),(.052,.512),(.28,.53),(.404,.32)]:
        rib(0,.015,a,b,rng.uniform(.012,.020),0)
    return coordinates(skeleton)


def texture(lod):
    n=(256,128,64)[lod]
    a,b,c,d=[field(n,i,92+i) for i in (7,18,58,n)]
    pits=np.clip((.62*b+.38*c-.593)*6.,0.,1.)
    buds=np.exp(-36*(pits-.61)**2)
    relief=.19*c+.089*d+.206*buds-.136*pits
    light=.46+.35*a+.12*b+.15*d-.31*pits
    pigment=np.stack([light,light*.87+.23*buds,light*.92+.21*buds],axis=2)
    return surface('m0'+str(lod),image('t1'+str(lod),pigment,False),0,.71,
                   image('t2'+str(lod),normal_map(relief,n/205)),.84)


def color(p,n,e):
    k=(.36+.63*e)*max(.19,min(1.08,.47+.81*p.z+.114*cos(p.x*19-p.y*9+p.z*21)))
    growth=max(0,min(1.,p.z+.22*cos(7*p.x+p.z*5)))
    vein=math.exp(-1350*axis.find(p)[2]**2)
    return (k*(.426+.33*growth+.14*vein), k*(.033+.078*growth**3+.128*vein),
            k*(.091+.103*growth+.031*vein))


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    rng=Random(4707)
    form=Form()
    lace(form,rng)
    axis=ribs(form,rng)
    obj=fuse(form,.00195)
    publish(obj,args[0],'fan',texture,color,[65600,18900,5800],7.5)
