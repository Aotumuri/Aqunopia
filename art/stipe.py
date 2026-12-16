"""Fluted stipes with a continuous seam and old insertion scars."""
import math
from form import TAU, basis
from anatomy import Anatomy, blend, smooth
from bladder import AXIS, along, radial
from sac import SAC_U


class Thallus(Anatomy):
    def mesh(self,materials,occlusion):
        obj=super().mesh(materials,occlusion)
        # Unwrap the closing faces at the corner level. The vertex
        # normals still pass smoothly across the narrow seam.
        uv=obj.data.uv_layers.active.data
        for face in obj.data.polygons:
            if face.material_index!=AXIS:
                continue
            corners=[uv[i].uv for i in face.loop_indices]
            band=SAC_U if corners[0].x>SAC_U-.5 else 0.
            if max(c.x for c in corners)-min(c.x for c in corners)>.5:
                for c in corners:
                    if c.x<band+.5:
                        c.x+=1.
        return obj


def cord(g,path,width,taper,phase,trail=False,bud=False):
    # Parallel transport around the axis, with an uneven elliptical
    # cross section. Keep circumference continuous across the seam.
    n=((10,6,3) if trail else (15,7,3))[g.lod]
    last=lateral=None
    distance=0.
    count=len(path)-1
    for i,p in enumerate(path):
        if i: distance+=(p-path[i-1]).length
        t=i/count
        heading=path[min(i+1,count)]-path[max(i-1,0)]
        lateral,across=basis(heading,lateral)
        old=0. if trail else 1.-smooth(.037,.47,t)
        pulse=.69*math.sin(t*16.61+phase)+.31*math.sin(t*41.8)
        r=width*(1.-t*taper)*(1.+.117*pulse)*(1.+.327*g.lod)
        tone=blend((.781,.729,.503),(.29,.241,.176),old)
        if bud:
            # Ease the final collar into the unbranched growing point.
            # Keep the coarse end wide enough to cover a quantization cell.
            fresh=smooth(.951,1.,t)
            r*=1.-(.356 if not trail else .138)*fresh
            tone=blend(tone,(1.,.941,.661),fresh)
        loop=[]
        for j in range(n):
            u=j/n
            a=u*TAU
            wrinkle=math.sin(5.*a+t*24.+phase)*.059+math.sin(3.*a-t*17.)*.033
            q=math.cos(a)*lateral+.921*math.sin(a)*across
            k,=g.points([p+r*q*(1.+wrinkle)])
            stain=.783+.184*pulse+.091*math.sin(3.*a+54.*t+phase)
            g.tint[k]=tuple(v*stain for v in tone)
            g.uv[k]=(u,distance*21.+phase*.63)
            loop.append(k)
        if last is None:
            g.face(list(reversed(loop)),AXIS)
        else:
            g.stitch(last,loop,AXIS)
        last=loop
    if bud:
        # A small terminal bud cannot carry nearly collinear triangles
        # in the outermost ring after position quantization.
        tip,=g.points([path[-1]+heading.normalized()*width*.73])
        g.uv[tip]=(.5,g.uv[last[0]][1])
        g.tint[tip]=g.tint[last[0]]
        for j in range(n):
            g.face((last[j-1],last[j],tip),AXIS,True)
    else:
        g.face(last,AXIS)


def scars(g,path,phase):
    if g.lod: return
    # Broken lateral shoots. Their sealed, darkened ends are deliberately
    # asymmetric. Keep the first ring inside the supporting stipe.
    for j in range(11):
        t=max(.004,.012+j*.031+.018*math.cos(4.14*j+phase))
        theta=phase+2.47*j
        origin=along(path,t)
        up=(along(path,t+.003)-origin).normalized()
        out,across=basis(up,radial(theta))
        reach=.000687+.000462*(1.+math.cos(theta*7.15))
        def point(u,v):
            angle=u*TAU
            extent=reach*v+.00013*v**3*math.sin(4.*angle+theta)
            r=.000273*(1.-.254*v+.213*math.cos(v*6.1))
            return origin+out*extent+up*extent*(.31+.6*v-.637*math.sin(theta)*v*v)+r*(up*math.cos(angle)-across*math.sin(angle))
        def tint(u,v):
            return blend((.36,.321,.16),(.067,.046,.024),v)
        g.patch(8,5,AXIS,point,tint,seal=True,uv=lambda u,v:(u,.23*j+.136*v))
