"""Mineral chimneys, in metres at unit scale. One opaque primitive per outcrop."""
from math import sin, cos, exp, tau
from random import Random
from pathlib import Path
import sys
import json

sys.path.insert(0,str(Path(__file__).resolve().parent))
from form import begin, Vector, X, Y, Z
from anatomy import Anatomy, WHITE, blend, smooth
from finish import surface
from attachments import attached

# Six overlapping upwellings. Each row gives the mouth in X,Y,Z,
# followed by the nominal outer radii of the chimney and broken rim.
LAYOUTS=json.loads(Path(__file__).with_suffix('.json').read_text())
ASH=(.142,.129,.107)
DARK=(.018,.021,.018)
GOLD=(.429,.273,.09)
FLINT=(.052,.062,.067)
SNOW=(.821,.819,.719)
CHALK=(.463,.49,.445)


def radial(a):
    return X*cos(a)-Z*sin(a)


def ring(g,index,n,f,prev=None):
    """Weld the angular seam. The U lane records ownership for collision baking."""
    points=[]
    for i in range(n):
        p,tint,v=f(tau*i/n)
        g.layer(0,tint)
        points.extend(g.points([p]))
        g.uv[-1]=(index/5,v)
    if prev:
        g.stitch(prev,points,0,True)
    else:
        g.face(tuple(reversed(points)),0,True)
    return points


class Chimney:
    def __init__(self,row,style,index):
        x,y,z,width,mouth=row
        self.mouth=mouth
        self.width=width
        self.tip=Vector((x,y,z))
        self.index=index
        self.style=style
        self.seed=1511+index*47+style*1031
        rng=Random(self.seed)
        self.phase=rng.uniform(0,tau)
        self.swirl=radial(rng.uniform(0,tau))*rng.uniform(.017,.068)
        self.foot=-.237 if index==0 else -.119
        self.shoulders=[(rng.uniform(.18,.88),rng.uniform(.025,.09),rng.uniform(.1,.39)) for _ in range(5)]
        self.hue=rng.random()

    def axis(self,t):
        x,y,z=self.tip
        skew=.14+.86*t**.71
        bend=self.swirl*sin(t*3.14159)*(.71+.35*sin(t*7+self.phase))
        return Vector((x*skew,self.foot+(y-self.foot)*t,z*skew))+bend

    def thickness(self,t):
        # Thick joined roots and older, stepped shelves under a thin active lip.
        base=1.02+.475*exp(-((t-.177)/.214)**2) if self.index==0 else .96
        taper=smooth(.24,1.,t)**1.29
        return self.width*base*(1.-taper)+self.mouth*taper

    def section(self,t,a):
        s=self.phase
        r=self.thickness(t)
        level=t+.015*sin(a*3+s+7*t)+.023*cos(a+s)+.007*sin(8*a-s)
        ribs=.104*cos(3*a+s+4*t)+.081*sin(5*a-7*t+s)+.068*sin(8*a+4*t)
        ribs+=.054*cos(14*a+s+t*12)+.035*cos(21*a-27*t)
        swell=sum(h*exp(-((level-v)/w)**2) for v,w,h in self.shoulders)
        shelf=.063*sin(78*level+s)+.082*cos(33*level+5*a)+.054*sin(15*a+100*t)
        broken=.05*cos(19*a+53*t)+.041*sin(89*t+s-10*a)
        chipped=1.-.27*exp(-(1.-cos(a-s*1.5))/.07)*smooth(.826,1.,t)
        span=r*(1.+.68*ribs+.68*broken+(.7+.15*cos(3*a))*swell+.87*shelf)
        rag=.176*cos(5*a+s)+.092*sin(13*a+t*17)+.364*cos(a+s)
        bite=(1.-chipped)*1.49*(1.88 if self.style==2 else 1.)
        height=min(r,.112*(self.tip.y-self.foot))*(rag-bite)*smooth(.831,1.,t)
        return self.axis(t)+radial(a)*span+Y*height

    def patina(self,t,a):
        s=self.phase
        v=t+.04*cos(3*a+s)+.017*sin(9*a-2*t)
        stain=.37+.21*sin(v*17-s)+.21*cos(5*a+8*t)+.096*cos(17*a+49*t+s)
        old=blend(DARK,ASH,stain+.19*sin(25*t))
        ore=blend(old,GOLD,smooth(.433,.88,stain)*(.169+.54*self.hue))
        flake=.18+.28*cos(4*a+s+2*t)+.28*sin(23*v)+.22*sin(11*a-13*t)
        fresh=smooth(.12,.91,t)*.56+smooth(.907,.993,t)*.536
        salt=smooth(.2,.84,.817*flake+fresh-.296*(self.style==2))
        return blend(ore,blend(CHALK,SNOW,.7*stain+.3*t),salt)

    def build(self,g):
        n=(56,27,10)[g.lod] if not self.index else (40,17,7)[g.lod]
        m=(71,33,13)[g.lod] if not self.index else (52,21,9)[g.lod]
        prev=None
        def side(a):
            return self.section(t,a),self.patina(t,a),t
        for j in range(m+1):
            t=j/m
            prev=ring(g,self.index,n,side,prev)
        # Lip, inner wall and recessed dark blind end. No emissive cap.
        for scale,depth,shade in [(.82,-.057,.86),(.547,.083,.61),(.436,.423,.1),(.366,1.45,0.)]:
            if g.lod==2 and scale in (.82,.436): continue
            def throat(a):
                edge=self.section(1.,a)
                v=edge-self.tip
                p=self.tip+v*scale-Y*(self.mouth*depth)
                return p,blend((.002,.003,.004),self.patina(1.,a),shade),1.
            prev=ring(g,self.index,n,throat,prev)
        g.face(prev,0,True)


