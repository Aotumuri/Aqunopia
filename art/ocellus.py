"""Recessed, hooded eye with a paired spiracle in the roof of the disc."""
from math import cos, sin, pi, tau
from anatomy import blend, smooth, Vector, INK, EDGE, LENS
from lobes import SKIN, THROAT


def orbit(g,project,side):
    pos=Vector((.39,.006,.202*side))
    axis=Vector((.41,.063,side)).normalized()
    forward=Vector((1.,0.,-.41*side)).normalized()
    up=axis.cross(forward)*side

    def socket(u,v):
        a=tau*u
        h,r=sin(a),cos(a)
        # The upper crease continues back along the lateral ridge. The
        # fleshy rim narrows to a pinched corner at the front.
        w=1.-v
        x=(.0157+.047*w**1.61)*r-.0073*w
        y=(.0126+.0263*w**1.26)*h*(1.-.198*r*r)+.131*x
        y-=smooth(.39,.98,h)*(.0021*v+.0031*w)
        d=.0083-.043*w**2.32+.0016*h*v
        d+=.0013*cos(v*27.+1.4*h)*smooth(.21,.88,v)
        d+=.00062*sin(8.*a+9.*w)*sin(v*pi)
        return pos+forward*x+up*y+axis*d

    def tissue(u,v):
        shade=.311+.27*sin(tau*u)+.13*cos(5*tau*u+v*4)
        shade*=.68+.32*cos(27.*v)
        dark=blend(INK,(.046,.074,.097),shade)
        return blend(dark,(.188,.141,.133),smooth(.891,1.,v)*.51)

    g.layer(0)
    n=(112,63,29)[g.lod]
    g.patch(n,(24,13,8)[g.lod],SKIN,socket,tissue,reverse=side<0)

    def pupil(a):
        x=.00953*cos(a)
        y=.00741*sin(a)+.00087*cos(a)
        y-=.0041*smooth(.17,.89,sin(a))*(1.-.22*cos(5*a))
        return x,y

    def cap(x,y):
        sag=.0127-.0063*((x/.0161)**2+(y/.0158)**2)
        return pos+forward*x+up*y+axis*sag

    def iris(u,v):
        a=tau*u
        x,y=pupil(a)
        return cap(.0167*cos(a)*(1.-v)+x*v,.015*sin(a)*(1.-v)+y*v)

    def color(u,v):
        a=tau*u
        filaments=.28*sin(37*a+1.3*v)+.159*cos(19*a-1.7*v)+.088*cos(a*12-4*v)
        shade=(.56+filaments-.208*sin(a))*smooth(.033,.41,v)*smooth(1.,.894,v)
        radial=blend((.076,.093,.085),(.207,.139,.054),.58+.356*cos(4*a+v))
        return blend(INK,radial,shade)

    g.patch(n,(11,8,5)[g.lod],EDGE,iris,color,reverse=side<0)
    # The dark cornea and iris meet on the same noncircular contour.
    def cornea(u,v):
        x,y=pupil(tau*u)
        return cap(x*(1.-v),y*(1.-v))
    g.layer(0,(.0008,.0012,.0027))
    g.patch(n,(9,6,4)[g.lod],LENS,cornea,reverse=side<0)
    spiracle(g,project,side)


def spiracle(g,project,side):
    def rim(u,v):
        a=sin(pi*u)
        x=.286+.071*u
        z=side*(.178+.011*a-.018*v*a-.013*u)
        p=project(x,z,1)
        p.y+=a*(.0017+.0039*cos(v*pi))-.00026
        return p
    n=(29,13,8)[g.lod]
    g.layer(0,INK)
    g.patch(n,6,THROAT,rim)
    for v in [0.,.58]:
        g.layer(0,(.022,.05,.071))
        g.tube([rim(i/n,v) for i in range(n+1)],
               [.00033+.0012*sin(pi*i/n) for i in range(n+1)],SKIN,9)
