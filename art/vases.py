"""A thin chain of flared vases. Fused at the foot, separate water spaces."""
import math
from pathlib import Path
from random import Random
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from mathutils.kdtree import KDTree
from form import Form, TAU, Vector, Y, begin
from colony import coordinates, fuse, publish
from cortex import channels, gen, saturate, settlement, tissue
from epibionts import cover
from porifera import Column, radial
from sleeves import tubes

sin,cos=math.sin,math.cos


def conules(rng,radius,height):
    """Raise pinnacles in the skin. Irregular spacing continues over the seam."""
    length=TAU*radius
    points=[]
    for _ in range(int(height*length*18500)):
        x=rng.random()*length
        h=rng.uniform(.018,.97)*height
        size=rng.uniform(.0061,.0132)
        if any(min(abs(u-x),length-abs(u-x))**2+(v-h)**2 < (.68*(size+s))**2
               for u,v,s,_ in points):
            continue
        points.append((x,h,size,rng.uniform(.31,.82)))
    tree=KDTree(3*len(points))
    for i,(u,v,_,_) in enumerate(points):
        for x in (u,u-length,u+length):
            tree.insert((x,v,0),i)
    tree.balance()
    def relief(u,t):
        _,i,d=tree.find((u*length,t*height,0))
        _,_,r,gain=points[i]
        return gain*r*(1.-min(1.,d/r))**1.54
    return relief


def course():
    for i in range(154):
        yield .957*i/154,0
    # The lip rolls in, without a ledge across the osculum.
    for t,f in [(.96,.0),(.975,.06),(.991,.16),(1,.31),(1,.49),(.997,.66),
                (.985,.86),(.966,.99)]:
        yield t,f
    for i in range(63):
        yield .945-.704*i/62,1
    yield .219,1
    yield .211,1


class Vase(Column):
    def __init__(self,foot,h,r,bearing,spread,flatten,orientation,rng):
        super().__init__(Vector(foot),h,r,bearing,spread,rng)
        self.flat=flatten
        self.direction=radial(orientation)
        self.tooth=conules(rng,r,h)
        self.curl=rng.uniform(-.197,.258)
        self.lip=rng.uniform(.12,.29)

    def point(self,u,t,side):
        a=u*TAU
        d=radial(a)
        # Thin, skewed mouth with a folded margin. Preserve broad lobes
        # through the thickness instead of closing the flute with a disc.
        fold=.141*sin(2*a+self.a)+.091*cos(3*a+self.b-2*t)+.064*sin(5*a+self.phase+4*t)
        rib=.021*sin(11*a+self.phase+3*t)+.013*cos(17*a-7*t+self.b)
        softness=.74+.26*sin(t*2.9)
        flare=.57+.3*t+.33*t**2+.123*sin(t*5.7+self.phase)
        wall=(.512-.301*t)*side
        span=(flare-wall)*(1.+fold*softness+rib)
        span*=.28+.72*saturate((t-.211)*14) if side==1 else 1.
        flat=d.dot(self.direction)
        q=d+self.direction*flat*(self.flat-1.)*t
        opening=t**3*(self.lip*sin(2*a+self.phase)+self.curl*flat+.07*sin(7*a+self.a))
        lip=t**18*(.022*sin(23*a+self.b)+.044*sin(12*a+self.phase))
        tilt=-d.dot(self.sweep)/self.h
        p=self.axis(t)+Y*(self.r*(opening+lip+t*t*tilt*span))
        p+=q*(self.r*span)
        if side<1:
            wrinkle=channels(Vector((p.x,-p.z,p.y)))
            thickness=self.tooth(u,t)+.0016*wrinkle
            p+=q*thickness*(1-side)*saturate(19*(1-t))
        return p

    def skin(self,g,rims,cores):
        n=max(112,round(TAU*self.r/.00181))
        last=None
        for t,side in course():
            pts=[self.point(i/n,t,side) for i in range(n)]
            if t>.991:
                rims.extend(pts)
            if side==1:
                cores.append(self.axis(t))
            loop=g.points(pts)
            if last is None:
                g.face(tuple(reversed(loop)),0)
            else:
                g.stitch(last,loop,0)
            last=loop
        g.face(last,0)


