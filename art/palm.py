"""Brown understorey alga with a flattened apex and ten lateral blades."""
import math
import random
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import blend, smooth
from form import X, Y, Z, TAU, Vector, begin
from holdfast import Base
from bladder import along, radial
from haptera import weave
from ochrophyte import membrane, stipe

sin,cos=math.sin,math.cos


def shaft(t):
    # A solid foot narrows into a cylindrical stem. The upper part
    # expands across its axis as it runs into the terminal blade.
    spread=smooth(.694,1.,t)
    stem=.0084+.0047*t+.013*math.exp(-19.*t)
    p=Vector((.036*t+.009*sin(t*7.1),-.075+.8*t,.11*t*t-.026*sin(t*4.1)))
    return p,stem+.037*spread,stem*(1.-.624*spread)


def support(g):
    def skin(u,v):
        t=.879*v
        p,rx,rz=shaft(t)
        a=TAU*u
        j=1.+.032*cos(5.*a-v*6.)+.039*sin(3.*a+v*8.)
        taper=1.-.966*smooth(.741,.879,t)
        return p+X*(j*rx*taper*cos(a))-Z*(j*rz*taper*sin(a))
    def tint(u,v):
        return blend((.154,.104,.073),(.682,.653,.594),.132*v+.673*smooth(.672,.987,v))
    g.patch((21,11,5)[g.lod],(49,22,10)[g.lod],1,skin,tint,seal=True)
    for i in range((21,11,5)[g.lod]):
        clasp(g,i)


def runner(g,base,end,side,high,width,phase,res):
    path=[]
    for j in range(res+1):
        t=j/res
        arch=sin(math.pi*t)
        bend=arch*(.6+.53*sin(7.84*t+phase))
        p=base.lerp(end,t**1.21)+side*bend+Y*(arch*high)
        path.append(p)
    first=len(g.uv)
    weave(g,path,width,width*.132,(8,5,4)[g.lod],phase)
    for i in range(first,len(g.uv)):
        x,z,y=g.verts[i]
        g.uv[i]=(.5+4.39*x+.83*z,.5+y*3.73-1.63*z)
    return path


def clasp(g,i):
    # The basal strands fork and converge before entering the low
    # mineral seat. Keep the ends buried even at moderate crossfall.
    rng=random.Random(9265+i)
    a=i*2.39996+rng.uniform(-.29,.27)
    head=shaft(rng.uniform(.142,.228))[0]
    out=radial(a)
    side=out.cross(Y)
    end=out*rng.uniform(.031,.074)-Y*.047
    arc=rng.uniform(.014,.036)
    width=rng.uniform(.0031,.0054)
    g.layer(0,blend((.088,.041,.038),(.461,.278,.139),rng.random()))
    path=runner(g,head,end,side*rng.uniform(-.032,.023),arc,width,a,(18,7,4)[g.lod])
    count=(3,1,0)[g.lod]
    for j in range(count):
        branch=along(path,.197+j*.179+rng.random()*.089)
        reach=end+side*rng.uniform(-.034,.029)+out*rng.uniform(-.02,.018)
        fork=runner(g,branch,reach,side*rng.uniform(-.023,.016),.016,
                    .573*width,a+2*j,(10,4)[g.lod])
        if g.lod==0 and j%2:
            runner(g,along(fork,.41),reach-out*.022,out*.016,.012,.317*width,a,7)


def curve(root,angle,start,bow,phase,length,swing):
    # Integrate at the same stations on all tiers. Edge tangents
    # turn down under the submerged weight of the older tissue.
    n=192
    p=[root]
    dirs=[]
    for i in range(n+1):
        v=i/n
        a=angle+swing*v+.164*sin(6.3*v+phase)
        alpha=start-bow*v+.108*sin(9.41*v-phase)+.042*cos(16.*v+phase)
        tangent=Vector((cos(a)*cos(alpha),sin(alpha),sin(a)*cos(alpha)))
        across=Vector((-sin(a),0.,cos(a)))
        dirs.append((across,tangent.cross(across)))
        p.append(p[-1]+length/n*tangent)
    def sample(v):
        t=n*v
        i=min(n,int(t))
        return p[i].lerp(p[i+1],t-i),*dirs[i]
    return sample


