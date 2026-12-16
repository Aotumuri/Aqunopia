"""Small Blender mesh builder. Coordinates are metres in right-handed Y-up."""
import math
from pathlib import Path
import bpy
from mathutils import Vector
import numpy as np

TAU = math.tau
X, Y, Z = (Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))


def basis(tangent, prior=None):
    v = tangent.normalized()
    u = prior if prior is not None else X if abs(v.x) < .93 else Y
    a = (u - v * v.dot(u)).normalized()
    return a, v.cross(a)


class Form:
    def __init__(self, lod=0):
        self.lod = lod
        self.verts, self.polys, self.slots, self.smooth = [], [], [], []

    def resolution(self, n):
        return n if n < 9 else max(6, round(n * (1, .61, .31)[self.lod]))

    def points(self, values):
        start = len(self.verts)
        self.verts.extend((x, -z, y) for x, y, z in values)
        return tuple(range(start, len(self.verts)))

    def face(self, indices, material, smooth=False):
        self.polys.append(indices)
        self.slots.append(material)
        self.smooth.append(smooth)

    def stitch(self, a, b, material, smooth=True, closed=True):
        for j in range(0 if closed else 1, len(a)):
            self.face((a[j-1], a[j], b[j], b[j-1]), material, smooth)

    def section(self, p, u, v, rad, n):
        return self.points(p + rad * (u * math.cos(TAU*i/n) + v * math.sin(TAU*i/n))
                           for i in range(n))

    def revolve(self, p, axis, profile, mat, n=48, closed=False, smooth=True):
        p, axis = Vector(p), Vector(axis).normalized()
        u, v = basis(axis)
        n = self.resolution(n)
        rings = [self.section(p + axis * h, u, v, rad, n) for rad, h in profile]
        for i in range(0 if closed else 1, len(rings)):
            self.stitch(rings[i-1], rings[i], mat, smooth)
        if not closed:
            self.face(tuple(reversed(rings[0])), mat)
            self.face(rings[-1], mat)

    def post(self, p, axis, r, length, mat, n=36, bevel=.014):
        half = length * .5
        b = min(r * .31, length * .23, bevel)
        profile = [(r-b, -half), (r, b-half), (r, half-b), (r-b, half)] if b else [(r, -half), (r, half)]
        self.revolve(p, axis, profile, mat, n, smooth=n > 8)

    def ring(self, p, axis, r, width, length, mat, n=64, bevel=.012):
        half = length * .5
        b = min(width * .26, length * .25, bevel)
        inner = r-width
        self.revolve(p, axis, [(inner+b, -half), (r-b, -half), (r, b-half),
                     (r, half-b), (r-b, half), (inner+b, half), (inner, half-b),
                     (inner, b-half)], mat, n, closed=True)

    def tube(self, points, r, mat, n=12, end_caps=True):
        pts = [Vector(p) for p in points]
        u = None
        prev = None
        for i, p in enumerate(pts):
            t = pts[min(len(pts)-1, i+1)]-pts[max(0, i-1)]
            u, v = basis(t, u)
            rad = r[i] if isinstance(r, (tuple, list)) else r
            loop = self.section(p, u, v, rad, self.resolution(n))
            if prev:
                self.stitch(prev, loop, mat)
            elif end_caps:
                self.face(tuple(reversed(loop)), mat)
            prev = loop
        if end_caps:
            self.face(prev, mat)

    def block(self, p, size, mat, cut=.03, axis=Z, u=X, bevel=.012):
        x, y, z = (a*.5 for a in size)
        r = min(cut, x*.86, y*.86)
        # The inset must leave a positive straight edge at both sides of
        # the chamfer. Reserve a quarter of the short land for the cap.
        b = min(bevel, r*.46, z*.36, .75*(min(x, y)-r))
        a, c = basis(axis, u)
        def perimeter(h, d):
            vx, vy = x-d, y-d
            corners = [(vx, vy-r), (vx-r, vy), (r-vx, vy), (-vx, vy-r),
                       (-vx, r-vy), (r-vx, -vy), (vx-r, -vy), (vx, r-vy)]
            return self.points(Vector(p)+a*i+c*j+axis*h for i, j in corners)
        loops = [perimeter(h, d) for h, d in [(-z,b), (b-z,0), (z-b,0), (z,b)]]
        self.face(tuple(reversed(loops[0])), mat)
        for i in range(1,len(loops)):
            self.stitch(loops[i-1], loops[i], mat, False)
        self.face(loops[-1], mat)

    def object(self, label, materials, uv_scale=1.0):
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(self.verts, [], self.polys)
        for material in materials:
            mesh.materials.append(material)
        mesh.polygons.foreach_set('material_index', np.asarray(self.slots, dtype=np.int32))
        mesh.polygons.foreach_set('use_smooth', np.asarray(self.smooth, dtype=bool))
        mesh.update()
        if mesh.validate(verbose=False):
            raise RuntimeError('Invalid topology in ' + label)
        if uv_scale:
            project_uv(mesh, uv_scale)
        obj = bpy.data.objects.new(label, mesh)
        bpy.context.collection.objects.link(obj)
        if uv_scale:
            tri = obj.modifiers.new(name='tri', type='TRIANGULATE')
            tri.keep_custom_normals = True
        return obj


