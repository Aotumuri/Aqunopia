"""Project octocoral colonies onto their decimated surface at each level."""
import json
import math
from pathlib import Path
from random import Random
import bpy
import bmesh
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree
from form import TAU, Y
from finish import surface
from corolla import UNIT, template

sin,cos=math.sin,math.cos


def local(p):
    return Vector((p.x,-p.z,p.y))


def candidates(shoots):
    rng=Random(89631)
    ends=Random(63142)
    for path,radii,rank in shoots:
        # Most mouths occur beside the axis, with a looser arrangement
        # on the sheltered side and gaps concentrated along older limbs.
        if rng.random()>(.89 if rank==1 else .96):
            continue
        twist=rng.uniform(-.96,.96)
        side=rng.choice((-1,1))
        if ends.random()<.708:
            tip=local(path[-1]-path[-3]).normalized()
            yield local(path[-1]),tip,ends.randrange(1<<29)
        for i in range(2,len(path)-2):
            p=local(path[i])
            if rng.random()<.056 or p.z<.18:
                continue
            tangent=local(path[i+1]-path[i-1]).normalized()
            edge=Vector((tangent.z,0,-tangent.x)).normalized()
            side=-side
            normal=(side*edge+tangent.cross(edge)*(twist+rng.uniform(-.88,.88))).normalized()
            yield p+normal*radii[i],normal,rng.randrange(1<<29)
            if rng.random()<.825:
                other=(-side*edge+.441*tangent.cross(edge)).normalized()
                yield p+other*radii[i]-.002*tangent,other,rng.randrange(1<<29)


def upright(p):
    return Vector((p.x,p.z,-p.y))


def placement(tree,q,direction,seed,lod):
    p,n,_,_=tree.find_nearest(q,.0035)
    if p is None or n.dot(direction)<.48:
        return
    rng=Random(seed)
    radius=rng.uniform(.00132,.00239)
    # Adjacent branches can be feeding or resting together. Avoid
    # identical states all along a branch, or uniform independent noise.
    patch=sin(19*p.x+13*p.z)+.42*cos(47*p.z-9*p.y)
    feeding=rng.random()+.41*patch
    kind=1 if feeding<.504 else 2 if feeding>.73 else 3
    if lod and (kind==1 or radius<.00163):
        return
    d=(.72*n+.28*direction).normalized()
    if tree.ray_cast(p+n*.00023,d,radius*(1.36 if kind==1 else 3.4))[0] is not None:
        return
    normal=upright(d)
    rotation=Y.rotation_difference(normal) @ Quaternion(Y,rng.random()*TAU)
    rotation.normalize()
    row=(*upright(p),radius/UNIT,rotation.x,rotation.y,rotation.z,rotation.w)
    return 0 if lod else kind,row


def polyps(shoots,folder):
    sites=list(candidates(shoots))

    def cover(mesh,lod):
        if lod==2: return
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        tree=BVHTree.FromBMesh(bm)
        groups={}
        for q,direction,seed in sites:
            result=placement(tree,q,direction,seed,lod)
            if result:
                kind,row=result
                groups.setdefault(kind,[]).append(row)
        bm.free()
        print('LOD crowns',lod,len(sites),{k:len(v) for k,v in groups.items()},flush=True)
        path=Path(folder)/('lacewing-'+str(lod)+'.json')
        return cluster(groups,template,'m71',path)
    return cover


def cluster(groups,template,material_id,path):
    material=surface(material_id,(1.,1.,1.),0.,.586)
    objects=[template(kind,material) for kind in sorted(groups)]
    records={obj.name:groups[int(obj.name[-1])] for obj in objects}
    path.write_text(json.dumps(records,separators=(',',':')))

    def release():
        for obj in objects:
            geometry=obj.data
            bpy.data.objects.remove(obj,do_unlink=True)
            bpy.data.meshes.remove(geometry)
        bpy.data.materials.remove(material)

    return release
