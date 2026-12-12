"""Suspended tissues, folded oral curtains and free marginal filaments."""
import math
from random import Random

from medusa import (Y, TAU, SECTORS, GUT, THREAD, LACE, BERRY, APRICOT, OPAL, CLOUD,
                    blend, radial, rim, smooth, spread, dome, gland)


def rosettes(g):
    g.layer(0,BERRY)
    gland(g,Y*.124,(.052,.063,.047),GUT,(40,22,12)[g.lod])
    for j in range(4):
        u=radial((j+.5)*TAU/4)
        g.layer(0,blend(BERRY,APRICOT,.31))
        gland(g,Y*.148+u*.037,(.021,.035,.025),GUT,(20,12,7)[g.lod])
    n=(37,18,10)[g.lod]
    for j in range(4):
        a=TAU*j/4
        d=radial(a)
        side=Y.cross(d)
        def coil(t):
            theta=.616+5.074*t+.092*math.cos(t*4+a)
            p=(.1-.049*math.cos(theta))*d+.058*math.sin(theta)*side
            return p+Y*(.166-.018*math.sin(t*math.pi)+.004*math.sin(t*17+a))
        g.layer(dome,lambda p:blend(BERRY,APRICOT,.57+.37*math.cos(538*p.y)))
        g.tube([coil(i/n) for i in range(n+1)],[.006+.008*math.sin(i/n*math.pi) for i in range(n+1)],GUT,12)
        if not g.lod:
            g.layer(dome,CLOUD)
            for i in range(2,n-1,2):
                p=coil(i/n)
                gland(g,p+Y*.011,(.0032,.0051,.0039),THREAD,6)


def oral(j,t):
    root=81+j*3
    a=smooth(.037,.151,t)
    b=smooth(.178,.302,t)
    c=smooth(.338,.487,t)
    return {0:1-a,root:a-b,root+1:b-c,root+2:c}


def axis(a,t,extent):
    theta=a+.64*t+.28*math.sin(6*t+a)
    return radial(theta)*(.047+.114*t+.027*math.sin(t*8.6+a))+Y*(.119-extent*t)


def curtain(a,j,t,f,side):
    chord=.016+.051*math.sin(math.pi*t)**.6+.007*math.cos(t*22)
    theta=a+side*(1.35+.74*t+.416*math.cos(t*9+a))
    d=radial(theta)
    ripple=.012*math.sin(t*56+f*2+j)+.012*math.sin(t*23+a)
    return d,chord*f,ripple*(.23+1.2*f**2)


def frills(g):
    n=(11,6,4)[g.lod]
    m=(106,51,23)[g.lod]
    for j in range(4):
        a=TAU*(j+.5)/4
        extent=.537+.043*math.sin(5.41*j)
        def center(t):
            return axis(a,t,extent)
        g.layer(lambda p:oral(j,.119-p.y),blend(APRICOT,CLOUD,.44))
        g.tube([center(i/m) for i in range(m+1)],[.016-.012*i/m for i in range(m+1)],GUT,12)
        for side in [-1,1]:
            # Flattened, folded ribbons maintain a finite return edge.
            def sheet(u,t):
                r=TAU*u
                f=.5+.5*math.cos(r)
                d,width,ripple=curtain(a,j,t,f,side)
                fold=Y.cross(d)*(ripple+.0034*math.sin(r))
                return center(t)+d*width+fold+Y*(.005*math.sin(38*t+f+a)*f)
            g.layer(lambda p:oral(j,.119-p.y))
            g.patch(n,m,LACE,sheet,lambda u,v:blend(CLOUD,APRICOT,
                    .27+.28*math.cos(TAU*u)+.18*math.sin(v*61+a)),seal=True)
            if not g.lod:
                g.layer(lambda p:oral(j,.119-p.y),CLOUD)
                g.tube([sheet(0,i/m) for i in range(m+1)],.0027,THREAD,5)


def streamer(a,p):
    h=-p.y
    a1=smooth(-.009,.087,h)
    a2=smooth(.166,.338,h)
    a3=smooth(.443,.686,h)
    return spread(a,[(2,1-a1),(3,a1-a2),(4,a2-a3),(5,a3)])


def feelers(g):
    rng=Random(601)
    n=(35,18,10)[g.lod]
    for j in range(SECTORS*2):
        a=TAU*j/(2*SECTORS)
        length=rng.uniform(.651,1.081) if not j%2 else rng.uniform(.211,.544)
        growth=rng.uniform(.6,1.24)
        phi=rng.uniform(0,TAU)
        if j%2 and g.lod==2: continue
        origin=rim(a,1)
        u=radial(a)
        v=Y.cross(u)
        def at(t):
            curl=.026*math.sin(13*t+phi)+.009*math.sin(24*t+phi)
            sway=.101*math.cos(6*t+phi)+.023*math.cos(18*t+phi)
            p=origin+u*(.048*math.sin(4.132*t)+t*curl)+v*t*sway
            return p-Y*(length*t)+Y*.003
        g.layer(lambda p:streamer(a,p),lambda p:blend(OPAL,APRICOT,
                .235+.186*math.cos(p.y*64+.5*j)+(.27 if j%5==2 else 0)))
        samples=n if j%2==0 else n//2+1
        thickness=(.0044 if not j%2 else .0029)*growth
        path=[at(i/samples) for i in range(samples+1)]
        widths=[thickness*(1-.807*i/samples) for i in range(samples+1)]
        g.tube(path,widths,THREAD,(7,5,4)[g.lod])
        if g.lod or j%2: continue
        for k in range(1,6):
            t=.068*k
            p=at(t)
            g.layer(streamer(a,p),blend(CLOUD,BERRY,.31))
            gland(g,p,(1.35*thickness,.006,1.35*thickness),THREAD,5)
