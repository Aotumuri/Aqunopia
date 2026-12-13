"""Giant brown kelp fronds. One normalized unit is about 18 m in situ."""
from pathlib import Path
import sys
import math
import random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin, Vector, TAU
from anatomy import Anatomy, smooth
from lamina import lamina, stem
from bladder import blade, along, AXIS


def stipe(t,phase,crown):
    # Leave increasing slack under the canopy and turn into the current.
    lean=.044*t+.029*t*t
    sweep=smooth(.69,1.,t)
    x=lean+.023*t*math.sin(t*9.+phase)+crown*.27*sweep
    z=.032*t*math.sin(t*6.7+phase)-.012*t*math.sin(t*14.77+phase*.83)+.011*t
    h=t*(1.+.228*crown)-.228*crown*t**5
    return Vector((x,h*.982,z))


def tendril(g,start,rng):
    # Stipes continue across the water table under the buoyant floats.
    # Keep branching positions fixed through changes in tessellation.
    def at(t):
        return start+Vector((.151*t,.0052*math.sin(10.*t)+.004*t,
                             .012*math.sin(5.5*t)-.009*math.sin(13.1*t)))
    steps=(53,25,12)[g.lod]
    r=.000294*(1.+g.lod*.371)
    path=[at(i/steps) for i in range(steps+1)]
    g.tube(path,[r*(1.-.68*i/steps) for i in range(steps+1)],AXIS,n=(9,6,3)[g.lod])
    for j in range(21):
        t=1.-(1.-(j+rng.uniform(.07,.94))/21)**1.25
        theta=(1 if j%2 else -1)*rng.uniform(.84,1.85)*(1.07-.21*t)
        blade(g,along(path,t),theta,.74-.68*t,rng,True)


def build(folder,kind,lod):
    begin()
    g=Anatomy(lod)
    seed=127 if kind=='floating' else 463
    rng=random.Random(seed)
    phase=rng.random()*TAU
    crown=.94 if kind=='floating' else .41
    at=lambda v:stipe(v,phase,crown)
    count=(132,67,27)[lod]
    g.layer(0,(.526,.437,.249))
    path=[at(i/count) for i in range(count+1)]
    g.tube(path,[(.000516-.000273*i/count)*(1.+lod*.371) for i in range(count+1)],AXIS,n=(10,6,3)[lod])
    number=59 if kind=='floating' else 52
    for j in range(number):
        height=.025+.960*(1.-(1.-(j+rng.random()*.63)/number)**1.28)
        theta=j*2.346+phase+.56*math.sin(j*.813)+rng.random()*.41
        top=smooth(.62,.972,height)
        theta=(theta+math.pi)%TAU-math.pi
        theta*=1.-.64*top
        maturity=min(1.,max(.03,1.-height+rng.uniform(-.14,.21)))
        if height<.214 and rng.random()<.74: continue
        blade(g,along(path,height),theta,maturity,rng)
    if kind=='floating':
        tendril(g,path[-1],rng)
    materials=[lamina(lod,seed),stem(lod,seed)]
    g.publish(materials,folder/(kind+'-'+str(lod)+'.glb'))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for name in args[1:] or ['floating','upright']:
        for tier in range(3):
            build(Path(args[0]),name,tier)
