"""Unrigged silhouette of the same animal for a small angular diameter."""
import math
import sys
from pathlib import Path
from random import Random

sys.path.insert(0,str(Path(__file__).resolve().parent))
from anatomy import Anatomy
from fringe import axis, curtain
from form import Y, TAU, begin
from finish import surface
from medusa import rim, radial, gland, APRICOT, CLOUD, OPAL


def appendages(g):
    rng=Random(3924)
    for j in range(12):
        a=TAU*j/12
        start=rim(a,1)
        length=rng.uniform(.57,.941)
        g.layer(0,(.315,.269,.285))
        g.tube([start-Y*(length*t)+radial(a+.83*t)*(.061*math.sin(4*t+j)*t)
                for t in [0,.21,.4,.68,1]],[.0061,.0049,.0041,.0031,.0015],0,3,False)
    # Keep the wavy leading edges of all eight curtains. The gaps
    # between the arms should still transmit light several metres out.
    for j in range(4):
        a=TAU*(j+.5)/4
        extent=.537+.043*math.sin(5.41*j)
        for side in [-1,1]:
            def sheet(u,t):
                d,width,ripple=curtain(a,j,t,u,side)
                return axis(a,t,extent)+d*width+Y.cross(d)*ripple
            g.layer(0,CLOUD)
            g.patch(2,11,0,sheet)


def make(path):
    begin()
    g=Anatomy(0)
    appendages(g)
    g.layer(0,APRICOT)
    gland(g,Y*.125,(.106,.053,.104),0,10)
    g.layer(0,OPAL)
    g.patch(32,7,0,lambda u,t:rim(TAU*u,t))
    m=surface('m34',(1.,1.,1.),0.,.239)
    m.surface_render_method='BLENDED'
    m.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.59
    g.publish([m],path/'medusa-group-0.glb')


if __name__=='__main__':
    make(Path(sys.argv[sys.argv.index('--')+1]))
