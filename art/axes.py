"""Branch-local coordinates and axial mouths for reef builders."""
import math
import numpy as np
from mathutils.kdtree import KDTree
from form import basis, TAU, Vector


def radial(angle,span=1):
    return Vector((span*math.cos(angle),0,span*math.sin(angle)))


def blender(p):
    return p.x,-p.z,p.y


def project_junctions(corners,uv,scale):
    """Use a metric projection where a branch frame collapses at a joint."""
    # Bound dilation in every direction, including shear along the
    # diagonal. For a good mapping the UV metric lies between two scaled
    # copies of the surface metric in the positive semidefinite order.
    def metric(p):
        a,b,c=p.astype('d').reshape((-1,3,p.shape[1])).transpose((1,0,2))
        e,f=b-a,c-a
        return np.stack([(u*v).sum(axis=1) for u,v in ((e,e),(e,f),(f,f))])

    def positive(g):
        a,b,c=g
        return (a>0)&(c>0)&(a*c>b*b)

    world=metric(corners)*scale**2
    texture=metric(uv)
    valid=positive(texture-.414**2*world)&positive(2.14**2*world-texture)
    bad=np.repeat(~valid,3)
    triangles=corners.reshape((-1,3,3))[~valid]
    a,b,c=triangles.transpose((1,0,2))
    axes=np.argmax(np.abs(np.cross(b-a,c-a)),axis=1).repeat(3)
    where=np.flatnonzero(bad)
    for i in range(2):
        uv[bad,i]=corners[where,(axes+i+1)%3]*scale
    if not np.isfinite(uv).all():
        raise RuntimeError('Invalid branch UV')
    print('LOD junctions',len(triangles),'of',len(valid),flush=True)


class Axes:
    def __init__(self,g):
        self.g=g
        self.axes=[]
        self.tips=[]
        self.shoots=[]
        self.pores=[]

    def support(self,points,thickness,n=13):
        self.g.tube(points,thickness,0,n)
        for a,b,w in zip(points,points[1:],thickness):
            axis=(b-a).normalized()
            u,v=basis(axis)
            self.axes.append((a,axis,u,v,(b-a).length,w,0.))

    def crown(self,origin,tip,width,bulge,angle,rows,fat=False):
        # A living branch is scalloped around each whorl of radials.
        # Constrict the neck of the single terminal opening. Continue
        # the shell inside the lip to enclose a narrow recessed throat.
        axis=(tip-origin).normalized()
        arm,flank=basis(axis,radial(angle))
        h=(tip-origin).length
        self.axes.append((origin,axis,arm,flank,h,width,angle))
        self.tips.append(tip)
        self.shoots.append((origin,tip,width))
        n=36
        last=None
        def ring(f,level,k=0):
            nonlocal last
            p=origin+axis*(h*f)
            pts=[]
            for j in range(n):
                a=j*TAU/n
                twist=.49*math.sin(f*9+angle+a)+angle
                tooth=math.cos((10 if fat else 8)*a+twist)
                high=(f*rows+.14*tooth+.18*math.sin(a*4+angle-f*7))*TAU
                lip=(.512+.324*tooth)*(.69*math.sin(high)-.26*math.sin(2*high+.7))+.413*tooth
                irregular=.087*math.sin(3*a+2*f+angle)+.057*math.sin(5*a+6*f)
                r=width*level*(1+irregular+bulge*k*lip)
                pts.append(p+(arm*math.cos(a)+flank*math.sin(a))*r)
            loop=self.g.points(pts)
            if last is None:
                self.g.face(tuple(reversed(loop)),0)
            else:
                self.g.stitch(last,loop,0)
            last=loop
        steps=max(9,min(49,round(rows*4)))
        for j in range(steps):
            f=j/steps
            # A fresh axial dome is broader in the compact growth form.
            k=math.sin(min(1,f/.22)*math.pi/2)
            swell=.092*math.sin(math.pi*f)
            ring(f*(1-width*.58/h),1.19-(.586 if fat else .714)*f+swell,k)
        for dy,r in [(-.61,.67),(-.414,.61),(-.16,.505),(-.035,.389),(0,.273),
                     (-.031,.228),(-.104,.174),(-.464,.148),(-.507,.084)]:
            ring(1+dy*width/h,r)
        self.g.face(last,0)
        self.pores.append(tip-axis*.341*width)

    def unwrap(self,mesh,scale):
        # V follows growth. Pick the closest skeleton by the face centre
        # so an individual triangle never straddles two local frames.
        samples=[]
        for i,(p,d,_,_,h,r,_) in enumerate(self.axes):
            n=max(2,math.ceil(h/(r*.548)))
            for j in range(n+1):
                samples.append((blender(p+d*(j*h/n)),i))
        tree=KDTree(len(samples))
        for p,i in samples:
            tree.insert(p,i)
        tree.balance()
        xyz=np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',xyz.ravel())
        index=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',index)
        corner=xyz[index]
        centers=corner.reshape((-1,3,3)).mean(axis=1)
        chosen=np.fromiter((tree.find(p)[1] for p in centers),dtype=np.int32).repeat(3)
        frame=np.asarray([[blender(x) for x in a[:4]] for a in self.axes],dtype='f')
        origin,axis,u,v=frame[chosen].transpose((1,0,2))
        q=corner-origin
        a,b,y=[np.sum(q*d,axis=1) for d in (u,v,axis)]
        uv=np.empty((len(corner),2),dtype='f')
        uv[:,0]=np.arctan2(b,a)/TAU
        spans=np.ptp(uv[:,0].reshape((-1,3)),axis=1)
        uv[:,0]+=(spans>.5).repeat(3)&(uv[:,0]<0)
        lengths=np.asarray([x[4] for x in self.axes])[chosen]
        radii=np.asarray([x[5] for x in self.axes])[chosen]
        turn=np.clip((y-lengths+1.2*radii)/radii,0,1)
        uv[:,1]=scale*(y+turn*(.56*radii-np.hypot(a,b)))
        uv[:,0]*=np.maximum(1,np.rint(radii*TAU*scale))
        project_junctions(corner,uv,scale)
        channel=mesh.uv_layers.new(name='uv')
        channel.data.foreach_set('uv',uv.ravel())
        mesh.update()
