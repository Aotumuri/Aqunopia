"""Register each remeshed shelf to its upper and lower parent surfaces."""
import numpy as np
from mathutils.bvhtree import BVHTree
from form import nearby_planes


def radial(tris,entries,indices):
    centerX,centerZ,width,sx,sz,sweep=entries[np.abs(indices)].T
    x,y,z=tris.transpose(2,0,1)
    along=(x-centerX[:,None])*sx[:,None]+(-y-centerZ[:,None])*sz[:,None]
    across=((x-centerX[:,None])*sz[:,None]+(y+centerZ[:,None])*sx[:,None])/sweep[:,None]
    q=np.arctan2(across,along)
    span=np.hypot(along,across)/width[:,None]
    t=span/(.891+.173*np.cos(q))
    wrapped=np.ptp(q,axis=1)>np.pi
    q=np.where(wrapped[:,None] & (q<0),q+2*np.pi,q)
    u=q/(2*np.pi)*np.rint(width*53)[:,None]
    v=.049+.466*(t-.324)
    uv=np.stack([u,v],axis=2)
    # Use the fan field only near a well-lit, shallowly sloping edge.
    # A radial texture near the origin collapses an entire ring to a point.
    edges=np.roll(tris,1,axis=1)-tris
    pattern=(np.roll(uv,1,axis=1)-uv)*[.104,.627]
    ratio=np.sum(pattern**2,axis=2)/np.maximum(np.sum(edges**2,axis=2),1.e-10)
    valid=(indices>0) & (t.min(axis=1)>.317) & (t.max(axis=1)<1.24)
    # Equal edge lengths can still flatten a steep lip to a sliver.
    # Compare the area of each projected triangle to its area in space.
    determinant=pattern[:,0,0]*pattern[:,1,1]-pattern[:,0,1]*pattern[:,1,0]
    area=np.linalg.norm(np.cross(edges[:,0],edges[:,1]),axis=1)
    clear=np.abs(determinant)>.32*area
    return uv,valid & clear & (ratio.min(axis=1)>.143) & (ratio.max(axis=1)<10.)


def field(tris,plane):
    # The second half repeats a field with a guard band on both sides.
    # Collapse the footprint only on exceptionally large distant triangles.
    i=np.arange(len(tris))
    u=tris[i,:,(plane+1)%3]*8.3
    v=tris[i,:,(plane+2)%3]*8.3
    center=(v.max(axis=1)+v.min(axis=1))*.5
    local=v-np.round(center)[:,None]
    bound=np.maximum(1.,np.max(np.abs(local),axis=1)*1.137)
    v=.75+.25*local/bound[:,None]
    return np.stack([u,v],axis=2)


class Fans:
    def __init__(self):
        self.plates=[]
        self.tags=[]

    def tag(self,g,index):
        self.tags.extend([index]*(len(g.polys)-len(self.tags)))

    def build(self,g):
        self.tree=BVHTree.FromPolygons(g.verts,g.polys)
        self.entries=np.array([self.plates[0],*self.plates],dtype='f')
        assert len(g.polys)==len(self.tags)
        return self

    def leaf(self,p):
        return self.tags[self.tree.find_nearest(p)[2]]

    def unwrap(self,mesh,scale):
        faces=len(mesh.polygons)
        xyz=np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',xyz.ravel())
        normal=np.empty((faces,3),dtype='f')
        mesh.polygons.foreach_get('normal',normal.ravel())
        ids=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',ids)
        assert len(ids)==3*faces
        tags=np.array([self.leaf(p.center) for p in mesh.polygons],dtype=np.int32)
        tris=xyz[ids].reshape((faces,3,3))
        fan,edge=radial(tris,self.entries,tags)
        top=(tags>0) & (normal[:,2]>.474)
        rest=field(tris,nearby_planes(mesh,normal))
        uv=np.where((top & edge)[:,None,None],fan,rest)
        print('LOD radiating',np.sum(top & edge),'from',np.sum(top),'upward',flush=True)
        assert np.all(np.isfinite(uv))
        layer=mesh.uv_layers.new(name='uv')
        layer.data.foreach_set('uv',uv.astype('f').ravel())
        mesh.update()