def nearby_planes(mesh,normal):
    """Keep neighbouring microdetail together on the triangulated surface."""
    # Elements on a boundary or non-manifold edge receive their own vote.
    edges=np.empty(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get('edge_index',edges)
    count=np.bincount(edges)
    owner=np.arange(len(normal),dtype=np.int32)
    ids=np.repeat(owner,3)
    opposite=np.bincount(edges,weights=ids)[edges].astype(np.int32)-ids
    adjacent=np.where(count[edges]==2,opposite,ids).reshape((-1,3))
    quality=np.abs(normal)
    initial=plane=quality.argmax(axis=1)
    # No amount of agreement should stretch a pit across an edge-on face.
    feasible=quality>=.49
    axes=np.eye(3,dtype=np.float32)
    for _ in range(6):
        votes=axes[plane[adjacent]].sum(axis=1)
        score=quality+.146*votes+.045*axes[plane]
        plane=np.argmax(np.where(feasible,score,-1),axis=1)
    print('LOD changed planes',int((plane!=initial).sum()),
          'average projection',round(quality[owner,plane].mean(),4),
          'original',round(quality[owner,initial].mean(),4))
    return plane


def project_uv(mesh, scale, continuous=False):
    """Metric box projection for seamless, non-directional baked microdetail."""
    xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', xyz.ravel())
    indices = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get('vertex_index', indices)
    normal = np.empty((len(mesh.polygons), 3), dtype=np.float32)
    mesh.polygons.foreach_get('normal', normal.ravel())
    counts = np.empty(len(mesh.polygons), dtype=np.int32)
    mesh.polygons.foreach_get('loop_total', counts)
    if continuous:
        if not np.all(counts==3):
            raise ValueError('Continuous projection needs triangles')
        axes = nearby_planes(mesh, normal)
    else:
        axes = np.argmax(abs(normal), axis=1)
    plane = np.repeat(axes, counts)
    uv = np.stack([xyz[indices, (plane+i)%3] for i in (1,2)], axis=1)
    layer = mesh.uv_layers.new(name='uv')
    layer.data.foreach_set('uv', (uv*scale).astype('f').ravel())
    mesh.update()


def begin():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(path, animation=False, tangents=True, compressed=False, vertex_color=False, linked=False, attributes=False):
    path = Path(path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.view_layer.update()
    result = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', export_extras=False,
        export_lights=False, export_cameras=False, export_yup=True,
        export_skins=animation, export_animations=animation,
        export_attributes=attributes,
        export_vertex_color='ACTIVE' if vertex_color else 'MATERIAL',
        export_tangents=tangents, export_texcoords=True, export_normals=True,
        export_apply=not (animation or linked), export_materials='EXPORT',
        export_meshopt_compression_enable=compressed, export_meshopt_extension='EXT_meshopt_compression')
    if 'FINISHED' not in result:
        raise RuntimeError('GLB export failed')
    print('FILE', path.name, path.stat().st_size)
