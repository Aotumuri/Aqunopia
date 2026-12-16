"""A muscular oral margin, recessed palate and paired branchial baskets."""
from math import cos, sin, pi, tau
from anatomy import EDGE, INK, Vector, blend, smooth
from form import X, Y

CHALK=(.607,.633,.571)
VENOUS=(.198,.124,.091)
SLATE=(.014,.023,.035)


def lining(measure,u,v,side):
    z=.154*sin((u-.5)*pi)
    p=measure(z,0.,side)
    shape=sin(pi*u)
    fold=(.00173*cos(11*tau*u+4.1*v)+.00054*sin(27*tau*u+v*11.))*sin(pi*v)
    p.x-=v*(.134+.015*shape)
    p.y+=shape*(side*fold-.009*v+.0081*side*sin(v*pi))
    p.z*=1.-.083*v
    return p


def lip(g,curve,weights,side,skin):
    def edge(u,v):
        a=v*tau
        p=curve(u,.003)
        r=.0052*(1.+.13*cos(u*8.2)+.044*sin(u*63.)+.063*cos(27.*u))
        r*=.29+.71*sin(u*pi)**.46
        r*=.86+.12*sin(11.*u+v*4.)+.067*sin(41.*u+1.7*cos(22.*u))
        fold=1.+.108*cos(3.*a)-.056*sin(u*34.-4.*a)
        x=r*(cos(a)*1.13-1.27*sin(a)**2)
        return p+X*x+Y*(side*r*fold*sin(a))

    def tissue(u,v):
        inside=smooth(.327,-.374,sin(tau*v))
        spot=.226*sin(u*39.-v*4.)+.137*sin(u*213.+v*12.)
        spot+=.083*sin(79.*u+1.95*sin(6.*v))
        base=SLATE if side>0 else (.096,.126,.133)
        shade=(.017+.238*inside+.458*spot)*(.81+.19*cos(6.*u))
        return blend(base,CHALK,shade)

    g.layer(weights)
    g.patch((88,52,28)[g.lod],(15,10,7)[g.lod],skin,edge,tissue,reverse=side<0)


def cavity(g,measure,weights,skin):
    for side in [1,-1]:
        def curve(u,v):
            return lining(measure,u,v,side)
        def tissue(u,v):
            folds=.52+.23*cos(22*pi*u+3.4*v)+.101*cos(39*pi*u-7.*v)
            tissue=blend(VENOUS,CHALK,.317+.416*folds)
            return blend(tissue,SLATE,.967*smooth(.013,.519,v))
        g.layer(weights)
        g.patch((74,46,24)[g.lod],(16,10,6)[g.lod],skin,curve,tissue,reverse=side>0)
        lip(g,curve,weights,side,skin)


def sieve(g,measure,weights):
    # A narrow septum divides five dark recesses on each side. Each
    # arch carries an off-axis return instead of a flat transverse rib.
    def vault(u,v):
        d=abs(u-.5)
        arc=smooth(-.029,.354,d)
        height=.427*arc+.239*sin(6.1*d)+.018*cos(12.*v+7.*u)
        k=(v-height+.021*sin(13.*d+3.*v))/(.178-.106*arc)
        slot=smooth(-.042,.179,k)*smooth(5.11,4.62,k)
        slot*=smooth(.002,.024,d)*smooth(.412,.253,d)
        return slot*sin(pi*k)**2

    def pocket(u,v):
        p=lining(measure,u,1.,-1).lerp(lining(measure,u,1.,1),v)
        p.x+=sin(pi*v)*(.019*cos(9.*(u-.5))-.012*vault(u,v)**.52)
        return p

    def pattern(u,v):
        grain=.42+.071*cos(u*148.+v*7.)+.184*sin(v*26.+4.*u)
        sinew=blend((.047,.049,.047),(.182,.193,.189),grain)
        band=smooth(.029,.134,vault(u,v))
        return blend(sinew,INK,band)

    g.layer(weights)
    g.patch((82,43,21)[g.lod],(52,36,18)[g.lod],EDGE,pocket,pattern,reverse=True)
