"""A current-shaped thicket with long elbows, crossing stems and unequal forks."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Y, TAU, begin
from colony import fuse, publish
from axes import Axes, radial
from shingles import cortex, radial_skin


def thicket(seed):
    rng=Random(seed)
    u=rng.uniform
    axes=Axes(Form())
    current=radial(1.36)
    axes.g.revolve((0,0,0),Y,[(.107,-.116),(.141,-.049),(.128,.032),(.062,.099)],0)

    def sprig(p,d,reach,width,a):
        q=p+d.normalized()*reach
        if any((other-q).length<.043 for other in axes.tips):
            return
        axes.crown(p,q,width,.272,a,reach/.0126)

    def elbow(p,a,d,length,width):
        # Horizontal arms turn abruptly into new growth after each fork.
        tangent=d.normalized()
        bend=radial(a+1.571,u(-.042,.043))+current*u(.011,.028)
        mid=p+tangent*(length*.472)+bend-Y*.014
        wrist=p+tangent*length+bend*.72
        axes.support([p,mid,wrist],[width,width*.83,width*.727])
        side=rng.choice((-1,1))
        out=tangent+Y*u(.33,.964)+radial(a+1.571,u(-.26,.264))
        sprig(wrist,out,u(.113,.207),width*.672,a)
        spur=a+side*u(.87,2.17)
        sprig(mid.lerp(wrist,u(.64,.97)),radial(spur)+tangent*.51+Y*u(.12,1.11),
              u(.068,.15),width*u(.417,.588),spur)
        if rng.random()<.731:
            spur=a-side*u(.58,2.43)
            sprig(mid,radial(spur)+tangent*.386+Y*u(.23,1.03),
                  u(.061,.117),width*.526,spur)

    def limb(p,a,reach,rise):
        run=radial(a,reach)+Y*rise+current*u(.009,.068)
        q=p+run
        mid=p+run*.431+radial(a+1.571,u(-.05,.053))-Y*.02
        r=u(.024,.037)
        axes.support([p,mid,q],[1.317*r,1.04*r,.823*r],16)
        elbow(q,a,run.normalized()+Y*u(.02,.818),u(.118,.198),r*.805)
        wing=rng.choice((-1,1))
        for k in range(rng.choice((1,2,2,3))):
            side=a+wing*u(.632,1.918)
            join=mid.lerp(q,u(.616,.942)-.49*k)
            d=radial(side)+Y*u(.08,1.24)+run.normalized()*.473
            elbow(join,side,d,u(.115,.218),r*u(.679,.849))
            wing*=-1
        if rng.random()<.713:
            sprig(mid,radial(a+1.43)+Y*u(.57,1.22),u(.09,.174),r*.537,a)

    for j in range(12):
        angle=TAU*j/12+u(-.193,.193)
        foot=radial(angle,u(.021,.079))-Y*u(.016,.067)
        if j%4==1:
            limb(foot,angle,u(.076,.141),u(.243,.358))
        else:
            limb(foot,angle,u(.197,.29),u(.095,.206))
    print('LOD terminal count',len(axes.tips),'skeleton axes',len(axes.axes),flush=True)
    return axes


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    axes=thicket(int(args[1]) if len(args)>1 else 4982)
    obj=fuse(axes.g,.00251)
    publish(obj,args[0],'acropora',radial_skin,cortex(axes,'fork'),
            [63000,11900,2280],14.,unwrap=axes.unwrap)
