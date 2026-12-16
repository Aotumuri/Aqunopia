"""Older surface runner of a perennial kelp. Coordinates in shoot heights."""
import math
import random
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import begin, Vector, TAU
from anatomy import smooth
from stipe import Thallus, cord, scars
from lamina import lamina, stem
from bladder import along, blade


def ascent(t):
    # The last few metres turn almost horizontal. Long internodes
    # survive below the reach of direct light, with very few blades.
    x=t*(.052+.018*math.sin(13.71*t)+.007*math.sin(26.3*t))+.056*t**6
    z=t*(.013*math.cos(15.17*t)+.016*math.sin(8.96*t))
    x+=t*(1.-t)**5*.091*math.sin(47.41*t)
    z+=t*(1.-t)**5*.106*math.cos(37.53*t)
    y=.976*(t+(t-t**6)*.197)
    return Vector((x,y,z))


def runner(t):
    # The advancing bud doubles back as it catches in the swell.
    x=.294*t+.039*math.sin(3.08*t)-.023*math.sin(12.62*t)*t
    z=.081*math.sin(3.76*t)+.013*math.sin(17.53*t)*t
    y=.008*math.sin(12.9*t)-.012*math.sin(17.54*t)*t
    return ascent(1.)+Vector((x,y,z))


def shedding(g,path,rng):
    # Irregular scars mark a stripped stipe. A few folded and torn
    # blades remain at the nodes and at the heel of the turn.
    for j,t in enumerate([.197,.315,.341,.612,.715,.741,.781,.826,.853,.88,.902,.925,.94,.961,.973,.985]):
        angle=2.231*j+rng.uniform(-.74,.74)
        age=rng.uniform(.78,.99) if t<.88 else rng.uniform(.45,.91)
        blade(g,along(path,t),angle,age,rng,weathered=True)


def floating(g,path,rng):
    nodes=[]
    for j in range(58):
        rank=(j+rng.uniform(.12,.86))/58
        bud=smooth(.59,.982,rank)
        t=1.-(1.-rank)*(1.-.611*smooth(.401,.93,rank))
        if j==57:
            t=1.
        a=along(path,max(0.,t-.007))
        b=along(path,min(1.,t+.007))
        theta=math.atan2(b.z-a.z,b.x-a.x)
        side=-1 if j%2 else 1
        angle=rng.uniform(.744,1.96)
        if j==57:
            side=0
        theta+=side*(angle*(1.-bud)+(.313+.117*angle)*bud)
        age=min(1.,.08+(1.-t)*rng.uniform(.59,1.08))
        nodes.append((t,theta))
        blade(g,along(path,t),theta,age,rng,afloat=True,bud=bud,side=side,
              leading=(b-a).normalized() if j==57 else None,
              runner=(b-a).normalized() if j<57 else None)
    return nodes


def build(folder,lod):
    begin()
    g=Thallus(lod)
    rng=random.Random(814)
    phase=rng.random()*TAU
    n,m=[(179,98),(72,41),(30,22)][lod]
    spine=[ascent(i/n) for i in range(n+1)]
    arm=[runner(i/m) for i in range(m+1)]
    scars(g,spine,phase)
    shedding(g,spine,rng)
    nodes=floating(g,arm,rng)
    # A single swept tube shares its cross section through the crook.
    cord(g,spine+arm[1:],.000467,.556,phase,bud=True,nodes=(m,nodes))
    g.publish([lamina(lod,127),stem(lod,127)],folder/('raft-'+str(lod)+'.glb'))


if __name__=='__main__':
    path=Path(sys.argv[sys.argv.index('--')+1])
    for tier in range(3):
        build(path,tier)
