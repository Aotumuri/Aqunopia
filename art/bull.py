"""A canopy carried by a single long tapered stipe and one terminal float."""
from pathlib import Path
import sys
import math
import random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin, Vector, Y, TAU
from anatomy import Anatomy, blend, spline, smooth
from bladder import along, radial, AXIS, BLADE
from bullskin import cortex, ribbon

# All lengths in units of one grown plant. The upper stipe slowly
# thickens before opening into the hollow float.
GIRTH=[(0.,.00033),(.08,.000267),(.46,.000396),(.78,.00059),
       (.91,.000862),(.951,.00106),(.961,.00145),(.963,.00274),
       (.965,.00349),(.968,.00363),(.970,.00298),(.971,.00216),(.972,.00081)]


def axis(h):
    x=.068*h*h+.026*h*math.sin(h*7.2)+.004*h*math.sin(h*17.31)
    z=.019*h*math.cos(h*9.8)+.007*h*math.sin(h*12.3)
    return Vector((x,h,z))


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
            if max(c.x for c in corners)-min(c.x for c in corners)>.5:
                for c in corners:
                    if c.x<.5:
                        c.x+=1.
        return obj


def support(g):
    # Allocate most rings to the flotation chamber. Its lower wall
    # and upper collar form one surface with the exposed stalk.
    count,neck,n=((83,24,27),(41,12,11),(21,6,5))[g.lod]
    h=[.936*i/count for i in range(count)]
    h.extend(.936+.036*(1.-(1.-j/neck)**1.81) for j in range(neck+1))
    last=None
    for level in h:
        f=smooth(.949,.968,level)
        rad=spline(GIRTH,level)[0]
        ink=blend((.481,.421,.344),(.697,.802,.681),f)
        band=1.-.51*smooth(.969,.972,level)+.047*math.sin(level*164.)
        g.layer(0,tuple(c*band for c in ink))
        rad*=1.+.231*g.lod*(1.-f)
        centre=axis(level)
        loop=[]
        for j in range(n):
            a=j*TAU/n
            lobe=1.+.034*math.sin(3.*a+level*5.7)
            k,=g.points([centre+rad*lobe*radial(-a)])
            g.uv[k]=(j/n,52.*level)
            loop.append(k)
        if last is not None:
            g.stitch(last,loop,AXIS,True)
        last=loop
    k,=g.points([axis(.972)])
    g.uv[k]=(.5,52.*.972)
    for j in range(n):
        g.face((last[j-1],last[j],k),AXIS,True)


def streamer(g,slot,rng):
    # Blades leave two crowded lips and pull over in the same broad
    # current. The old eroded outer ones hang below the growing tips.
    side=1 if slot%2 else -1
    age=(slot+.3)/32
    phase=rng.uniform(0.,TAU)
    theta=side*(.43+age*1.277+rng.uniform(-.19,.24))
    lift=1.424-.843*age+.286*math.sin(phase)
    droop=.081+.47*age+.32*math.sin(13.47*slot)
    roll=rng.uniform(-2.81,2.8)
    width=rng.uniform(.00108,.00246)
    reach=rng.uniform(.139,.231)*(.74+.26*smooth(0,.3,age))
    sun=blend((.956,.96,.846),(.594,.46,.236),age)
    def frame(v):
        turn=theta*(1.-.775*smooth(.0,.75,v))+.251*math.sin(phase+v*9.)
        elevation=lift*math.exp(-8.3*v)-droop*smooth(.0,.37,v)+.227*math.sin(v*7.+phase)
        tangent=radial(turn)*math.cos(elevation)+Y*math.sin(elevation)
        cross=radial(turn+math.pi*.5)
        twist=roll*v+.77*math.cos(11.*v+phase)
        across=cross*math.cos(twist)+cross.cross(tangent)*math.sin(twist)
        return tangent,across,across.cross(tangent)
    top=axis(.9706)+Vector((.0011*(age-.5),0,side*.00106))
    path=[top]
    for i in range(84):
        direction=frame((i+.5)/84)[0]
        path.append(path[-1]+direction*reach/84.)
    def point(u,v):
        _,across,normal=frame(v)
        fringe=2.*u-1.
        flute=.24*fringe**2+.174*math.sin(37.*v+phase+fringe)
        w=width*(.183+.889*smooth(0,.105,v))*(1.-.261*smooth(.36,1.,v))
        w*=1.+.071*math.sin(46.*v+phase+fringe)
        tip=age*smooth(.82,1.,v)*.019*math.sin(4.1*u+phase)
        p=along(path,v-max(0.,tip))+w*(across*fringe+normal*flute)
        if p.y>.986:
            p.y=.986+.012*math.tanh((p.y-.986)/.012)
        return p
    def pigment(u,v):
        shade=.793+.093*math.sin(13*v+phase)+.142*abs(u*2.-1.)**4-.184*age*smooth(.18,.93,v)
        return tuple(x*shade for x in sun)
    n,m=((5,56),(3,21),(1,8))[g.lod]
    g.patch(n,m,BLADE,point,pigment,uv=lambda u,v:(u,v*5.+.13*slot))


def build(folder,lod):
    begin()
    g=Thallus(lod)
    support(g)
    rng=random.Random(258)
    for i in range(32):
        streamer(g,i,rng)
    g.publish([ribbon(lod),cortex(lod)],folder/('bull-'+str(lod)+'.glb'))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for tier in range(3):
        build(Path(args[0]),tier)
