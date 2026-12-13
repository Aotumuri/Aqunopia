"""Fuse tissue at every fork, then simplify the untextured exterior."""
import bpy
import math
from mathutils import Vector
from mathutils.noise import noise
from anatomy import Anatomy, blend, smooth
from bladder import AXIS
from colony import fuse, apply, outer_surface
from haptera import clasp


def skin(x,y,z,n):
    # Pale growing ends beneath darker older shoots. Interrupt the
    # smooth gradient with scars and patches of inherited pigmentation.
    p=Vector((x*21.,y*17.,z*21.))
    f=noise(p,noise_basis='PERLIN_NEW')
    c=noise(p*2.07,noise_basis='PERLIN_NEW')
    a=math.hypot(x,z)
    weather=smooth(.054,.349,a+f*.207-.104*math.sin(x*26.+z*9.))
    patina=blend((.112,.059,.067),(.748,.62,.46),weather)
    tips=smooth(.186,.367,a+.072*c+.088*f-.078*math.cos(z*41.-19*x))
    hue=blend(patina,(.981,.896,.517),tips)
    k=.624+.319*smooth(-.86,.54,n)+.311*c+.167*f
    return tuple(k*w for w in hue)


def cast(rock):
    form=Anatomy(0)
    clasp(form,rock)
    obj=fuse(form,.00231)
    apply(obj,'TRIANGULATE')
    master=obj.data
    master.use_fake_user=True
    shells=[]
    for count,step in ((44700,0.),(8630,.00497),(1280,.0127)):
        obj.data=master.copy()
        if step:
            # Close sub-pixel holes first. Collapsing edges through a
            # thicket of tiny loops leaves paper-thin bridges at range.
            if step>.01:
                apply(obj,'DISPLACE',direction='NORMAL',strength=step*.341,mid_level=0.)
            obj.data.remesh_voxel_size=step
            bpy.ops.object.voxel_remesh()
            outer_surface(obj.data)
            apply(obj,'SMOOTH',factor=.6,iterations=2)
            apply(obj,'TRIANGULATE')
        apply(obj,'DECIMATE',ratio=min(1.,count/len(obj.data.polygons)),use_collapse_triangulate=True)
        mesh=obj.data
        mesh.update()
        if mesh.validate(verbose=True):
            raise RuntimeError('Invalid holdfast')
        verts=[(v.co.x,v.co.z,-v.co.y,v.normal.z) for v in mesh.vertices]
        shells.append((verts,[tuple(f.vertices) for f in mesh.polygons]))
        obj.data=master
        bpy.data.meshes.remove(mesh)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(master)
    return shells


def attach(g,shells):
    vertices,triangles=shells[g.lod]
    first=len(g.verts)
    for x,y,z,normal in vertices:
        i,=g.points([Vector((x,y,z))])
        g.tint[i]=skin(x,y,z,normal)
        g.uv[i]=(x*7.25+y*.719,z*7.25+y*1.814)
    for tri in triangles:
        g.face(tuple(first+k for k in tri),AXIS,True)