def blade(g,k,rng):
    terminal=k==10
    rank=k//2
    sign=1 if k%2 else -1
    t=1. if terminal else .737+.047*rank+.016*(k%2)
    p,width,_=shaft(t)
    if not terminal:
        p+=X*sign*width*.894
    a=1.351 if terminal else (.0 if sign==1 else math.pi)+sign*(rank*.316-.772)
    start=1.216 if terminal else .291+.192*rank+rng.uniform(-.207,.21)
    bow=1.638 if terminal else rng.uniform(.858,1.65)+.043*rank
    length=1.113 if terminal else rng.uniform(.417,.683)+.064*rank
    width=.103 if terminal else rng.uniform(.048,.081)
    twist=-1.874 if terminal else rng.uniform(-2.91,2.47)
    roll=rng.uniform(-.558,.692)
    phase=rng.random()*TAU
    sample=curve(p,a,start,bow,phase,length,rng.uniform(-.49,.59))
    age=rng.uniform(.09,.374)+.102*(5-rank)
    nick=rng.uniform(.49,.931)
    def sheet(u,v):
        f=2.*u-1.
        if terminal:
            # The terminal lamina includes the flattened shoulder.
            # Its lower quarter stays seated against the lateral
            # insertions. V spans the entire connected sheet.
            s=.672+1.64*v
            if s<=1.:
                center,radius,depth=shaft(s)
                wrinkle=sin(s*129.+4.37*f)
                radius*=1.+.069*wrinkle
                return center-X*(f*radius)+Z*(.183*depth*f*f*wrinkle)
            v=(v-.2)*1.25
        w=sin(37.7*v+phase+f*2.)
        q=sin(18.*v+phase-f*2.4)
        surge=sin(77.*v+4.1*f+phase)
        end=v+(-.031*f*f+.013*w+.009*q)*v**8
        center,ax,ay=sample(max(0.,min(end,1.)))
        open_up=smooth(.011,.218,v)
        neck=.486 if terminal else .083
        size=width*(neck*(1.-open_up)+open_up*(.858+.106*q*f+.059*w))
        size*=1.-.511*smooth(.743,1.,v)
        bite=.597*age*max(f*sign,0.)**2*math.exp(-((v-nick)*48.)**2)
        size*=1.-bite+.031*surge
        r=roll+twist*v+.209*q+.049*w
        lift=.113*f*f+.047*w+.062*q*f+.042*f*f*surge-.068*cos(f*4.)
        sheet=center+size*((ax*cos(r)+ay*sin(r))*f+(ay*cos(r)-ax*sin(r))*lift)
        if terminal:
            q=shaft(1.+v*1.29)[0]-X*(f*size)
            return q.lerp(sheet,smooth(0.,.145,v))
        if v<.093:
            # Roll each thickened socket away from the common plane.
            q=center+Z*(size*f)
            if ax.z<0.:
                q=center-Z*(size*f)
            return q.lerp(sheet,smooth(0.,.093,v))
        return sheet
    def color(u,v):
        c=blend((.774,.729,.671),(.363,.267,.213),age*.834*v)
        stripe=(1.-smooth(.083,.184,abs(u-.5))) if terminal else 0.
        c=blend(c,(1.,1.,1.),stripe)
        return blend(c,(.777,.604,.357),.72*(1.-smooth(.0,.27 if terminal else .064,v)))
    g.layer(0)
    n=(85,40,20) if terminal else (68,31,13)
    g.patch((13,6,3)[g.lod],n[g.lod],0,sheet,color)


def build(folder,lod):
    begin()
    g=Base(lod)
    support(g)
    rng=random.Random(8846)
    for i in range(11):
        blade(g,i,rng)
    g.publish([membrane(lod),stipe(lod)],folder/('palm-'+str(lod)+'.glb'),.094)


if __name__=='__main__':
    for level in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),level)
