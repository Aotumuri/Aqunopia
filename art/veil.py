"""A broad filter feeder. Rest lengths are in half spans, with +X forward."""
import sys
from pathlib import Path
from math import pi,tau,sin,cos,exp
sys.path.insert(0,str(Path(__file__).resolve().parent))
from form import begin,Vector
from anatomy import Anatomy,BODY,EDGE,finishes,spline,blend,smooth
from pectoral import disc_weights,RIBS
from lobes import gills
from ocellus import orbit
from hide import detail
from finish import surface
from photophores import skin
from rakers import throat,curtain,scoop,fringe_bones

# The trunk is much deeper than the leading edge. Paired ridges emerge
# behind the lateral eyes, then sweep back into the trailing margin.
PLAN=[
    (0.,.481,-.514,.144,.034),(.042,.486,-.493,.143,.033),
    (.112,.475,-.428,.117,.028),(.162,.455,-.408,.098,.026),
    (.189,.433,-.404,.081,.022),(.211,.376,-.377,.074,.021),
    (.226,.348,-.362,.068,.018),(.29,.325,-.324,.058,.019),
    (.407,.283,-.297,.046,.019),(.604,.177,-.249,.034,.024),
    (.779,.053,-.242,.023,.023),(.89,-.073,-.254,.016,.012),
    (.956,-.168,-.244,.009,.009),(.993,-.221,-.239,.004,.007),
    (1.,-.236,-.237,.0004,.005),
]
TAIL=(-.396,-.482,-.563,-.633,-.735,-.858)
BLUE=(.013,.038,.071)
PEARL=(.478,.551,.49)


def measure(z,v,side):
    d=abs(z)
    front,back,h,arch=spline(PLAN,d)
    x=front*(1-v)+back*v
    # Shallow scallops and three old notches along the thin trailing edge.
    x+=v**7*smooth(.211,.8,d)*(.0043*sin(213*d)+.004*sin(85*d))
    for p in [.68,-.393,-.411]:
        x+=.019*v**6*exp(-((z-p)/.0068)**2)
    bell=max(0.,sin(pi*v))
    y=arch*bell+.018*(v-.428)*exp(-d*12)+.034*d**2-.017*d
    y+=.0087*sin(v*8.+d*17.)*v**2+.003*sin(z*67.+v*4.17)*v**3
    gap=.053*smooth(.163,.098,d)*(1.-.106*exp(-d**2*1471)+.041*sin(43*z))
    h=h*bell**.562*(1.19-.419*v)+gap*max(0.,1.-v*3.8)**2
    h+=.023*exp(-((d-.191)/.018)**2-((x-.39)/.043)**2)*bell**.23
    ridge=exp(-((d-.093-.061*v)/.027)**2)*sin(v*pi)**2
    cable=smooth(.22,.43,d)*(.0017+.002*cos(193*d+15*v))*bell
    if side>0:
        y+=.019*ridge+.022*exp(-d*d*185)*bell**2
        y+=.009*exp(-((d-.231-.112*v)/.033)**2)*bell
    else:
        y-=.009*ridge+.0031*sin(156*d+.6*sin(v*11))*bell*exp(-12*d*d)
    return Vector((x,y+side*(h+cable),z))


def project(x,z,side):
    a,b,_,_=spline(PLAN,abs(z))
    return measure(z,max(0.,min(1.,(x-a)/(b-a))),side)


def atlas(p,side):
    a,b,_,_=spline(PLAN,abs(p.z))
    v=(a-p.x)/(a-b)
    return .5+.5*p.z,.5*v if side>0 else 1.-.5*v


def disc(g):
    g.layer(disc_weights)
    def span(u):
        d=2*u-1
        return d*(.624+.376*d*d)
    def along(v): return .5-.5*cos(pi*v)
    for side in [1,-1]:
        def tex(u,v):
            q=along(v)*.5
            return .5+.5*span(u),q if side>0 else 1.-q
        g.patch((181,108,62)[g.lod],(74,39,20)[g.lod],BODY,
                lambda u,v:measure(span(u),along(v),side),uv=tex,reverse=side>0)


