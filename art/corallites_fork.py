"""Side cups of the forked stony coral. Author in Y-up, work in metres."""
import math
from random import Random
from form import Form, Vector, TAU, Y

# Keep relief legible through quantization. Site scales restore metres.
UNIT=.156


def cup(feeding):
    g=Form()
    last=None
    n=7
    # A flared aboral lip and a lower, thinner adoral rim. Follow
    # the wall down inside the calyx to give the polyp a seat.
    for y,r,k in [(-.76,1.366,0),(.37,.967,.3),(.844,.807,1.),
                  (.91,.467,.914),(.459,.384,.073)]:
        points=[]
        for j in range(n):
            a=-j*TAU/n
            reach=r*(1+.083*math.sin(a*3+.49))
            high=y+k*(.22*math.cos(a)-.117*math.sin(2*a))
            points.append((reach*math.cos(a),high,reach*math.sin(a)))
        loop=g.points(points)
        if last: g.stitch(last,loop,0)
        last=loop
    g.face(last,0,True)
    if feeding:
        rng=Random(281)
        for i in range(12):
            # Short conical fingers, interrupted heights, curved on
            # their exposed sides. No common view-facing normal.
            a=i*TAU/12+rng.uniform(-.081,.081)
            ray=Vector((math.cos(a),0,math.sin(a)))
            side=ray.cross(Y)
            root=ray*.396+Y*.654
            middle=root+Y*rng.uniform(.953,1.177)+ray*rng.uniform(.304,.631)
            end=middle+Y*rng.uniform(.615,1.274)+ray*rng.uniform(.41,1.172)
            end+=side*rng.uniform(-.317,.193)
            r=rng.uniform(.205,.289)
            g.tube([root,middle,end],[r,r*.959,r*.483],0,3,False)
    return g


def template(kind,material):
    g=cup(kind==2)
    g.verts=[tuple(UNIT*v for v in p) for p in g.verts]
    obj=g.object('g2'+str(kind),[material],uv_scale=None)
    mesh=obj.data
    colors=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for v in mesh.vertices:
        x,y,z=v.co/UNIT
        if v.index>=35:
            exposure=min(1.,max(.12,(z-.617)*.642))
            color=(.734*exposure,.701*exposure,.516*exposure)
        elif math.hypot(x,y)<.46:
            color=(.079,.046,.017)
        else:
            exposure=min(1.,max(0.,(z+.167)*.61))
            color=(.066+.243*exposure,.038+.156*exposure,.016+.059*exposure)
        colors.data[v.index].color=(*color,1.)
    mesh.color_attributes.active_color=colors
    mesh.update()
    return obj
