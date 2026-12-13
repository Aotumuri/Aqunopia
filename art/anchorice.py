"""Cold shelf. Eroded rock cores, layered ice lobes and radiating platelets."""
import sys
from math import sin,cos,pi,tau,exp
from pathlib import Path
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))
from form import begin,Vector,X,Y,Z,basis
from anatomy import Anatomy,blend,smooth,WHITE
from finish import surface
from attachments import attached

STONE,ICE,SHEET=range(3)
SNOW=(.758,.829,.833)
PALE=(.273,.443,.495)
BLUE=(.053,.163,.223)
KELP=(.141,.096,.047)


def lump(g,seed,p,span,angle,skew,material,main=False):
    """Weathered blocks with pressed horizontal seams, facets and scalloped caps."""
    rng=Random(seed)
    stone=material==STONE
    n=((85,32,13) if main else (32,12,8))[g.lod]
    m=((39,14,6) if main else (16,6,4))[g.lod]
    if not main and g.lod==2 and max(span)<(.206 if stone else .143): return
    s=rng.uniform(0,16)
    power=rng.uniform(.36,.61) if stone else rng.uniform(.46,.87)
    seams=[(rng.uniform(-.7,.8),rng.uniform(.02,.11),rng.uniform(.028,.125)) for _ in range(6)]
    u=X*cos(angle)-Z*sin(angle)
    v=-X*sin(angle)-Z*cos(angle)
    def surface_at(a,b):
        t=(b-.5)*3.14
        r=max(.0001,cos(t))**power
        h=sin(t)
        f=tau*a
        x,z=cos(f),sin(f)
        step=h+.088*x+.078*z+.041*sin(5*z+4*x+s)
        groove=sum(d*exp(-((step-k)/w)**2) for k,w,d in seams)
        cracks=.079*cos(f*5+s+2*h)+.049*sin(f*7+4*h+.3*s)+.017*cos(f*13-h*17+s)
        scale=1.+.145*cos(3*f+h+s)+.074*sin(4*f-h)
        scale+=.039*cos(4*f+11*h+s)+.014*sin(f*17+step*21)
        scale+=cracks*(.681 if stone else .427)-groove*(.82 if stone else .627)
        if stone:
            # Hard mineral bands wear more slowly. Young faults and
            # undercut bedding planes form irregular steps on the face.
            cut=abs(sin(f*6+2*h+s)+.43*sin(f*11-3*h))
            scale+=.129*cut-.136*exp(-abs(sin(13*step+1.33+x))/.16)
            scale+=.071*abs(sin(19*f-3*step+s))-.041*cos(31*f+7*h)
        else:
            scale+=.067*abs(sin(8*f-11*step))+.04*cos(21*f+s+h*5)
        x,z=x*r*scale,z*r*scale
        height=h+r*(.11*x-.089*z+.076*cos(7*z+3*x+s)+.043*sin(9*x-6*z+s))
        return p+u*(span[0]*x)+v*(span[2]*z)+Y*(span[1]*height)+skew*h
    def tint(a,b):
        f=a*tau
        k=.473+.23*cos(7*f+b*13+s)+.259*sin(b*17+s)+.162*sin(29*f-b*36)
        if stone:
            color=blend((.023,.034,.042),(.248,.279,.238),k*.87)
            band=.24+.22*sin(b*5-f*2)+.131*cos(f*9)
            return blend(color,KELP,band*smooth(.36,.73,b))
        return blend(BLUE,SNOW,(.171+.668*b)*(.56+.69*k))
    g.layer(0)
    g.patch(n,m,material,surface_at,tint,seal=True)


def plate(g,seed,base,axis,tilt,radius,elongation,depth,kind):
    """An asymmetric wafer with clipped corners and a pair of fractured margins."""
    rng=Random(seed)
    n=(16,8,6)[g.lod]
    a,b=basis(axis)
    u=a*cos(tilt)+b*sin(tilt)
    v=axis.cross(u).normalized()
    s=rng.uniform(0,tau)
    notch=rng.uniform(-pi,pi)
    wide=rng.uniform(.052,.34)
    water=rng.uniform(.131,.93)
    edge_tone=blend(PALE,SNOW,min(1.,water+.29))
    root=blend(BLUE,PALE,water)
    rim=[(.92,-1.),(1.,-.38),(.986,.68),(.916,1.)] if not g.lod else [(.97,-1.),(1.,1.)]
    if g.lod==2: rim=[(1.,0.)]
    previous=None
    for fraction,height in rim:
        loop=[]
        for j in range(n):
            t=tau*j/n
            # Predominantly six-sided, with individual damage at the edge.
            side=(t+s+pi/6)%(pi/3)-pi/6
            chip=exp(-(1.-cos(t-notch))/.021)*wide
            r=fraction*(.894/cos(side)-chip+.087*cos(t*3+s)+.044*sin(t*7+s))
            x,z=cos(t)*r,sin(t)*r
            h=depth*(height+.246*sin(4*t+s)+.12*cos(t*9))
            spot=base+u*(radius*x)+v*(radius*z*elongation)+axis*h
            g.layer(0,blend(edge_tone,root,.143+.29*cos(2*t+s)))
            loop.extend(g.points([spot]))
            g.uv[-1]=(.5+.49*fraction*cos(t),.5+.49*fraction*sin(t))
        if previous is None:
            bottom=loop
        else:
            g.stitch(previous,loop,kind,True)
        previous=loop
    for sign,row in [(1,previous),(-1,bottom)]:
        # Keep a visible underside even for a single distant rim.
        g.layer(0,root)
        center=g.points([base+axis*(depth*sign*1.18)])[0]
        g.uv[-1]=(.5,.5)
        for j in range(n): g.face((row[(j-sign)%n],row[j],center),kind,True)


