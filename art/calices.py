"""Project small octocoral buds onto the decimated branch at each level."""
import math
from random import Random
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from form import TAU, basis

sin,cos=math.sin,math.cos


def local(p):
    return Vector((p.x,-p.z,p.y))


def candidates(shoots):
    rng=Random(89631)
    for path,radii,rank in shoots:
        # Most mouths occur beside the axis, with a looser arrangement
        # on the sheltered side and gaps concentrated along older limbs.
        if rng.random()>(.89 if rank==1 else .96):
            continue
        twist=rng.uniform(-.96,.96)
        side=rng.choice((-1,1))
        for i in range(2,len(path)-2):
            p=local(path[i])
            if rng.random()<.084 or p.z<.18:
                continue
            tangent=local(path[i+1]-path[i-1]).normalized()
            edge=Vector((tangent.z,0,-tangent.x)).normalized()
            side=-side
            normal=(side*edge+tangent.cross(edge)*(twist+rng.uniform(-.88,.88))).normalized()
            yield p+normal*radii[i],normal,rng.randrange(1<<29)
            if rng.random()<.57:
                other=(-side*edge+.441*tangent.cross(edge)).normalized()
                yield p+other*radii[i]-.002*tangent,other,rng.randrange(1<<29)


def flower(bm,colors,p,normal,seed,lod):
    rng=Random(seed)
    s=rng.uniform(.00107,.00228)
    bud=rng.random()
    if lod and (s<.0021 or bud<.63):
        return
    u,v=basis(normal)
    base=p-normal*(s*.47)
    k=rng.uniform(.41,.86)
    stem=(.34*k,.042*k,.061*k,1.)
    lip=(.76*k,.313*k,.241*k,1.)
    tip=(.916*k,.743*k,.613*k,1.)
    height=rng.uniform(.68,1.37)
    # Expanded polyps have eight tentacles. Folded mouths sit lower and
    # have a denser dark centre, flush with the outer tissue.
    open_mouth=not lod and bud>.748 and s>.00162
    count=8 if open_mouth else 5
    twist=rng.random()*TAU
    rings=[]
    for h,r,tint in [(0,1.05,stem),(height+.33,.87,lip if bud<.45 else tip)]:
        ring=[]
        for j in range(count):
            a=j*TAU/count+twist+h*.23
            x=base+s*(normal*h+r*(u*cos(a)+v*sin(a)))
            vertex=bm.verts.new(x)
            vertex[colors]=tint
            ring.append(vertex)
        if rings:
            for j in range(count):
                face=bm.faces.new([rings[0][j-1],rings[0][j],ring[j],ring[j-1]])
                face.smooth=True
        rings.append(ring)
    center=bm.verts.new(base+normal*s*(height+.34))
    center[colors]=stem
    for j in range(count):
        if not open_mouth:
            bm.faces.new([ring[j-1],ring[j],center]).smooth=True
        else:
            a=(j-.5)*TAU/count+twist+(height+.33)*.23
            arm=(u*cos(a)+v*sin(a))
            t=rng.uniform(1.33,2.21)
            end=bm.verts.new(center.co+s*(arm*t+normal*rng.uniform(1.326,2.737)))
            end[colors]=tip
            ridge=bm.verts.new(center.co+s*(arm*1.262+normal*1.12))
            ridge[colors]=lip
            bm.faces.new([ring[j-1],ring[j],end])
            bm.faces.new([ring[j],ridge,end])
            bm.faces.new([ridge,ring[j-1],end])
            bm.faces.new([ring[j-1],ridge,center])
            bm.faces.new([ridge,ring[j],center])


def polyps(shoots):
    sites=list(candidates(shoots))

    def cover(mesh,lod):
        if lod==2: return
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        tree=BVHTree.FromBMesh(bm)
        colors=bm.verts.layers.float_color['Color']
        for q,direction,seed in sites:
            p,n,_,_=tree.find_nearest(q,.0035)
            if p is None or n.dot(direction)<.48: continue
            flower(bm,colors,p,n,seed,lod)
        print('LOD buds',lod,len(sites),len(bm.verts)-len(mesh.vertices),flush=True)
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
    return cover
