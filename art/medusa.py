"""Parasol jelly. Radial hinges, a thick cap and branching gastric canals."""
import math
import sys
from pathlib import Path
from random import Random

sys.path.insert(0,str(Path(__file__).resolve().parent))
from anatomy import Anatomy, blend, smooth
from form import Vector, Y, TAU, begin
from finish import surface

GUT, THREAD, LACE, BELL = range(4)
SECTORS=16
BERRY=(.324,.036,.081)
APRICOT=(.893,.386,.182)
CLOUD=(.693,.512,.514)
OPAL=(.467,.695,.758)
INDIGO=(.074,.109,.176)


def radial(a):
    return Vector((math.cos(a),0,math.sin(a)))


def rim(a,t,inner=False):
    v=t*1.724
    lobe=.5-.5*math.cos(SECTORS*a)
    fringe=.5+.5*math.cos(2*SECTORS*a)
    e=smooth(.73,1,t)
    r=.37*math.sin(v)+.00024
    r*=1+.021*math.cos(4*a+.2)+.007*math.sin(7*a)+.013*math.cos(8*a)*t
    r+=e*(.012*lobe+.005*fringe)+.00283*math.sin(16*a+t*3.3)*t*t
    h=.038+.197*math.cos(v)+.007*t*math.cos(8*a)
    h+=.0037*math.cos(16*a+.58*math.cos(8*t))*t+.006*math.sin(4*a+.84)*t*t-.043*e*(.69*lobe+.31*fringe)
    if inner:
        r-=.012*math.sin(v)
        h-=.061*(1.-t*t)+.003
    return radial(a)*r+Y*h


def bones():
    joints=[(0,None,(0,0,0),(0,.12,0))]
    for j in range(SECTORS):
        d=radial(TAU*j/SECTORS)
        sites=[d*.107+Y*.177,d*.294+Y*.131,d*.372+Y*.003,
               d*.362-Y*.241,d*.33-Y*.556,d*.29-Y*.932]
        for i in range(5):
            n=1+j+SECTORS*i
            joints.append((n,n-SECTORS if i else 0,sites[i],sites[i+1]))
    for j in range(4):
        d=radial(TAU*(j+.5)/4)
        for i in range(3):
            n=81+j*3+i
            p=d*.051+Y*(.109-.183*i)
            joints.append((n,n-1 if i else 0,p,p-Y*.183))
    return joints


def spread(a,levels):
    sector=(a%TAU)*SECTORS/TAU
    j=int(sector)
    f=sector-j
    factors={}
    for i,w in levels:
        if w<=0: continue
        if not i:
            factors[0]=w
        else:
            factors[(i-1)*SECTORS+1+j%SECTORS]=w*(1-f)
            factors[(i-1)*SECTORS+1+(j+1)%SECTORS]=w*f
    return factors


def dome(p):
    a=math.atan2(p.z,p.x)
    r=math.hypot(p.x,p.z)
    k=smooth(.072,.22,r)
    h=smooth(.25,.357,r)
    return spread(a,[(0,1-k),(1,k-h),(2,h)])


def gland(g,p,size,slot,sides):
    def shape(u,t):
        a,b=TAU*u,(t-.5)*3.124
        lobe=1.+.067*math.sin(5*a+.362*b)+.112*math.sin(3*b-.57)
        return p+Vector((math.cos(a)*size[0]*math.cos(b)*lobe,
            math.sin(b)*size[1],-math.sin(a)*size[2]*math.cos(b)*lobe))
    g.patch(sides,max(5,sides//2),slot,shape,seal=True)


def cap(g):
    n,m=[(192,29),(96,15),(48,9)][g.lod]
    for inner in [True,False]:
        def color(u,t):
            a=u*TAU
            ribs=.5+.5*math.cos(16*a+.15*math.sin(15*t))
            q=.31*ribs+.18*smooth(.59,.76,t)+.13*math.sin(7*a+3*t)
            body=blend(OPAL,CLOUD if inner else (.741,.413,.447),q)
            return blend(body,(.745,.616,.401),smooth(.87,1.,t)*ribs)
        g.layer(dome)
        g.patch(n,m,BELL,lambda u,t:rim(TAU*u,t,inner),color,reverse=inner)
    # Close both sides on a scalloped lip, with a real rim in silhouette.
    g.layer(dome,OPAL)
    g.patch(n,2,LACE,lambda u,v:rim(TAU*u,1).lerp(rim(TAU*u,1,True),v))
    for i in range(SECTORS):
        a=TAU*i/SECTORS
        q=rim(a,1)
        g.layer(spread(a,[(2,1)]),APRICOT)
        gland(g,q-Y*.006,(.0098,.015,.009),GUT,(13,9,6)[g.lod])
        if not g.lod:
            g.layer(spread(a,[(2,1)]),CLOUD)
            g.tube([rim(a+.039,t) for t in [.74,.82,.92,1]],.0027,LACE,7)


def channels(g):
    rng=Random(392)
    n=(31,16,9)[g.lod]
    def path(a,start,end,width,branch=0):
        pts=[]
        for j in range(n+1):
            t=start+(end-start)*j/n
            b=a+.024*math.sin(t*11+a*3)+branch*((t-start)/(end-start))**.79
            p=rim(b,t,True)
            pts.append(p+Y*.004+radial(b)*(.0043*t))
        g.tube(pts,[width*(1.-.67*j/n) for j in range(n+1)],THREAD,6 if not g.lod else 4)
    for j in range(SECTORS):
        a=TAU*j/SECTORS
        g.layer(dome,blend((.448,.157,.093),CLOUD,rng.uniform(.18,.57)))
        path(a,.134,.997,.0036)
        if g.lod!=2:
            for sign in [-1,1]:
                path(a,rng.uniform(.35,.64),.914,.0024,sign*rng.uniform(.109,.174))
    g.layer(dome,(.713,.342,.184))
    m=(128,64,32)[g.lod]
    g.tube([rim(TAU*i/m,.913,True)+Y*.003 for i in range(m+1)],.0038,THREAD,6)


def materials():
    def clear(name,alpha,rough):
        m=surface(name,(1.,1.,1.),0.,rough)
        m.surface_render_method='BLENDED'
        m.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=alpha
        return m
    return [surface('m30',(1.,1.,1.),.024,.241),surface('m31',(1.,1.,1.),.012,.191),
            clear('m32',.77,.332),clear('m33',.31,.116)]


def make(folder,lod):
    from fringe import frills, feelers, rosettes
    begin()
    g=Anatomy(lod)
    rosettes(g)
    channels(g)
    frills(g)
    feelers(g)
    cap(g)
    g.bind(materials(),bones(),folder/('medusa-'+str(lod)+'.glb'),.023)


if __name__=='__main__':
    folder=Path(sys.argv[sys.argv.index('--')+1])
    for i in range(3): make(folder,i)