def spray(g,seed,base,direction,spread,length,width):
    rng=Random(seed)
    axis=direction.normalized()
    u,v=basis(axis)
    # A continuous frozen axis carries even the widely spaced outer plates.
    def stalk(t):
        return base+direction*t+u*(.087*length*sin(t*4.7+seed))
    g.layer(0,blend(PALE,SNOW,.29))
    stops=[-.25,.37,.85,1.02] if g.lod else [-.24,0.,.21,.32,.49,.64,.86,1.024]
    start=len(g.uv)
    g.tube([stalk(t) for t in stops],[length*(.37-.248*t) for t in stops],ICE,(11,7,4)[g.lod])
    g.uv[start:]=[(.5,.5)]*(len(g.uv)-start)
    # Overlap each small group with the preceding one. Large structural
    # plates remain at every level and keep their original inclination.
    for j in range(6):
        t=j/5
        center=stalk(t)
        for i in range(7):
            a=seed+j*.319+i*2.39996
            radial=u*cos(a)+v*sin(a)
            extent=length*(1.-.57*t)*rng.uniform(.76,1.26)*(.44 if i>=3 else 1.)
            normal=(axis*spread+radial*rng.uniform(.18,.93)).normalized()
            p=center+radial*(extent*.31)+axis*rng.uniform(-.18,.11)*length
            thick=extent*rng.uniform(.014,.079)*(1.12 if i==0 else .71)
            roll=rng.uniform(-pi,pi)
            ratio=width*rng.uniform(.71,1.26)
            if g.lod==2 and (i or j not in {1,3,5}): continue
            if g.lod==1 and i>=2: continue
            plate(g,j*71+seed*19+i,p,normal,roll,extent,ratio,thick,ICE if i==0 and (g.lod or j%3==0) else SHEET)


def shelf(g,style):
    h=[.244,.283,.183][style]
    level=Vector((0,-.105,0))
    skew=Vector((-.039,0,.051))
    lump(g,36+style,level,[(.451,h+.105,.316),(.344,h+.105,.287),(.505,h+.105,.39)][style],.66*style,skew,STONE,True)
    # Subordinate slabs enter the core below the water-worn shelf.
    stone=Random(8331+style)
    for j in range(13):
        a=j*2.4
        r=(.31 if style!=1 else .22)*stone.uniform(.64,1.38)
        p=Vector((r*cos(a),-.125+stone.random()*.228,r*sin(a)))
        span=(stone.uniform(.133,.212),h*stone.uniform(.23,.547),stone.uniform(.129,.293))
        lump(g,301+j,p,span,.33*style+stone.uniform(-.34,.24),skew*1.36,STONE)
    # Several accumulation regimes in the same water. One broad skirt,
    # an upright chimney and a windward bank of low curling sheets.
    hosts=[[(.17,.202,-.08,.225,.19,.179),(-.162,.195,.106,.28,.242,.212),
             (.057,.277,.083,.168,.183,.175)],
           [(.058,.263,-.027,.229,.274,.187),(-.117,.213,.04,.205,.176,.156)],
           [(-.19,.143,-.143,.285,.147,.18),(.189,.154,.043,.227,.141,.202)]][style]
    for j,(x,y,z,w,r,d) in enumerate(hosts):
        lump(g,391+j,Vector((x,y,z)),(w,r,d),.741*j,skew*.86,ICE)
    rng=Random(9987+style*139)
    rows=(10,9,10)[style]
    for j in range(rows):
        x,y,z,w,r,d=hosts[j%len(hosts)]
        a=1.319+j*2.4+style
        radial=Vector((cos(a),0,sin(a)))
        base=Vector((x,y,z))+radial*(w*.57)+Y*r*.474
        direction=radial*rng.uniform(.026,.142)+Y*(r*rng.uniform(.18,.85))
        if style==2: direction+=X*.053
        length=rng.uniform(.067,.145)*(.79 if style==2 else 1.)
        spray(g,199+j,base,direction,rng.uniform(.117,1.19),length,.817)
    # Lesser growth encroaching on the surrounding rock, packed into
    # the cracks along the waterline of the large ice lobes.
    for j in range(13):
        x,y,z,w,r,d=hosts[j%len(hosts)]
        a=2.22+j*2.4
        radial=Vector((cos(a),0,sin(a)))
        base=Vector((x,y,z))+radial*w*.89-Y*r*.33
        direction=radial*rng.uniform(.043,.123)+Y*rng.uniform(-.111,.114)
        p=base+direction*.32
        lump(g,709+j,p,(w*.42,r*.34,d*.43),-a,direction*.47,ICE)
        if g.lod==2: continue
        for i in range(8):
            if g.lod and i%2: continue
            axis=(Y*(.4+sin(a+i))+radial).normalized()
            plate(g,379+j*8+i,p+direction*(i*.109),axis,a+i,.075-.003*i,.73,.004,SHEET)


def build(folder):
    for style,name in enumerate(['firn','rime','druse']):
        for lod in range(3):
            begin()
            g=Anatomy(lod)
            shelf(g,style)
            attached(g)
            materials=[surface('m40',WHITE,0.,.843),surface('m41',WHITE,.023,.369),
                       surface('m42',WHITE,.031,.233)]
            g.publish(materials,folder/f'{name}-{lod}.glb',.18)


if __name__=='__main__':
    build(Path(sys.argv[sys.argv.index('--')+1]))
