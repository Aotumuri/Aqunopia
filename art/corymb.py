"""Densely budding tables with a continuous network under the bright canopy."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Vector, Y, TAU, begin
from colony import fuse, publish
from axes import radial, Axes
from shingles import cortex, radial_skin


def table(seed):
    rng=Random(seed)
    u=rng.uniform
    axes=Axes(Form())
    axes.g.revolve((0,0,0),Y,[(.122,-.107),(.166,-.033),(.144,.069),(.084,.145)],0)
    def roof(p):
        # A gently fluted outer fan drops towards the exposed edge.
        d=math.hypot(p.x,p.z)
        return .376-.367*d*d+.028*math.sin(p.x*19+math.sin(p.z*13))+.034*math.sin(14*p.z+5*p.x)
    def young(hinge,theta,r):
        size=u(.0092,.0167)
        delta=radial(theta,r)+radial(theta+1.571,u(-.024,.024))
        p=hinge+delta
        q=Vector((p.x,roof(p)+u(-.023,.031),p.z))
        if any((top-q).length<(.026 if r>.042 else .021) for top in axes.tips):
            return
        bend=hinge.lerp(q,.243)
        axes.support([hinge,bend],[1.37*size,1.16*size],10)
        axes.crown(bend,q,size,.347,theta,(q-bend).length/.0109)

    def comb(root,theta,length,count,d=0):
        # Outer spokes spread horizontally and fuse into a mesh.
        points=[root]
        radius=.025 if not d else .017
        for i in range(1,count+1):
            angle=theta+u(-.276,.276)
            point=points[-1]+radial(angle,length/count)
            point.y=roof(point)-u(.086,.144)
            points.append(point)
        widths=[radius*(1.38-.625*i/count) for i in range(count+1)]
        axes.support(points,widths)
        for i,p in enumerate(points[1:]):
            young(p,theta,u(.024,.081))
            wing=1 if i%2 else -1
            young(p,theta+wing*u(.88,2.16),u(.019,.074))
            if not d and i>1 and i%2==1:
                comb(p,theta-wing*u(.763,1.16),u(.064,.146),2,1)
        end=points[-1]
        young(end,theta+u(-.8,.8),u(.067,.104))
    for i in range(14):
        a=i*TAU/14+u(-.144,.154)
        foot=radial(a,u(.052,.107))-Y*.013
        arm=foot+radial(a,u(.012,.081))+Y*u(.173,.214)
        axes.support([foot,foot.lerp(arm,.56)+radial(a+.624,.021),arm],[.049,.037,.025])
        comb(arm,a,u(.246,.36),rng.choice((5,6,7)))
        young(arm,a+2.66,u(.037,.105))
        young(arm,a+3.68,u(.018,.086))
    for j in range(8):
        a=j*2.39996
        young(radial(a,.039)+Y*.13,a,u(.011,.051))
    print('LOD terminal count',len(axes.tips),'skeleton axes',len(axes.axes),flush=True)
    return axes


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    axes=table(2608)
    obj=fuse(axes.g,.00257)
    publish(obj,args[0],'corymb',radial_skin,cortex(axes,'table'),
            [96500,22200,3310],16.37,unwrap=axes.unwrap)
