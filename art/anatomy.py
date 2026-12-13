"""Blender skinned mesh helpers. Face forward on +X, left on -Z, dorsal up."""
import math
from pathlib import Path
import bpy
import numpy as np

from form import Form, Vector, Y, TAU, export
from finish import surface

BODY, EDGE, LENS, FIN = range(4)
INK=(.003,.006,.009)
BONE=(.706,.727,.596)
WHITE=(1.,1.,1.)


def blend(a,b,f):
    f=max(0,min(1,f))
    return tuple(i+(j-i)*f for i,j in zip(a,b))


def smooth(a,b,x):
    f=max(0,min(1,(x-a)/(b-a)))
    return f*f*(3.-2.*f)


def spline(table,x):
    """Local cubic interpolation of a measured longitudinal profile."""
    i=0
    while i+2<len(table) and table[i+1][0]<x:
        i+=1
    p,a,b,q=table[max(0,i-1)],table[i],table[i+1],table[min(len(table)-1,i+2)]
    d=b[0]-a[0]
    t=min(1.,max(0.,(x-a[0])/d))
    return tuple((1.-t)*(1.-t)*((1.+2*t)*a[k]+t*d*(b[k]-p[k])/(b[0]-p[0]))+
                 t*t*((3.-2*t)*b[k]-(1.-t)*d*(q[k]-a[k])/(q[0]-a[0]))
                 for k in range(1,len(a)))


def label(i):
    return 'b'+str(i).zfill(2)


def native(p):
    return Vector((p[0],-p[2],p[1]))


def armature(joints):
    rig=bpy.data.armatures.new('r00')
    obj=bpy.data.objects.new('a00',rig)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    for index,parent,p,end in joints:
        bone=rig.edit_bones.new(label(index))
        bone.head=native(p)
        bone.tail=native(end)
        if parent is not None:
            bone.parent=rig.edit_bones[label(parent)]
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def finishes(base):
    # WebGL uses both sides of the thin membrane. Its supporting rays,
    # leading edge and lid remain opaque.
    fin=surface('m03',WHITE,0,.54)
    fin.surface_render_method='BLENDED'
    fin.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.79
    return [base,surface('m01',WHITE,.084,.43),surface('m02',WHITE,.24,.128),fin]


