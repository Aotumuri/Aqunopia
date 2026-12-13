"""Short, thick axial domes with wide corallites arranged in inclined rows."""
from pathlib import Path
import sys
import math
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Y, TAU, begin
from axes import Axes, radial
from colony import fuse, publish
from shingles import cortex, radial_skin


def mound(seed):
    rng=Random(seed)
    u=rng.uniform
    axes=Axes(Form())
    axes.g.revolve((0,0,0),Y,[(.14,-.103),(.214,-.035),(.241,.037),(.129,.118)],0)
    for i in range(12):
        a=TAU*i/12+u(-.16,.16)
        foot=radial(a,.076)-Y*.021
        path=[foot]
        length=u(.213,.312)
        tilt=u(-.055,.048)
        for j in range(1,5):
            f=j/4
            path.append(foot+radial(a+u(-.078,.078),length*f)+Y*(.125+tilt*f+.043*math.sin(f*3.3)))
        axes.support(path,[.091,.067,.063,.058,.044],16)
        for j,p in enumerate(path[1:]):
            along=j/3
            turn=a+(-1 if i%2 else 1)*u(.237,.761)
            top=p+radial(turn,u(.014,.087)+along*.113)+Y*(u(.212,.313)-along*.111)
            width=u(.025,.044)
            if not any((tip-top).length<.057 for tip in axes.tips):
                axes.crown(p,top,width,.32,turn,(top-p).length/.018,True)
            for k in range(rng.choice((1,1,2))):
                bearing=turn+u(.82,2.584)*(-1 if k%2 else 1)
                end=p+radial(bearing,u(.041,.097))+radial(a,along*.073)+Y*u(.055,.152)
                if min((end-tip).length for tip in axes.tips)>.056:
                    axes.crown(p,end,u(.017,.026),.327,bearing,(end-p).length/.014,True)
    print('LOD domes',len(axes.tips),flush=True)
    return axes


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    axes=mound(3218)
    obj=fuse(axes.g,.00256)
    publish(obj,args[0],'digits',radial_skin,cortex(axes,'digits'),
            [66250,14640,2510],10.627,unwrap=axes.unwrap)