class Accretion:
    """Nested sulfide terraces with younger, sometimes forked spires."""
    def __init__(self,shaft,t,a,span,height,lean,seed):
        self.shaft=shaft
        self.t=t
        self.a=a
        self.p=shaft.section(t,a)
        self.r=span
        self.h=height
        self.lean=lean
        rng=Random(seed)
        self.phase=rng.uniform(0,tau)
        self.taper=rng.random()
        self.broad=rng.uniform(.77,1.55)
        self.color=shaft.patina(t,a)
        self.lime=rng.uniform(-.35,.44)

    def build(self,g,order):
        upright=self.h>3.72*self.r
        if g.lod==2 and (order or not upright or self.t>.87): return
        if g.lod==1 and (order or self.r<.013): return
        a,r=self.a,self.r
        s=self.phase
        n=(13 if not order else 8,6,4)[g.lod]
        m=(12 if not order else 6,4,2)[g.lod]
        d=radial(a)
        b=radial(a+tau*.25)*self.broad
        # Cut a lower shelf, then displace the centre outward over that shelf.
        def point(q):
            low=.5+.5*smooth(0.,.18,u)
            top=smooth(.57,1.,u)**1.6
            taper=1.-(.63+.28*self.taper)*top
            if upright: taper=1.-.88*u**1.12
            lip=.17*cos(s+u*19+cos(3*q+s+6*u))
            lobe=.172*cos(q*3+s+u*2)+.083*cos(q*7+u*8)+.088*sin(4*q-u*7)
            rho=r*low*taper*(1.+lobe+lip)
            axis=self.p+Y*((u-.21)*self.h)+d*((u-.25)*self.lean-.186*r)
            rim=r*(.124*sin(5*q+s)+.213*sin(q+s)+.091*cos(u*9+q*3))
            edge=axis+(d*cos(q)+b*sin(q))*rho+Y*rim
            pale=self.lime+.31*u+.193*lobe+.13*lip
            color=blend(self.color,CHALK if pale>0 else FLINT,abs(pale))
            color=blend(color,SNOW,.57*taper*top+.7*top*upright)
            return edge,color,self.t
        prev=None
        for k in range(m+1):
            u=k/m
            prev=ring(g,self.shaft.index,n,point,prev)
        g.face(prev,0,True)


def deposits(g,shaft):
    rng=Random(shaft.seed+733)
    length=shaft.tip.y-shaft.foot
    count=34 if shaft.index==0 else 17
    # The random stream advances identically at every cut.
    for i in range(count):
        a=rng.uniform(0,tau)
        t=rng.uniform(.229,.93)
        if i<6:
            a=shaft.phase+tau*(i+rng.random())/6
            t=rng.uniform(.55,.931)
        r=min(shaft.thickness(t)*rng.uniform(.241,.61),.079)
        if i==6 or i==7:
            t=rng.uniform(.893,.971)
            r=min(shaft.mouth*.47,r)
        tall=i<6 and shaft.style!=2
        if tall: r*=.654
        h=r*rng.uniform(5.4,9.37) if tall else r*rng.uniform(1.18,2.27)
        h=min(h,length*(1.031-t)*1.25)
        lean=rng.uniform(.519,1.332)*r
        seed=shaft.seed*311+i
        Accretion(shaft,t,a,r,h,lean,seed).build(g,0)
        # Filaments share a source with a larger bud, not a new place
        # on the wall. Secondary growth does not change the aperture.
        for j in range(rng.randrange(1,4)):
            frac=rng.uniform(.29,.59)
            span=r*frac
            rise=rng.uniform(.83,2.97)*span
            if tall and j==0: rise=h*.73
            angle=a+rng.uniform(-.46,.46)
            u=min(.958,t+h*rng.uniform(-.24,.42)/length)
            bud=Accretion(shaft,u,angle,span,rise,span,seed+131*(j+1))
            bud.p+=radial(a)*r*rng.uniform(.071,.63)
            bud.build(g,1)


def build(folder,kind):
    style=list(LAYOUTS).index(kind)
    sources=[Chimney(row,style,i) for i,row in enumerate(LAYOUTS[kind])]
    for lod in range(3):
        begin()
        g=Anatomy(lod)
        for shaft in sources:
            shaft.build(g)
        for shaft in sources:
            deposits(g,shaft)
        attached(g)
        assert {round(5*u) for u,v in g.uv}==set(range(6))
        g.publish([surface('m83',WHITE,.03,.787)],folder/f'{kind}-{lod}.glb',.148)


if __name__=='__main__':
    folder,*names=sys.argv[sys.argv.index('--')+1:]
    for name in names or LAYOUTS:
        build(Path(folder),name)
