"""Axial calices, flaring lateral hoods and partly extended feeding polyps."""
import math
from pathlib import Path
from random import Random

import bmesh
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree

from form import Form, Y, TAU, basis
from calices import local, upright, cluster

# Author in this larger frame so quantization cannot fill the mouths.
UNIT=.144


def bowl(g,colors,origin,axis,r,twist,n,axial):
    u,v=basis(axis)
    last=None
    # The pale leading edge sweeps around a recessed oral disc.
    rings=[(-.72,1.161),(1.276 if axial else .922,.891),(1.103 if axial else .827,.518),(.256,.241)]
    dye=[(.106,.037,.039),(.531,.289,.208),(.336,.152,.114),(.072,.029,.028)]
    for i,(h,w) in enumerate(rings):
        points=[]
        for j in range(n):
            t=j*TAU/n+twist
            reach=w*(1+.111*math.cos(3*t-.342))
            height=h
            if i in (1,2):
                height+=.097*math.cos(t*3+twist)+(.117 if axial else .469)*math.cos(t)
            points.append(origin+r*(axis*height+reach*(u*math.cos(t)+v*math.sin(t))))
            gain=(1.174 if axial else .756)*(.87+.213*math.cos(t+.376))
            colors.append(tuple(a*gain for a in dye[i]))
        ring=g.points(points)
        if last: g.stitch(last,ring,0)
        last=ring
    g.face(last,0)


def template(kind,material):
    g=Form()
    dark=[]
    rng=Random(347+kind)
    axial=kind in (3,4)
    bowl(g,dark,Vector(),Y,1.,.073,7 if axial else 5,axial)
    if axial:
        # A crown seen from above has several daughter cups at the
        # same opening rather than a single smooth, cut-off fingertip.
        count=3 if kind==3 else 2
        for i in range(count):
            a=TAU*i/count+rng.uniform(-.11,.136)
            ray=Vector((math.sin(a),0,math.cos(a)))
            p=ray*.956+Y*rng.uniform(-.514,-.258)
            d=(Y+ray*rng.uniform(.346,.758)).normalized()
            bowl(g,dark,p,d,rng.uniform(.527,.784),a,4,False)
    if kind==2:
        for i in range(12):
            a=i*TAU/12+rng.uniform(-.064,.051)
            ray=Vector((math.sin(a),0,math.cos(a)))
            foot=ray*.324+Y*.575
            elbow=foot+Y*rng.uniform(.637,1.012)+ray*.414
            end=elbow+Y*rng.uniform(.137,.862)+ray*rng.uniform(.433,.885)
            g.tube([foot,elbow,end],[.196,.167,.081],0,3,False)
            for c in [(.39,.16,.136),(.539,.267,.211),(.723,.548,.393)]: dark.extend([c]*3)
    g.verts=[tuple(UNIT*v for v in p) for p in g.verts]
    meshobj=g.object('g3'+str(kind),[material],uv_scale=None)
    mesh=meshobj.data
    colors=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    assert len(dark)==len(mesh.vertices)
    for i,c in enumerate(dark):
        colors.data[i].color=(*c,1.)
    mesh.color_attributes.active_color=colors
    mesh.update()
    return meshobj


def calices(axes,folder):
    def cover(mesh,lod):
        if lod: return
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        tree=BVHTree.FromBMesh(bm)
        groups={k:[] for k in (1,2,3,4)}
        rng=Random(11803)

        def seat(p,d,radius,angle,kind):
            turn=Y.rotation_difference(upright(d)) @ Quaternion(Y,angle)
            turn.normalize()
            groups[kind].append((*upright(p),radius/UNIT,turn.x,turn.y,turn.z,turn.w))

        for start,end,width in axes.shoots:
            rise=local(end-start)
            h=rise.length
            axis=rise.normalized()
            u,v=basis(axis)
            hit,n,_,dist=tree.ray_cast(local(end)+axis*.011,-axis,.028)
            axial=hit is not None and n.dot(axis)>.29 and dist>.004
            top=rng.uniform(.001901,.00311)
            turn=rng.random()*TAU
            if axial:
                seat(hit,(n*.246+axis).normalized(),top,turn,3 if width>.006 else 4)
            # Project side buds in opposing spirals on the finished
            # triangles. Discard hidden, downward or crowded growth.
            count=min(22,2+round(h*125))
            for i in range(count):
                t=(i+rng.uniform(.127,.853))/count
                if axial and h*(1-t)<top*2: continue
                a=turn+2.39996*i+rng.uniform(-.3,.3)
                outward=u*math.cos(a)+v*math.sin(a)
                span=width*1.843+.005
                p=local(start)+rise*t+span*outward
                face,n,_,dist=tree.ray_cast(p,-outward,span*1.272)
                if face is None or n.dot(outward)<.443 or dist<.002 or face.z<.193: continue
                d=(n+axis*rng.uniform(.491,1.443)).normalized()
                if d.dot(n)<.26: continue
                radius=rng.uniform(.00117,.002004)
                if tree.ray_cast(face+n*.000123,d,radius*2.36)[0] is not None:
                    continue
                seat(face,d,radius,a,2 if rng.random()<.212*t+.029 else 1)
        bm.free()
        print('LOD radial and axial', {k:len(v) for k,v in groups.items()},flush=True)
        return cluster(groups,template,'m76',Path(folder)/'corymb-0.json')
    return cover
