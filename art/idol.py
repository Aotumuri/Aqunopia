"""A laterally compressed grazer with a tubular rostrum and long banner."""
from pathlib import Path
import sys
import math
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, BODY, WHITE, TAU, finishes, smooth
from finish import surface
from form import begin
from teleost import Body
from pennant import outline

# Rest stations in total lengths. +X forward, +Y dorsal.
PROFILE=outline['profile']
PIVOTS=(.119,.044,-.025,-.106,-.19,-.254,-.309)
PENNANT=outline['pennant']


def drive(p):
    for i,x in enumerate(PIVOTS):
        if p.x>=x:
            f=smooth(.191 if not i else PIVOTS[i-1],x,p.x)
            return {i:1.-f,i+1:f}
    return {7:1.}


def bones():
    joints=[(0,None,(.119,0,0),(.341,-.032,0))]
    for i,x in enumerate(PIVOTS):
        tip=PIVOTS[i+1] if i<6 else -.493
        joints.append((i+1,i,(x,0,0),(tip,0,0)))
    for i,s in enumerate((1,-1)):
        joints.extend([
            (10+i,1,(.13,-.032,s*.061),(.006,.008,s*.106)),
            (12+i,1,(.132,-.241,s*.02),(.019,-.308,s*.033)),
            (14+i,0,(.228,.032,s*.053),(.153,-.143,s*.059)),
        ])
    joints.append((16,0,(.398,-.091,0),(.494,-.103,0)))
    for i,(a,b) in enumerate(zip(PENNANT,PENNANT[1:])):
        joints.append((20+i,19+i if i else 0,(*a,0),(*b,0)))
    return joints


class Disc(Body):
    def atlas(self,p,side):
        high,low,_,mid=self.section(p.x)
        den=high-mid if p.y>mid else mid-low
        t=math.acos(max(-1.,min(1.,(p.y-mid)/max(den,.001))))/TAU
        return (p.x+.301)/.783,t if side>0 else 1.-t

    def loft(self,g):
        g.layer(drive)
        g.patch((72,40,20)[g.lod],(111,62,33)[g.lod],BODY,
                lambda u,v:self.point(-.301+.783*v,u*TAU),seal=True,uv=lambda u,v:(v,u))


def build(folder,lod):
    from rostrum import features
    from pennant import fins
    from saddle import pigment
    begin()
    g=Anatomy(lod)
    body=Disc(PROFILE)
    body.loft(g)
    features(g,body)
    fins(g,body,drive,PENNANT)
    mats=finishes(pigment(lod,PROFILE))
    mats[2]=surface('m46',WHITE,.042,.248)
    mats[3].name='m47'
    mats.append(surface('m48',WHITE,.031,.512))
    g.unit_uv()
    g.bind(mats,bones(),folder/('idol-'+str(lod)+'.glb'),.027)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for lod in range(3):
        build(Path(args[0]),lod)
