"""Giant brown kelp fronds. One normalized unit is about 18 m in situ."""
from pathlib import Path
import sys
import math
import random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin, Vector, Y, TAU, basis
from anatomy import Anatomy, blend, smooth
from lamina import lamina, stem

BLADE=0
AXIS=1


def radial(a):
    return Vector((math.cos(a),0,math.sin(a)))


def stipe(t,phase,crown):
    # Leave increasing slack under the canopy and turn into the current.
    lean=.044*t+.029*t*t
    sweep=smooth(.69,1.,t)
    x=lean+.023*t*math.sin(t*9.+phase)+crown*.27*sweep
    z=.032*t*math.sin(t*6.7+phase)-.012*t*math.sin(t*14.77+phase*.83)+.011*t
    h=t*(1.+.228*crown)-.228*crown*t**5
    return Vector((x,h*.982,z))


def pneumatocyst(g,origin,direction,seed,color):
    axis=direction.normalized()
    u,v=basis(axis)
    length=.00421*(.78+.36*seed)
    width=.00137*(.86+.27*seed)
    def bulb(s,t):
        a=s*TAU
        size=width*(.172+.913*math.sin(t*3.1415)**.54*(1.26-.46*t))
        return origin+axis*length*t+(u*math.cos(a)+v*math.sin(a))*size
    def pigment(s,t):
        amount=.71*math.sin(math.pi*t)**.65
        return blend(color,(1.67,1.41,1.12),amount)
    if g.lod==2:
        # The last tier omits the small float. Attach the blade directly.
        return origin
    g.patch(12 if not g.lod else 6,8 if not g.lod else 4,AXIS,bulb,pigment,seal=True)
    return origin+axis*(length*.931)


def blade(g,origin,theta,age,rng,afloat=False):
    # Steer young blades upward. Older blades droop, develop irregular
    # edges and become lighter at the tips. Random draws are LOD invariant.
    length=rng.uniform(.043,.092)*(.72+.35*age)
    width=rng.uniform(.00352,.00643)*(.784+.32*age)
    shade=rng.uniform(.71,.991)
    turn=rng.uniform(-.53,.53)
    phase=rng.uniform(0,TAU)
    lift=rng.uniform(.32,1.14)-.11*age
    curl=rng.uniform(-.53,.43)+.42*age
    twist=rng.uniform(-2.11,2.13)
    if afloat:
        # Older blades trail in the flow beneath a buoyant growing tip.
        length*=1.33
        width*=1.14
        twist*=.73
        lift=.026+.067*math.sin(phase)
        curl=.026+.137*age
    lean=radial(theta)
    tangent=radial(theta+math.pi*.5)
    base=blend((.73,.597,.463),(.917,.943,.696),1.-age)
    blade_base=pneumatocyst(g,origin,lean*.69+Y*(.87+lift*.42),rng.random(),base)
    burnt=blend((.931,.923,.809),(.664,.411,.179),age)
    period=31.+11*shade
    def blade_point(u,v):
        edge=u*2.-1.
        ripple=math.sin(v*period+phase)
        q=twist*v+.38*math.sin(v*8.+phase)
        arc=length*v*(.57+.31*math.sin(math.pi*v*.8))
        p=blade_base+lean*arc+tangent*(turn*length*v*v)
        p+=Y*length*(lift*v-curl*v*v+.044*math.sin(10*v+phase)*v)
        teeth=math.sin(267*v-5*phase+edge)**4
        notch=smooth(.71,.99,math.sin(52*v+phase*edge))
        w=width*(.024+math.sin(v*3.139)**.641)*(.81+.21*math.sin(3*v+.71))
        w*=1.+.093*ripple-.064*teeth-.211*age*notch
        fall=.024*math.sin(TAU*(u*2.37+v))+.157*edge*edge+.126*edge*ripple
        side=tangent*math.cos(q)+Y*math.sin(q)
        normal=Y*math.cos(q)-tangent*math.sin(q)
        position=p+side*(edge*w)+normal*(w*fall)
        # Let the terminal blades spread just under the surface.
        if position.y>.99:
            position.y=.99+.009*math.tanh((position.y-.99)/.009)
        return position
    def pigment(u,v):
        k=shade*(.693+.37*v+.157*abs(u*2.-1.)**2)
        return tuple(min(1.,a*k) for a in burnt)
    n,m=((7,33),(3,10),(1,4))[g.lod]
    g.patch(n,m,BLADE,blade_point,pigment)


def tendril(g,start,rng):
    # Stipes continue across the water table under the buoyant floats.
    # Keep branching positions fixed through changes in tessellation.
    def at(t):
        return start+Vector((.151*t,.0052*math.sin(10.*t)+.004*t,
                             .012*math.sin(5.5*t)-.009*math.sin(13.1*t)))
    steps=(53,25,12)[g.lod]
    r=.000408*(1.+g.lod*.371)
    path=[at(i/steps) for i in range(steps+1)]
    g.tube(path,[r*(1.-.68*i/steps) for i in range(steps+1)],AXIS,n=(9,6,3)[g.lod])
    for j in range(21):
        t=1.-(1.-(j+rng.uniform(.07,.94))/21)**1.25
        theta=(1 if j%2 else -1)*rng.uniform(.84,1.85)*(1.07-.21*t)
        blade(g,at(t),theta,.74-.68*t,rng,True)


def build(folder,kind,lod):
    begin()
    g=Anatomy(lod)
    seed=127 if kind=='floating' else 463
    rng=random.Random(seed)
    phase=rng.random()*TAU
    crown=.94 if kind=='floating' else .41
    at=lambda v:stipe(v,phase,crown)
    count=(132,67,27)[lod]
    g.layer(0,(.827,.801,.714))
    path=[at(i/count) for i in range(count+1)]
    g.tube(path,[(.00076-.000352*i/count)*(1.+lod*.371) for i in range(count+1)],AXIS,n=(10,6,3)[lod])
    number=59 if kind=='floating' else 52
    for j in range(number):
        height=.018+.953*(j+rng.random()*.44)/number
        theta=j*2.346+phase+.56*math.sin(j*.813)+rng.random()*.41
        top=smooth(.62,.972,height)
        theta=(theta+math.pi)%TAU-math.pi
        theta*=1.-.67*top
        maturity=min(1.,max(.03,1.-height+rng.uniform(-.14,.21)))
        if height<.21 and rng.random()<.53: continue
        blade(g,at(height),theta,maturity,rng)
    if kind=='floating':
        tendril(g,path[-1],rng)
    materials=[lamina(lod,seed),stem(lod,seed)]
    g.publish(materials,folder/(kind+'-'+str(lod)+'.glb'))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for name in args[1:] or ['floating','upright']:
        for tier in range(3):
            build(Path(args[0]),name,tier)
