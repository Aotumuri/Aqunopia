"""Successive coatings on shallow relict limestone. Metres, Y is up."""
import bmesh
from pathlib import Path
from random import Random
from math import cos, sin, hypot, tau
import sys

sys.path.insert(0,str(Path(__file__).resolve().parent))
from form import Form, Y, begin
from colony import fuse, publish
from apron import coral, curl, mineral, ray, remains


def cup(g,p,a,r,seed):
    # An irregular calcified skirt folds under itself at the pale rim.
    along,cross=ray(a),ray(a+tau*.25)
    last=None
    for width,y in [(.14,-.59),(.41,-.28),(.876,.017),(1.,.14),
                    (.959,.213),(.85,.171),(.61,.016),(.13,-.073)]:
        row=[]
        for j in range(48):
            t=tau*j/48
            radius=width*(1.+.132*sin(5*t+seed)+.073*sin(8*t+seed*1.67)+.054*cos(13*t))
            tilt=.263*sin(t)+.19*cos(3*t+seed)+.058*sin(11*t-seed)
            edge=radius*(cos(t)*along+sin(t)*cross*.832)
            row.append(p+r*(edge+Y*(y+tilt*width)))
        loop=g.points(row)
        if last is None:
            g.face(tuple(reversed(loop)),0)
        else:
            g.stitch(last,loop,0)
        last=loop
    g.face(last,0)


def short_tubes(g,p,angle,rng):
    u=rng.uniform
    for _ in range(rng.randint(4,9)):
        a=angle+u(-.692,.692)
        start=p+ray(a)*u(-.084,.083)+ray(a+1.57)*u(-.062,.064)
        axis=(Y+ray(a)*u(.118,.644)).normalized()
        width=u(.012,.041)
        end=start+axis*u(.016,.074)
        g.tube([start-.078*Y,start,end],[width*1.35,width,width*.858],0,10)
        if width>.021:
            g.ring(end,axis,width*1.181,width*.674,width*1.881,0,12,.003)


def mantle(kind):
    g=Form()
    seed=[498,581,693,817][kind]
    rng=Random(seed)
    u=rng.uniform
    # All off-axis growth meets one buried root. The front edge follows
    # the current and is chipped away in different places in each form.
    coral(g,-.119*Y,(.381,.192,.271),.03,seed,.771,36)
    for i in range(15):
        a=i*2.39996
        t=(i/15)**.526
        p=ray(a)*(.256*t)+ray(0)*(.114*t*cos(a))
        r=u(.081,.17)
        h=u(.054,.114)+.053*(1.-t)
        q=p+ray(a+1.57)*u(-.023,.026)
        angle=a+u(-1.23,1.23)
        coral(g,q-.081*Y,(r,.081+h,r*u(.663,1.056)),angle,seed+i,1.08,18)
        if kind==0:
            # A row of older ledges, broken back to knobs in places.
            for n in range(rng.randint(2,4)):
                c=q+ray(angle)*u(-.037,.041)+Y*(h-.049+n*.028)
                coral(g,c,(r*1.127,u(.021,.038),r*.883),angle,seed+i,.817,17)
            if i%3==0:
                short_tubes(g,q+Y*h,angle,rng)
        elif kind==1:
            # A colony of eroded lobes with dwarf buds along the flanks.
            for _ in range(rng.randint(4,9)):
                tip=q+ray(u(0,tau))*u(.013,r*.896)
                w=u(.034,.084)
                high=u(.054,.117)
                coral(g,tip+Y*(h-.036),(w,high,w*.962),a,seed+i,.586,11)
                if w>.069:
                    coral(g,tip+Y*(h+high-.044),(w*.622,.045,w*.724),a,seed+i,.668,10)
        elif kind==2:
            # A few partial branches still show their former orientation.
            for _ in range(rng.randint(1,4)):
                remains(g,rng,angle+u(-.604,.63),q+Y*h,u(.077,.195))
            if i%2:
                short_tubes(g,q+Y*h,angle,rng)
        else:
            for n in range(rng.randint(1,4)):
                lip=q+Y*(h+u(-.016,.045))+ray(a)*u(-.046,.062)
                cup(g,lip,angle+u(-.549,.541),u(.086,.171),i*5+n)
    return g


def fit(mesh):
    # The runtime seats the master and every reduction under one bound.
    # Keep full depth at the origin while retaining the longest overhang.
    extent=max(hypot(v.co.x,v.co.y) for v in mesh.vertices)
    height=max(v.co.z for v in mesh.vertices)
    depth=-min(v.co.z for v in mesh.vertices)
    for v in mesh.vertices:
        p=v.co
        p.xy*=.563/extent
        p.z*=.277/height if p.z>0 else .253/depth
    mesh.update()


def bury(mesh,_lod):
    # Bake on the whole body. The runtime places its entire datum below
    # the original triangles, even where the buried root crosses a fold.
    bm=bmesh.new()
    bm.from_mesh(mesh)
    hidden=[f for f in bm.faces if all(v.co.z<-.001 for v in f.verts)]
    bmesh.ops.delete(bm,geom=hidden,context='FACES')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def pigment(p,n,exposure):
    stain=curl(p*8.972)
    ledge=curl(p*32.253)
    pits=curl(p*81.634)
    patina=max(0.,min(1.,.433+.448*n.z+.418*stain+.265*ledge))
    shade=(.33+.708*exposure**.881)*(.864+.216*ledge+.115*pits+.081*stain)
    fresh=(.829,.748,.542)
    old=(.312,.246,.215)
    return tuple(shade*(a+patina*(b-a)) for a,b in zip(old,fresh))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for kind in [int(a) for a in args[1:]] or range(4):
        begin()
        print('LOD exposure',kind,flush=True)
        obj=fuse(mantle(kind),.00351)
        fit(obj.data)
        rock=mineral(0)
        publish(obj,args[0],'bank-'+str(kind),lambda _:rock,pigment,
                [4936,846,256],1.,decorate=bury,unwrap=lambda mesh,scale:None)