class Anatomy(Form):
    def __init__(self,lod):
        super().__init__(lod)
        self.uv=[]
        self.tint=[]
        self.weights=[]
        self.layer(0)

    def unit_uv(self):
        """Preserve unit coordinates for fin rays evaluated outside sampled maps."""
        # Only unused planar UVs from untextured tubes can be cropped.
        # One outlier changes the packing scale for every primitive.
        protected={i for face,slot in zip(self.polys,self.slots) if slot!=EDGE for i in face}
        for i,(u,v) in enumerate(self.uv):
            if i in protected:
                assert 0<=u<=1 and 0<=v<=1,(i,u,v)
            else:
                self.uv[i]=(min(1.,max(0.,u)),min(1.,max(0.,v)))

    def layer(self,weights,color=WHITE):
        self.factors=weights
        self.color=color

    def points(self,values):
        points=list(values)
        for p in points:
            self.uv.append((p[0]+.51,p[1]+.51))
            self.tint.append(self.color(p) if callable(self.color) else self.color)
            factors=self.factors(p) if callable(self.factors) else self.factors
            self.weights.append({factors:1.} if isinstance(factors,int) else factors)
        return super().points(points)

    def patch(self,n,m,slot,position,color=None,reverse=False,seal=False,uv=None):
        last=None
        for j in range(m+1):
            v=j/m
            loop=[]
            for i in range(n+1):
                u=i/n
                p=position(u,v)
                loop.extend(self.points([p]))
                self.uv[-1]=uv(u,v) if uv else (u,v)
                if color:
                    self.tint[-1]=color(u,v)
            if reverse:
                loop.reverse()
            if last is not None:
                self.stitch(last,loop,slot,True,False)
            elif seal:
                self.face(tuple(reversed(loop[:-1])),slot,True)
            last=loop
        if seal:
            self.face(last[:-1],slot,True)

    def lens(self,p,r,color=INK,sides=20):
        def at(u,v):
            a,b=TAU*u,(v-.5)*3.132
            return p+Vector((r[0]*math.cos(a)*math.cos(b),r[1]*math.sin(b),
                             -r[2]*math.sin(a)*math.cos(b)))
        n=self.resolution(sides)
        self.patch(n,max(4,n//2),LENS,at,lambda u,v:color,seal=True)

    def mesh(self,materials,occlusion=0.):
        assert len(self.tint)==len(self.verts)==len(self.weights)
        obj=self.object('g01',materials,uv_scale=None)
        mesh=obj.data
        indices=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',indices)
        uv=mesh.uv_layers.new(name='uv')
        uv.data.foreach_set('uv',np.asarray(self.uv,dtype='f')[indices].ravel())
        layer=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        rgba=np.ones((len(self.tint),4),dtype='f')
        rgba[:,:3]=np.asarray(self.tint,dtype='f')
        if occlusion:
            rgba[:,3]=accessibility(obj,occlusion)
        layer.data.foreach_set('color',np.clip(rgba,0,1).ravel())
        mesh.color_attributes.active_color=layer
        bpy.context.view_layer.objects.active=obj
        tri=obj.modifiers.new('tri','TRIANGULATE')
        bpy.ops.object.modifier_apply(modifier=tri.name)
        assert len(mesh.vertices)==len(self.weights)
        return obj

    def publish(self,materials,path,occlusion=0.):
        obj=self.mesh(materials,occlusion)
        print('LOD',self.lod,len(obj.data.vertices),'vertices',len(obj.data.polygons),'triangles',flush=True)
        export(Path(path),vertex_color=True)

    def bind(self,materials,joints,path,occlusion=0.):
        obj=self.mesh(materials,occlusion)
        mesh=obj.data
        rig=armature(joints)
        groups={i:obj.vertex_groups.new(name=label(i)) for i,*_ in joints}
        for v,factors in enumerate(self.weights):
            assert 0<len(factors)<=4 and min(factors.values())>=0
            total=sum(factors.values())
            assert total>0
            for index,w in factors.items():
                if w>0:
                    groups[index].add([v],w/total,'REPLACE')
        obj.parent=rig
        obj.modifiers.new('skin','ARMATURE').object=rig
        mesh.update()
        if mesh.validate(verbose=True):
            raise RuntimeError('Invalid weighted mesh')
        print('LOD',self.lod,len(self.verts),'vertices',len(joints),'bones',flush=True)
        # Skins are exported in rest position. The simulation drives the
        # authored joints rather than a baked, constantly repeating clip.
        export(Path(path),animation=True,vertex_color=True)


def accessibility(obj,radius):
    """Store short range light access in vertex alpha on opaque skin."""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    tree=BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())
    directions=[]
    for i in range(34):
        z=(i+.5)/17-1.
        r=math.sqrt(1.-z*z)
        directions.append(Vector((math.cos(i*2.39996)*r,math.sin(i*2.39996)*r,z)))
    results=[]
    for v in obj.data.vertices:
        n=v.normal
        sides=[0.,0.]
        total=[.0001,.0001]
        # Thin folds can be seen on either side. Use the outward hemisphere
        # with the greater access to incident light.
        origins=(v.co+n*.00072,v.co-n*.00072)
        for d in directions:
            cosine=n.dot(d)
            j=int(cosine<0)
            total[j]+=abs(cosine)
            hit=tree.ray_cast(origins[j],d,radius)[3]
            sides[j]+=abs(cosine)*(1. if hit is None else hit/radius)
        k=max(a/b for a,b in zip(sides,total))
        results.append(.036+.964*min(1.,k*1.067)**1.56)
    return results