def veil(rims,cores):
    def color(p,n,exposure):
        centre,_,dist=cores.find(p)
        inner=saturate((n.dot((centre-p).normalized())+.033)*2.1)*saturate((.061-dist)*55.)
        rim=math.exp(-7612*rims.find(p)[2]**2)
        wear=channels(p)
        patches=gen(p*15.8)+.43*gen(p*58.7)
        low=saturate(1.-p.z*7.86)
        ash=saturate(.34+patches*.93-.24*wear+.45*low)
        warmth=saturate(.183+.56*gen(p*7.31)+.177*wear+.093*patches)
        base=(.124+.172*warmth,.168+.131*warmth,.266+.086*warmth)
        crust=(.137,.106,.091)
        flush=(.27,.187,.13)
        stain=saturate(.37*ash+.329*low)*(1-inner)
        tone=(.206+.794*exposure)*(.936+.161*wear+.225*patches)
        tone*=1.-.641*inner*(1.-rim)
        return tuple(tone*(a+(b-a)*stain+c*rim) for a,b,c in zip(base,crust,flush))
    return color


def grow():
    rng=Random(681714)
    # Two old mouths have a connected wall, a narrower offshoot leans
    # to the current and two young tubes shelter below that fork.
    shape=[
        ((-.017,-.033,.008),.334,.054,-1.37,.096,.58,.036),
        ((.015,-.023,.003),.291,.047,1.38,.219,.67,.314),
        ((-.032,.037,-.004),.209,.037,-2.273,.373,.77,1.61),
        ((.017,-.007,.029),.183,.034,.226,.339,.813,.27),
        ((.036,-.009,-.012),.151,.026,2.477,.37,.863,-.63),
    ]
    return [Vase(*s,rng) for s in shape]


def base(g):
    """Thin adherent lamellae spread across the rock below the shared foot."""
    last=None
    for j in range(29):
        b=(j/28-.5)*math.pi
        loop=[]
        for i in range(122):
            a=TAU*i/122
            rib=sin(5*a+1.31)+.81*sin(7*a-.68)+.421*cos(13*a+b)
            edge=.019*sin(3*a+.81)+.004*sin(17*a-2*b)
            r=(.068+.0078*rib+.56*edge)*max(.031,cos(b))**.612
            height=-.028+.029*sin(b)+.016*sin(b)**2+.0049*rib*cos(b)
            p=radial(a)*r+Y*height
            rough=channels(p)*.0065*max(.07,cos(b))
            loop.append(p+(radial(a)*cos(b)+Y*sin(b))*rough)
        ring=g.points(loop)
        if last is None:
            g.face(tuple(reversed(ring)),0)
        else:
            g.stitch(last,ring,0)
        last=ring
    g.face(last,0)


def produce(folder):
    begin()
    g=Form()
    base(g)
    rims,cores=[],[]
    colonies=grow()
    for a in colonies:
        a.skin(g,rims,cores)
    obj=fuse(g,.00124)
    rims,cores=coordinates(rims),coordinates(cores)
    tuft=cover(settlement(rims,cores),21,244)
    publish(obj,folder,'vases',tissue,veil(rims,cores),
            [38100,8160,1780],6.51,tuft,tubes(colonies))


def stations(path):
    """Compact dimensions for the temporary live silhouette and the aperture check."""
    rows=['// From art/vases.py. Lengths in mm, angles in mrad, ratios in thousandths.',
          '// Foot, sweep XZ, height, radius, flattening, direction XZ, folds, phase, lip and curl.',
          'export const vases=[']
    for c in grow():
        values=(*c.foot,c.sweep.x,c.sweep.z,c.h,c.r,c.flat,c.direction.x,c.direction.z,
                c.a,c.b,c.phase,c.lip,c.curl)
        rows.append('  ['+','.join(str(round(t*1000)) for t in values)+'],')
    rows.append('] as const')
    path.write_text('\n'.join(rows)+'\n',encoding='utf-8')


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    if args[1:]==['stations']:
        stations(Path(args[0]))
    else:
        produce(Path(args[0]))
