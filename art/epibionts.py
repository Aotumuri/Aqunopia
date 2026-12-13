"""Small tufts attached to the surface of the same animal at each scale."""
import math
from random import Random
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from form import basis, TAU


def tint(rgb,k):
    return tuple(c*k for c in rgb)


def strand(bm,colors,start,axis,drift,length,width,base,tip,detail):
    # A folded triangular blade with a turned end. Sink the foot below
    # the cortex so the edge does not open when the axis turns away.
    last=None
    u,v=basis(axis)
    for t,r,k in [(-.16,.76,0),(.557,.94,.58),(1.,.16,1.)]:
        if not detail and 0<t<1:
            continue
        center=start+length*(axis*t+drift*t*t)
        ring=[]
        for i in range(3):
            a=TAU*i/3+.51*t
            vertex=bm.verts.new(center+max(.000052,width*r)*(math.cos(a)*u+.67*math.sin(a)*v))
            vertex[colors]=(*[x+(y-x)*k for x,y in zip(base,tip)],1.)
            ring.append(vertex)
        if last:
            for i in range(3):
                bm.faces.new([last[i-1],last[i],ring[i],ring[i-1]])
        last=ring
    bm.faces.new(last)


def tuft(bm,tree,point,normal,seed,lod):
    rng=Random(seed)
    colors=bm.verts.layers.float_color['Color']
    u,v=basis(normal)
    hue=rng.choice([(.233,.061,.043),(.251,.181,.065),(.193,.178,.052),
                    (.341,.142,.097),(.513,.397,.146),(.195,.223,.118)])
    scale=rng.uniform(.004,.017)
    core=tint(hue,.424)
    grain=rng.uniform(.4,1.)
    tip=tuple(c*grain+.177*grain for c in hue)
    if lod and scale<.009:
        return
    for i in range(rng.randrange(6,17)):
        a=2.39996*i+rng.random()
        side=math.cos(a)*u+math.sin(a)*v
        spot=point+side*scale*.209*math.sqrt(i)
        p,n,_,_=tree.find_nearest(spot,.007)
        if p is None or n.dot(normal)<.376:
            continue
        axis=(n*.86+side*rng.uniform(.117,.662)).normalized()
        s=scale*rng.uniform(.416,1.043)
        drift=side*.158+Vector((.173,0,.152))
        root=p-axis*.00042
        if lod and i>2:
            break
        strand(bm,colors,root,axis,drift,s,(.17 if lod else .089)*s,core,
               tint(tip,rng.uniform(.44,1.53)),not lod)
        if not lod and i%4==2:
            fork=(.79*axis-.53*side).normalized()
            strand(bm,colors,root+axis*(.38*s),fork,drift,s*.55,.047*s,hue,tip,True)


def cover(keep,count,seed):
    points=[]
    def apply(mesh,lod):
        if lod>=2:
            return
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        tree=BVHTree.FromBMesh(bm)
        if not points:
            rng=Random(seed)
            candidates=list(bm.verts)
            rng.shuffle(candidates)
            for v in candidates:
                p=v.co
                if not keep(p,v.normal) or any((p-q).length_squared<.000337 for q,_ in points):
                    continue
                points.append((p.copy(),rng.randrange(1<<30)))
                if len(points)>=count:
                    break
        for origin,salt in points:
            p,n,_,_=tree.find_nearest(origin,.018)
            if p is not None:
                tuft(bm,tree,p,n,salt,lod)
        print('LOD fouling',lod,len(points),len(bm.verts)-len(mesh.vertices),flush=True)
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
    return apply
