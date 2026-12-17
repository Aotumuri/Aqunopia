"""Renewing tables with a connected lower lattice and an uneven growing edge."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Vector, Y, TAU, begin
from colony import fuse, publish
from axes import radial, Axes, basis
from table_cups import calices
from shingles import cortex, radial_skin


def crown(axes,rng):
    # Keep the clusters sparse in eroded gaps, where the last few
    # inclined shoots remain visible along an older, exposed rib.
    u=rng.uniform
    def accept(p,radius):
        return not any((p-tip).length_squared<radius**2 for tip in axes.tips)

    def terminal(hinge,q,width,angle):
        axis=(q-hinge).normalized()
        h=(q-hinge).length
        side=radial(angle+1.767,u(-.084,.27)*h)
        bend=hinge.lerp(q,.394)+side*.334
        taper=u(.7,.96)
        points=[hinge-axis*.002,bend,bend.lerp(q,.64),q-axis*width*.474,q]
        thick=[1.28*width,width*1.14,width*taper,.67*width,.397*width]
        # One UV frame through the shallow bend keeps the tile aligned.
        # At a deep graft the metric guard falls back to a joint projection.
        axes.g.tube(points,thick,0,9)
        arm,flank=basis(axis,radial(angle))
        axes.axes.append((hinge,axis,arm,flank,h,.91*width,angle))
        axes.shoots.append((hinge,q,width))
        axes.tips.append(q)
        axes.pores.append(q)
        return bend

    def grow(p,angle,edge):
        width=u(.0067,.0107)
        offset=radial(angle,u(.01,.052)*(.57+edge))
        q=p+offset
        h=roof(q)-p.y+u(-.026,.013)
        if h<.029 or not accept(q+Y*h,.023): return
        q.y+=h
        bend=terminal(p,q,width,angle)
        for i in range(rng.choice([1,1,2,2,3])):
            theta=angle+TAU*(i*.38197+u(-.21,.21))
            start=bend.lerp(q,u(-.29,.412))
            tip=start.lerp(q,u(.46,.94))+radial(theta,u(.014,.029))
            tip.y+=u(-.006,.014)
            if tip.y-start.y>.015 and accept(tip,.0135):
                terminal(start,tip,width*u(.439,.721),theta)
    return grow


def roof(p):
    x,z=p.x,p.z
    r=math.hypot(x,z)
    a=math.atan2(z,x)
    # One flank sheared during growth. Fluted sectors run towards
    # the rim while the sheltered edge turns upwards into the light.
    notch=math.exp(-111*((x+.167)**2+(z-.193)**2))
    return (.367-.286*r*r+.093*x+.027*math.sin(14*z+3*x)
            +r*(.049*math.sin(7*a+3*r)+.027*math.sin(11*a-5*r))
            +.012*math.sin(23*x-15*z)-.089*notch)


def pedestal(axes):
    # Polylobate basal crust. Low ribs spread over the attachment first,
    # then converge into the fused trabeculae below the platform.
    g=axes.g
    last=None
    n=112
    for r,h in [(.106,-.112),(.172,-.033),(.184,.004),(.186,.046),
                (.161,.094),(.131,.123),(.103,.141),(.069,.162)]:
        points=[]
        for j in range(n):
            t=-j*TAU/n
            spread=.094*math.cos(6*t+5*h)+.076*math.sin(13*t-7*h)+.048*math.sin(19*t+9*h)
            rough=.008*math.sin(9*t-3*h)+.009*math.sin(5*t+9*h)
            points.append(radial(t,r*(1+spread))+Y*(h+rough))
        loop=g.points(points)
        if last: g.stitch(last,loop,0)
        else: g.face(tuple(reversed(loop)),0)
        last=loop
    g.face(last,0)
    # Centimetre-scale resettlement and overgrowth. Low flanges break
    # up the exposed rock boundary without growing adventitious roots.
    rng=Random(496)
    for j in range(79):
        t=j*2.39996
        h=rng.uniform(.073,.148)
        r=.181-.67*(h-.056)
        p=radial(t,r+rng.uniform(-.024,.007))+Y*h
        s=rng.uniform(.009,.031)
        axis=(radial(t)+Y*rng.uniform(.22,1.85)).normalized()
        g.revolve(p,axis,[(s*.71,-s*1.91),(s,-s*.71),(.87*s,s*.23),
                          (.621*s,.54*s),(.194*s,.68*s)],0,9)


def table(seed):
    rng=Random(seed)
    u=rng.uniform
    axes=Axes(Form())
    sprout=crown(axes,rng)
    pedestal(axes)
    joints=[]
    branches=[]

    def reach(origin,theta,length,count,major):
        run=[origin]
        radius=u(.019,.025) if major else u(.011,.016)
        curve=u(-.21,.21)
        for i in range(1,count+1):
            a=theta+curve*i/count+u(-.386,.386)
            pos=run[-1]+radial(a,length/count)
            target=roof(pos)-u(.061,.094)
            pos.y=max(run[-1].y-.043,min(run[-1].y+.04,target))
            run.append(pos)
        axes.support(run,[radius*(1.29-.819*i/count) for i in range(count+1)])
        for i,p in enumerate(run[1:]):
            branches.append((run[i],p,theta,major))
            if major and i%2==0:
                for sign in (1,-1):
                    reach(p,theta+sign*u(.749,1.476),u(.077,.145),3,False)
            if not major and i==2:
                close=min(joints,key=lambda a:(p-a).length_squared,default=None)
                if close and .022<(p-close).length<.057:
                    axes.support([p,close],[.0095,.0084],8)
            joints.append(p)

    for i in range(13):
        a=i*TAU/13+u(-.128,.089)
        foot=radial(a,u(.042,.104))-Y*.017
        arm=foot+radial(a,u(.026,.076))+Y*u(.185,.227)
        # Buttresses originate well inside the shared mass, then flare
        # under the older horizontal arms. Keep their hollows irregular.
        knee=foot.lerp(arm,.643)+radial(a+.827,.016)
        joint=arm+radial(a+.617,.067)+Y*(.014+.022*math.sin(a*8.39))
        axes.support([foot,knee,arm],[.046,.033,.023])
        bridge=radial(a-.262,.13)+Y*(.107+.023*math.sin(a*7.14))
        axes.support([knee,bridge,joint,arm],[.029,.023,.013,.014],11)
        reach(arm,a,u(.212,.307),6,True)
    for start,end,a,major in branches:
        if rng.random()<.075: continue
        edge=min(1.,math.hypot(end.x,end.z)*2.367)
        sprout(end,a+u(-.674,.674),edge)
        if major or rng.random()<.674:
            sign=rng.choice([-1,1])
            sprout(start.lerp(end,u(.162,.797)),a+sign*u(.978,2.124),edge)
    # Old fused support, then shorter renewed shoots over the crown.
    for i in range(9):
        a=i*TAU/9
        p=radial(a,.068)+Y*.103
        axis=radial(a+.148,.034)+Y*u(.168,.223)
        end=radial(a+.82,.111)+Y*u(.259,.281)
        mid=axis.lerp(end,.43)+Y*.036
        axes.support([p,axis,mid,end],[.034,.024,.018,.012])
        for j in range(4):
            pivot=mid.lerp(end,(j+.27)/4)
            sprout(pivot,a+u(-2.77,2.77),.38)
    for i in range(16):
        a=i*2.39996
        sprout(radial(a,.052)+Y*.248,a+math.pi,.27)
    print('LOD terminal count',len(axes.tips),'skeleton axes',len(axes.axes),flush=True)
    return axes


def encrust(axes):
    paint=cortex(axes,'table')

    def color(p,n,exposure):
        young=paint(p,n,exposure)
        # A gradient of coralline crust, bare carbonate and fine fouling
        # where healthy tissue gives way to the older shaded base.
        u,v,h=p
        wave=math.sin(67*u+51*v-23*h)*.42+.29*math.sin(93*v+14*u)+.29*math.sin(124*h+51*u)
        k=max(0,min(1.,(.214+.043*wave-.027*n.z-h)*13.913))
        shade=(.51+.79*exposure**.78)*(.963+.301*wave)
        pigment=(.381-.137*wave,.443+.127*wave,.29-.116*wave)
        age=k*k*(3.-2.*k)
        return tuple(a*(1-age)+b*age*shade for a,b in zip(young,pigment))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    axes=table(2608)
    obj=fuse(axes.g,.00243)
    publish(obj,args[0],'corymb',radial_skin,encrust(axes),
            [114000,22200,4070],19.88,decorate=calices(axes,args[0]),unwrap=axes.unwrap)
