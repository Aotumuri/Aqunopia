"""A bearing surface built from the actual triangles in each rock tier."""
from mathutils.bvhtree import BVHTree
from form import Y, Vector


class Bearing:
    def __init__(self,g):
        # Form stores points in Blender's Z-up frame. Work here in the
        # same Y-up frame as the roots so depth samples match the mesh.
        verts=[(x,y,-z) for x,z,y in g.verts]
        self.bvh=BVHTree.FromPolygons(verts,g.polys,all_triangles=True)

    def contact(self,p):
        x,z=p.x,p.z
        for _ in range(10):
            q,normal,_,_=self.bvh.ray_cast((x,1.,z),-Y,2.)
            if q is not None:
                return q,normal if normal.y>0 else -normal
            x*=.931
            z*=.931
        raise ValueError('Root outside attachment rock')


def triangular(g):
    # Fix the diagonals before any placement. Leave the small end
    # patches centred on the pole instead of spanning them by a fan
    # from a single boundary vertex.
    faces,slots,smoothing=g.polys,g.slots,g.smooth
    g.polys,g.slots,g.smooth=[],[],[]
    for face,slot,soft in zip(faces,slots,smoothing):
        if len(face)==4:
            a,b,c,d=face
            g.face((a,b,c),slot,soft)
            g.face((a,c,d),slot,soft)
            continue
        centre=sum((Vector(g.verts[i]) for i in face),Vector())/len(face)
        k,=g.points([Vector((centre.x,centre.z,-centre.y))])
        g.uv[k]=tuple(sum(g.uv[j][d] for j in face)/len(face) for d in range(2))
        g.tint[k]=tuple(sum(g.tint[j][d] for j in face)/len(face) for d in range(3))
        for i,j in enumerate(face):
            g.face((face[i-1],j,k),slot,soft)
    return Bearing(g)
