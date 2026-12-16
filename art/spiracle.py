"""Mould both orbits and spiracles into the leading edge of the disc."""
from math import cos, sin, exp, tau
from anatomy import Vector, blend, smooth, INK, LENS

CENTER=Vector((.39,.0055,.202))
AXIS=Vector((.373,.086,1.)).normalized()
ALONG=Vector((1.,0.,-.373)).normalized()
UP=AXIS.cross(ALONG)


def channel(x,z):
    a=(x-.314)/.038
    h=(abs(z)-.174+.011*a+.002*abs(a))/.0106
    return a,h


def mould(p):
    if p.x<.24 or not .12<abs(p.z)<.261: return p
    side=1 if p.z>0 else -1
    p.z*=side
    if p.y>.035:
        a,h=channel(p.x,p.z)
        p.y+=exp(-a**4.0)*(.005*exp(-2.4*(h-.69)**2)-.008*exp(-2.1*h*h))
    d=p-CENTER
    x,y=d.dot(ALONG),d.dot(UP)
    r=(x*x+(y-.086*x)**2*1.27)**.5
    f=smooth(.041,.0175,r)
    fold=.0087+.0015*cos(493.*r+.73*sin(x*112.))
    fold-=.0059*smooth(.016,.011,r)
    p+=AXIS*((fold-d.dot(AXIS))*f)
    p.z*=side
    return p


def groove(p):
    a,h=channel(p.x,p.z)
    dark=1.-.993*exp(-a**4.0-2.*h*h)
    return (dark,dark,dark)


def orbit(g,side,weights):
    def boundary(a):
        x=.01598*cos(a)-.00091
        y=.0149*sin(a)*(1.-.181*cos(a)**2)+.092*x-.00081*smooth(.5,.94,sin(a))
        return x,y
    def dome(x,y):
        h=.0132-.0073*((x+.0009)**2+y*y)/.000196
        p=CENTER+ALONG*x+UP*y+AXIS*h
        p.z*=side
        return p
    aperture(g,(86,52,23)[g.lod],side,dome,boundary,weights)


def aperture(g,n,side,dome,boundary,weights):
    def pupil(a):
        x=.00894*cos(a)-.0012
        y=.0076*sin(a)+.087*x-.0027*smooth(.28,.943,sin(a))*(.931-.264*cos(5.*a))
        return x,y
    def iris(u,v):
        x,y=pupil(tau*u)
        x0,y0=boundary(tau*u)
        return dome(x0+(x-x0)*v,y0+(y-y0)*v)
    def radial(u,v):
        a=tau*u
        striae=.53+.224*sin(33.*a-2.*v)+.11*sin(21.*a+v*3.)+.133*cos(a*4.+v)
        striae-=.165*sin(a)
        c=blend((.118,.193,.181),(.213,.136,.056),.561+.331*sin(a*5.))
        return blend(INK,c,striae*smooth(0.,.39,v)*smooth(1.,.764,v))
    def lens(u,v):
        a,b=pupil(tau*u)
        return dome(a*(1.-v)-.0012*v,b*(1.-v))
    g.layer(weights)
    g.patch(n,(11,7,4)[g.lod],LENS,iris,radial,reverse=side<0)
    g.layer(weights,(.0011,.0018,.0029))
    g.patch(n,(9,6,4)[g.lod],LENS,lens,reverse=side<0)
