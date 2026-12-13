"""Small plankton pickers. Blender authoring script for both adult phases."""
from pathlib import Path
import sys
from math import sin, pi
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, EDGE, INK, Vector, blend, finishes, smooth
from form import begin
from lyre import caudal, median, paired
from pelagic import Fish, ocular, cover
from saffron import scales


class Basslet(Fish):
    def point(self,x,angle):
        # Narrow, rounded flare of the scaled caudal peduncle. The last
        # several rows of scales cover the proximal rays in the midline.
        p=super().point(x,angle)
        f=smooth(-.178,self.root,x)
        p.x-=.032*f*sin(angle)**2
        p.y+=.001*f*f*(p.y-.003)/.051
        p.z*=1.-.861*f*f
        return p


def rig(b,display):
    joints=b.joints(-.498)
    for i,side in enumerate((1,-1)):
        joints.extend([
            (10+i,1,(.278,-.036,.062*side),(.116,-.012,.14*side)),
            (12+i,1,(.245,-.129,.029*side),(.177,-.215,.057*side)),
            (14+i,0,(.343,.027,.051*side),(.291,-.073,.062*side)),
        ])
    joints.append((16,0,(.427,-.057,0),(.494,-.031,0)))
    if display:
        joints.extend([(20,1,(.232,.167,0),(.183,.238,0)),
                       (21,20,(.183,.238,0),(.096,.301,0))])
    return joints


def cheek(g,b,i,side):
    def margin(t):
        return .311-.031*sin(pi*t)+.033*t,.036-.092*t-.043*t*t
    cover(g,b,i,side,margin,.056,.344,(.689,.278,.129),(.359,.143,.086),ridge=False)
    center=b.flank(.426,-.008,side)
    center.z+=.0007*side
    ocular(g,center,(.412,.146,side),.0248,(.974,.752,.297),
           (.137,.043,.082),(.661,.249,.106),1.199)
    if g.lod==2:
        return
    axis=Vector((.751,.263,side)).normalized()
    for x,y,r in ((.463,.004,.00263),(.469,-.002,.00194)):
        p=b.flank(x,y,side)
        g.layer(0,(.632,.154,.052))
        g.revolve(p,axis,[(r*1.31,-.0011),(r,.001),(r*.77,.0023),(r*.41,.0011)],EDGE,12)
        g.lens(p+axis*.00151,(r*.58,r*.62,r*.53),INK,12)


def mouth(g):
    def rim(u):
        q=2*u-1
        return Vector((.495-.058*q*q,-.026-.024*q*q,
                       q*(.033+.006*q*q+.002*sin(pi*q*q))))
    def chin(u,v):
        p=rim(u)
        q=abs(2*u-1)
        p.x+=.003*(1.-q*q)-.043*v*v
        p.y-=.004+(.031-.017*q*q)*v
        p.z*=1.+.061*sin(pi*v)-.86*v*v
        return p
    g.layer(16)
    g.patch(22,7,EDGE,chin,lambda u,v:blend((.61,.218,.105),(.859,.593,.339),.22+.78*v))
    g.layer(16,(.796,.299,.151))
    g.tube([chin(i/24,0) for i in range(25)],[.0009+.00246*sin(pi*i/24) for i in range(25)],EDGE,7)
    g.layer(0,(.347,.068,.051))
    g.patch(26,3,EDGE,lambda u,v:rim(u).lerp(chin(u,.21),v))
    g.tube([rim(i/28) for i in range(29)],[.00051+.00021*sin(pi*i/28) for i in range(29)],EDGE,7)
    g.layer(0,(.944,.337,.116))
    g.tube([rim(i/24)+Vector((-.001,.0034,0)) for i in range(25)],.00177,EDGE,7)


def build(folder,lod,display):
    begin()
    b=Basslet('basslet',(.226,.131,.029,-.052,-.122,-.184,-.241),.281)
    g=Anatomy(lod)
    b.loft(g)
    mouth(g)
    for i,side in enumerate((1,-1)):
        cheek(g,b,i,side)
        for lower in (False,True):
            paired(g,b,i,side,display,lower)
    for top in (True,False):
        median(g,b,display,top)
    caudal(g,b,display)
    materials=finishes(scales(lod,display))
    materials[2].name='m46'
    materials[3].name='m58'
    # Projected UVs on untextured lip tubes can extend past one. Keep
    # the packed scale at unity for membrane coordinates read directly
    # by the shader, outside glTF's sampled image transforms.
    g.uv=[(min(1.,max(0.,u)),min(1.,max(0.,v))) for u,v in g.uv]
    prefix='lyretail' if display else 'basslet'
    g.bind(materials,rig(b,display),folder/(prefix+'-'+str(lod)+'.glb'),.0083)


if __name__=='__main__':
    for lod in range(3):
        for display in (False,True):
            build(Path(sys.argv[sys.argv.index('--')+1]),lod,display)
