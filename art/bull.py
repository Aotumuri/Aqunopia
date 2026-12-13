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
from collar import Shoulders, insertions

# The neck narrows below the chamber and blends into its lower wall.
# Close the top above the blade roots, leaving the central dome visible.
GIRTH=[(0.,.00033),(.08,.000267),(.46,.000396),(.78,.00059),
       (.91,.000862),(.95,.001091),(.959,.001434),(.9622,.00172),
       (.963,.00287),(.9641,.00369),(.966,.00427),(.9675,.004381),
       (.9692,.004045),(.9708,.003114),(.972,.00161),(.97225,.000836)]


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
    # Preserve the neck and the curve over both rows of new growth.
    count,neck,n=((68,28,48),(32,16,24),(16,10,8))[g.lod]
    levels=[.942*i/count for i in range(count)]
    levels.extend(.942+.0202*j/6 for j in range(6))
    levels.extend(.9622+.0098*j/neck for j in range(neck+1))
    levels.append(.97225)
    shoulders=Shoulders(levels,n,g.lod)
    for level in levels:
        f=smooth(.954,.966,level)
        rad=spline(GIRTH,level)[0]*(1.+.218*g.lod*(1.-f))
        ink=blend((.294,.258,.221),(.985,.84,.505),f)
        centre=axis(level)
        loop=[]
        segments=n//2 if g.lod<2 and level<.942 else n
        for j in range(segments):
            a=j*TAU/segments
            furrow=math.sin(7.*a+level*9.7)
            lobe=1.+.029*math.sin(3.*a+level*5.7)+.009*furrow
            k,=g.points([centre+rad*lobe*radial(-a)])
            g.uv[k]=(j/segments,52.*level)
            shade=1.-(.23+.12*furrow)*smooth(.969,.972,level)
            # An asymmetric stain creeps down from one crowded shoulder.
            bruise=smooth(.21,.94,math.cos(a*3.+level*246.))*smooth(.966,.972,level)
            g.tint[k]=tuple(v*shade*(1.-.39*bruise) for v in ink)
            loop.append(k)
        shoulders.extend(g,loop)
    last=shoulders.loops[-1]
    k,=g.points([axis(.97236)])
    g.tint[k]=(.664,.542,.31)
    g.uv[k]=(.5,52.*.97236)
    for j in range(n):
        g.face((last[j-1],last[j],k),AXIS,True)
    return shoulders


def streamer(g,slot,growth,rng):
    top,theta,age,side,root_axis,root_wide=growth
    phase=rng.uniform(0.,TAU)
    lift=1.269-.574*age+.193*math.sin(phase)
    droop=.071+.574*age+.284*math.sin(13.47*slot)
    roll=rng.uniform(-2.34,2.47)
    width=rng.uniform(.00114,.00254)*(.871+.261*age)
    reach=rng.uniform(.113,.204)*(.721+.317*smooth(0,.34,age))
    split=rng.uniform(.227,.623)*side
    sun=blend((.851,.894,.514),(.489,.428,.253),age)
    def frame(v):
        bend=smooth(.0,.67,v)
        turn=theta*(1.-.811*bend)+split*bend+.391*math.sin(phase+v*9.82)*smooth(0.,.22,v)
        elevation=lift*math.exp(-7.14*v)-droop*smooth(.0,.41,v)+.217*math.sin(v*8.1+phase)
        tangent=radial(turn)*math.cos(elevation)+Y*math.sin(elevation)
        cross=radial(turn+math.pi*.5)
        twist=roll*v+.906*math.cos(8.74*v+phase)*smooth(.0,.17,v)
        across=cross*math.cos(twist)+cross.cross(tangent)*math.sin(twist)
        # A crowded lip turns the emerging sheet edge-on. Over the
        # first handspan it opens out to the direction of flow.
        f=smooth(.0,.058,v)
        tangent=root_axis.lerp(tangent,f).normalized()
        across=root_wide.lerp(across,f)
        across=(across-tangent*across.dot(tangent)).normalized()
        return tangent,across,across.cross(tangent)
    path=[top]
    for i in range(104):
        direction=frame((i+.5)/104)[0]
        path.append(path[-1]+direction*reach/104.)
    return strand(g,slot,frame,path,width,reach,phase,age,sun)


def strand(g,slot,frame,path,width,reach,phase,age,sun):
    # Keep the blade base narrow and let a broad crease propagate
    # from the opening. Damaged leaves lose unequal amounts of film
    # along both margins and their tips break off at an angle.
    erosion=smooth(.12,.91,age)*(.776+.218*math.sin(phase))
    def point(u,v):
        e=2.*u-1.
        erosion_line=.018+.039*(1.+math.cos(phase+e*2.13))+.011*math.sin(e*7.14-phase)
        t=v*(1.-erosion_line*erosion*smooth(.62,1.,v))
        _,across,normal=frame(t)
        roll=phase+e*1.48+27.2*t
        swell=math.sin(roll)
        crease=math.sin(53.31*t-1.216*phase+2.02*e)
        bite=smooth(.48,.97,math.sin(t*46.76+phase*e+.38*crease))
        w=.000132+width*(1.-.347*t)*smooth(0.,.131,t)**.538
        taper=1.-(.874-.379*erosion)*smooth(.737,1.,t)
        w*=taper*(1.+.043*swell+.019*crease-.181*erosion*bite*e**4)
        ridge=.112*math.cos(6.81*e+phase+3.72*t)+.043*math.sin(3.47*e-8.11*t)
        flute=.41*e*e*(1.-.33*t)+ridge+(.238*swell+.126*crease)*e*e
        p=along(path,t)+w*(across*e+normal*flute)
        if p.y>.987:
            p.y=.987+.011*math.tanh((p.y-.987)/.011)
        return p
    def pigment(u,v):
        bleach=erosion*smooth(.627,.957,v)
        shade=.912+.077*math.sin(9.1*v+phase)+.081*abs(u*2.-1.)**3
        shade*=1.-.16*age*smooth(.134,.958,v)
        tissue=blend((.994,.957,.849),sun,smooth(0.,.134,v))
        return blend(tuple(x*shade for x in tissue),(.543,.33,.126),bleach)
    n=(5+round(2.*smooth(.00146,.00243,width)),3,1)[g.lod]
    m=(46+round(17.*smooth(.104,.20,reach)),20,8)[g.lod]
    def along_length(v):
        return v**1.31 if g.lod<2 else v
    g.patch(n,m,BLADE,lambda u,v:point(u,along_length(v)),
            lambda u,v:pigment(u,along_length(v)),uv=lambda u,v:(u,along_length(v)*5.+.13*slot))


def build(folder,lod):
    begin()
    g=Thallus(lod)
    shoulders=support(g)
    rng=random.Random(258)
    for i,site in enumerate(insertions(g,axis,GIRTH,shoulders)):
        streamer(g,i,site,rng)
    g.publish([ribbon(lod),cortex(lod)],folder/('bull-'+str(lod)+'.glb'))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for tier in range(3):
        build(Path(args[0]),tier)