def rudder(g):
    def skinning(p):
        for j,x in enumerate(TAIL):
            if p.x>=x-.056:
                f=smooth(TAIL[j-1]-.056 if j else -.342,x-.056,p.x)
                return {20+j if j else 0:1-f,21+j:f}
        return 26
    g.layer(skinning)
    def spine(u,v):
        a=tau*u
        r=.011+.061*exp(-v*6.)-.0103*v
        return Vector((-.321-.675*v,.016*sin(v*6.589)+r*1.05*sin(a),r*cos(a)))
    g.patch((29,17,9)[g.lod],(51,26,16)[g.lod],EDGE,spine,
            lambda u,v:blend(BLUE,PEARL,smooth(.06,-.94,sin(tau*u))*.33),seal=True)
    # Lateral fins and a soft dorsal keel merge gradually with the tail.
    for sign in [-1,1,0]:
        def foil(u,v):
            a=tau*u
            x=-.429-.247*v-.117*cos(a)*(1-v**1.27)
            x+=v**2*(.028*sin(2.51*v)+.0061*cos(5.4*cos(a)))+.0023*v*sin(43*v+cos(a)*5)
            k=sin(a)*(.014-.013*v)*(1.+.087*cos(28*float(cos(a))+v*3.))
            width=.004+.163*v+.021*cos(a)*v if sign else .017+.145*v+.008*cos(a)*v
            if sign: return Vector((x,k-.043*v**2+.023*sin(x*13)*v,sign*width))
            return Vector((x+.111,width,k))
        g.patch((42,26,16)[g.lod],(21,13,7)[g.lod],EDGE,foil,
                lambda u,v:blend(BLUE,(.167,.226,.227),.74*v**3),seal=True)
    if g.lod==2: return
    for s in [-1,1]:
        for i in range(5):
            x=-.471-i*.063
            g.layer(skinning,BLUE)
            g.tube([(x+.03,.016*sin((-x-.351)/.675*6.589),.003*s),
                    (x,-.012,.01*s),
                    (x-.047,-.023,.025*s),(x-.086,-.034,.029*s)],
                   [.005,.008,.005,.0006],EDGE,9)


def skeleton():
    joints=[(0,None,(0,0,0),(.401,0.,0.))]
    for i,side in enumerate((1,-1)):
        base=1+10*i
        def rib(d):
            x,z,_,_=spline(PLAN,d)
            return (x*.61+z*.39,0.,d*side)
        for j,start in enumerate(RIBS):
            end=RIBS[j+1] if j<6 else 1.
            joints.append((base+j,base+j-1 if j else 0,rib(start),rib(end)))
        joints.extend([(31+2*i,0,(.35,-.019,side*.158),(.485,-.046,side*.16)),
                       (32+2*i,31+2*i,(.485,-.046,side*.16),(.661,-.063,side*.216))])
    joints.append((30,0,(.253,-.074,0),(.483,-.057,0)))
    for j,start in enumerate(TAIL):
        end=TAIL[j+1] if j<5 else -1.
        joints.append((21+j,20+j if j else 0,(start,0.,0.),(end,0.,0.)))
    return joints+fringe_bones(measure)


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    disc(g)
    throat(g,measure,disc_weights)
    for i,side in enumerate((1,-1)):
        scoop(g,i,side)
        orbit(g,project,side)
        gills(g,project,side,atlas,disc_weights)
        curtain(g,measure,i,side)
    rudder(g)
    coating=finishes(skin(lod))[:3]+[detail(lod),surface('m39',(.391,.281,.247),0.,.852),
      surface('m36',(1.,1.,1.),.012,.449)]
    coating[1].name='m37'
    coating[3].name='m38'
    g.bind(coating,skeleton(),folder/f'veil-{lod}.glb',occlusion=.083)


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for tier in range(3): build(folder,tier)
