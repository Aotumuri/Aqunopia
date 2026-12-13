"""Curvilinear UVs on a voxel-fused colony of hollow columns."""
import numpy as np


def stem_frame(column,p):
    foot=column.foot
    t=(p[:,2]-foot.y)/column.h
    displacement=.317*column.r*(np.sin(6*t+column.a)-np.sin(column.a))*t
    rise=.74*t+.26*t*t
    x=p[:,0]-(foot.x+column.sweep.x*rise+column.wind.x*displacement)
    y=p[:,1]+foot.z+column.sweep.z*rise+column.wind.z*displacement
    return t,x,y


def tubes(columns):
    def project(mesh,scale):
        xyz=np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',xyz.ravel())
        indices=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',indices)
        face=np.empty(len(mesh.polygons),dtype=np.int32)
        mesh.polygons.foreach_get('loop_start',face)
        counts=np.diff(np.append(face,len(indices)))
        corners=xyz[indices]
        centers=np.add.reduceat(corners,face,axis=0)/counts[:,None]
        best=np.full(len(face),np.inf)
        branch=np.zeros(len(face),dtype=np.int32)
        # Choose a single axis per face even at a confluence. Avoid a
        # projection change every time the normal turns across a ridge.
        for i,c in enumerate(columns):
            t,x,y=stem_frame(c,centers)
            below=np.minimum(t-.02,0)
            above=np.maximum(t-1.012,0)
            d=(np.hypot(x,y)-.811*c.r)**2+(c.h*(above-below))**2
            closer=d<best
            branch[closer]=i
            best=np.minimum(best,d)
        selector=branch.repeat(counts)
        uv=np.zeros((len(corners),2),dtype='f')
        for i,c in enumerate(columns):
            use=selector==i
            t,x,y=stem_frame(c,corners[use])
            radius=np.hypot(x,y)
            uv[use,0]=np.arctan2(y,x)/(2*np.pi)
            # Set aside extra arc length across the rounded lip.
            turn=np.clip((t-.87)/.126,0.,1.)
            roll=turn*turn*(3-2*turn)*(.962*c.r-radius)
            uv[use,1]=(c.h*t+.71*roll)*scale
        # Put the seam on a full number of texture repeats. The two
        # sides meet in the same texel even on the small daughter tubes.
        spans=np.maximum.reduceat(uv[:,0],face)-np.minimum.reduceat(uv[:,0],face)
        uv[:,0]+=((spans>.5).repeat(counts)&(uv[:,0]<0))
        wraps=np.maximum(1,np.rint([c.r*2*np.pi*scale for c in columns]))
        uv[:,0]*=wraps[selector]
        layer=mesh.uv_layers.new(name='uv')
        layer.data.foreach_set('uv',uv.ravel())
        mesh.update()
    return project
