"""Reduce the actual ledge. Preserve the upper surface for attached life."""
import bpy
import bmesh

from anatomy import Anatomy
from bearing import triangular, Bearing
from form import Vector
from strata import spur


def ledge(g,stone):
    # Re-sampling the noise field with fewer rings can put the edge of
    # a fissure on the opposite side of a raised lip. Collapse the same
    # triangular surface instead. Keep the dense normals for the thalli.
    if not g.lod:
        spur(g)
        bearing=triangular(g)
        return bearing,bearing
    base=Anatomy(0)
    spur(base)
    master=triangular(base)
    obj=base.mesh([stone])
    bpy.context.view_layer.objects.active=obj
    edit=bmesh.new()
    edit.from_mesh(obj.data)
    bmesh.ops.remove_doubles(edit,verts=edit.verts[:],dist=.000004)
    edit.to_mesh(obj.data)
    edit.free()
    obj.data.update()
    collapse=obj.modifiers.new('reduce','DECIMATE')
    face=obj.vertex_groups.new(name='crest')
    for v in obj.data.vertices:
        face.add([v.index],min(1.,max(.18,(.016-v.co.z)*9.)),'REPLACE')
    collapse.vertex_group=face.name
    collapse.vertex_group_factor=4.
    collapse.ratio=(0.,.221,.038)[g.lod]
    collapse.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=collapse.name)
    m=obj.data
    g.points(Vector((p.co.x,p.co.z,-p.co.y)) for p in m.vertices)
    for i,value in enumerate(m.color_attributes['Color'].data):
        g.tint[i]=tuple(value.color[:3])
    for face in m.polygons:
        g.face(tuple(face.vertices),0,True)
    for i,uv in enumerate(m.uv_layers.active.data):
        g.uv[m.loops[i].vertex_index]=tuple(uv.uv)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(m)
    return master,Bearing(g)
