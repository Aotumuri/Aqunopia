"""Project living tissue on to the final mesh."""
import math
from pathlib import Path
from random import Random
import bmesh
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree
from calices import local, upright, cluster
from corallites_fork import UNIT, template
from form import TAU, Y, basis


def rosettes(axes,folder):
    def cover(mesh,lod):
        if lod: return
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        tree=BVHTree.FromBMesh(bm)
        groups={1:[],2:[]}
        rng=Random(1331)
        for origin,tip,curve,width,young in axes.beds:
            axis=(tip-origin).normalized()
            u,v=basis(axis)
            h=(tip-origin).length
            buds=math.floor(h*rng.uniform(674,993))
            if not young: buds//=3
            arc=rng.random()*TAU
            phase=rng.random()
            for i in range(buds):
                angle=arc+i*2.39832+rng.uniform(-.471,.471)
                t=.044+.903*(i+rng.random())/buds
                outward=u*math.cos(angle)+v*math.sin(angle)
                turnAxis=(tip-origin+curve*(1-2*t)).normalized()
                # Sample from the outside, discarding hits from close
                # neighbours. Test the growing lip against overgrowth.
                ray=local(outward)
                q=local(origin.lerp(tip,t)+curve*(t*(1-t)))
                span=.005+width*1.383
                p,n,_,_=tree.ray_cast(q+ray*span,-ray,span*1.64)
                if p is None or n.dot(ray)<.433 or p.z<.133: continue
                radius=rng.uniform(.00151,.00246)
                d=(n+.16*ray+rng.uniform(.301,.897)*local(turnAxis)).normalized()
                if d.dot(n)<.37: continue
                if tree.ray_cast(p+n*.000143,d,3.63*radius)[0] is not None: continue
                exposed=.217+.74*t+.43*phase+.263*math.sin(47*p.z+19*p.x)
                kind=2 if rng.random()<(.536 if young else .137)*exposed else 1
                turn=Y.rotation_difference(upright(d)) @ Quaternion(Y,angle)
                turn.normalize()
                groups[kind].append((*upright(p),radius/UNIT,turn.x,turn.y,turn.z,turn.w))
        bm.free()
        print('LOD lateral cups', {k:len(v) for k,v in groups.items()},flush=True)
        return cluster(groups,template,'m76',Path(folder)/'acropora-0.json')
    return cover
