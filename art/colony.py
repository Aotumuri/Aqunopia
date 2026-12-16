"""Blender authoring for fused sessile growth. Local vertical is Z in Blender."""
import math
import time
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import numpy as np
from form import project_uv, export


def apply(obj, kind, **attrs):
    bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new(name=kind, type=kind)
    for k,v in attrs.items():
        setattr(mod,k,v)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def outer_surface(mesh):
    """Discard small enclosed bubbles trapped where multiple rods unite."""
    edges=np.empty((len(mesh.edges),2),dtype=np.int32)
    mesh.edges.foreach_get('vertices',edges.ravel())
    a,b=edges.T
    roots=np.arange(len(mesh.vertices),dtype=np.int32)
    while True:
        low,high=np.minimum(roots[a],roots[b]),np.maximum(roots[a],roots[b])
        if np.array_equal(low,high):
            break
        np.minimum.at(roots,high,low)
        roots=roots[roots]
    counts=np.bincount(roots)
    main=np.argmax(counts)
    if np.count_nonzero(counts)==1:
        return
    extra=np.flatnonzero(roots!=main)
    print('LOD internal islands',np.count_nonzero(counts)-1,'vertices',len(extra),flush=True)
    if len(extra)>.012*len(roots):
        raise RuntimeError('Detached growth')
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[bm.verts[i] for i in extra],context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def fuse(form, step):
    obj=form.object('g01', [], uv_scale=None)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    obj.data.remesh_voxel_size=step
    obj.data.use_remesh_preserve_volume=True
    bpy.ops.object.voxel_remesh()
    outer_surface(obj.data)
    apply(obj,'SMOOTH',factor=.78, iterations=4)
    print('LOD fused',len(obj.data.polygons),'faces',flush=True)
    return obj


def coordinates(points):
    tree=KDTree(len(points))
    for i,p in enumerate(points):
        tree.insert((p.x,-p.z,p.y),i)
    tree.balance()
    return tree


def canopy(geometry):
    """Ray-bake sky accessibility in the high mesh, shared by all detail levels."""
    bpy.context.view_layer.update()
    tree=BVHTree.FromObject(geometry,bpy.context.evaluated_depsgraph_get())
    rays=[]
    for i in range(23):
        z=(i+.5)/23*1.56-.56
        r=math.sqrt(1-z*z)
        rays.append(Vector((math.cos(i*2.39996)*r,math.sin(i*2.39996)*r,z)))

    def exposure(p,n):
        received,total=0.,0.
        start=p+n*.0037
        for d in rays:
            cosine=n.dot(d)
            if cosine<=0:
                continue
            total+=cosine
            distance=tree.ray_cast(start,d,.22)[3]
            received+=cosine*(1 if distance is None else min(1.,distance*5.))
        return received/max(total,.01)
    return exposure


def bake(obj,color,exposure):
    mesh=obj.data
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    mesh.update()
    rgb=np.ones((len(mesh.vertices),4),dtype='f')
    for v in mesh.vertices:
        p,n=v.co,v.normal
        rgb[v.index,:3]=color(p,n,exposure(p,n))
    layer=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',np.clip(rgb,0,1).ravel())
    mesh.color_attributes.active_color=layer
    mesh.update()


def publish(obj, folder, name, material, color, limits, scale, decorate=None, unwrap=project_uv, tangents=True):
    start=time.monotonic()
    apply(obj,'TRIANGULATE')
    # The sculpt contains no UV or material edges. Collapse in object space
    # before projecting microdetail or baking the inaccessible inner branches.
    exposure=canopy(obj)
    master=obj.data
    master.name='master'
    master.use_fake_user=True
    for lod,limit in enumerate(limits):
        obj.data=master.copy()
        apply(obj,'DECIMATE',ratio=min(1,limit/len(master.polygons)), use_collapse_triangulate=True)
        mesh=obj.data
        mesh.name='s01'
        mesh.update()
        if mesh.validate(verbose=True):
            raise RuntimeError('Mesh validation failed after collapse')
        mesh.materials.append(material(lod))
        bake(obj,color,exposure)
        release=decorate(mesh,lod) if decorate else None
        unwrap(mesh,scale)
        path=Path(folder)/(name+'-'+str(lod)+'.glb')
        if mesh.validate(verbose=True):
            raise RuntimeError('Invalid data after baking')
        try:
            export(path,vertex_color=True,tangents=tangents)
        finally:
            if release:
                release()
        print('LOD',lod,'triangles',len(mesh.polygons), 'time',round(time.monotonic()-start,2),
              'bytes',path.stat().st_size,flush=True)
        obj.data=master
        bpy.data.meshes.remove(mesh)
