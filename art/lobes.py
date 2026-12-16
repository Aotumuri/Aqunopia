"""Folded cephalic fins, recessed intake, eyes, spiracles and gill covers."""
import math
from anatomy import BODY, EDGE, INK, Vector, blend, smooth
from form import TAU
from intake import cavity, sieve
from spiracle import orbit

SKIN,THROAT=3,4

DARK=(.009,.017,.029)
LIGHT=(.394,.47,.443)


def cephalic(g,i,side):
    # Curled cartilage, with a dark outside rolling to a pale inner lip.
    # The root is buried below the orbit. An edge return gives the blade
    # visible thickness when viewed from the front.
    def weights(p):
        base=31+i*2
        if p.x<.484:
            f=smooth(.384,.473,p.x)
            return {0:1.-f,base:f}
        f=smooth(.493,.577,p.x)
        return {base:1.-f,base+1:f}
    def cross(a,v):
        t=.5-.5*math.cos(TAU*a)
        # The blade flattens into a cupped tip. Both sides roll into a
        # single smooth binding, thickest just ahead of the shoulder.
        u=.5+(t-.5)*(1.-.997*max(0.,(v-.74)/.26)**2)**.51
        return u,math.sin(TAU*a)
    def shell(turn,v):
        v=1.-(1.-v)**1.31
        u,wall=cross(turn,v)
        s=math.sin(v*math.pi)
        a=-1.876-1.403*v+u*(1.893+1.487*s+1.031*v)
        width=.0423+.015*s-.0091*v**2
        thickness=(.0073-.0039*v)*smooth(1.027,.873,v)
        r=width+.0018*math.sin(3.*a+v*10.)+thickness*wall
        z=.144+.004*s-.094*v**2.04-.016*v**12+r*math.cos(a)
        y=-.009-.028*s-.024*v+.0074*v**3+r*math.sin(a)*(1.33-.5*v)
        x=.323+v*(.305+.018*math.sin(u*math.pi)+.01*u)-.019*v**6
        return Vector((x,y,side*z))

    def shade(turn,v):
        v=1.-(1.-v)**1.31
        u,wall=cross(turn,v)
        fringe=.42+.074*math.sin(6.*v)+.016*math.sin(v*26.+6.*u)
        k=smooth(fringe-.103,fringe+.082,u-.213*v)
        slate=blend(DARK,(.044,.079,.092),.55+.23*math.sin(v*17.-u*4.))
        k*=.38+.62*smooth(-.92,-.19,wall+.17*math.sin(7.*v))
        k+=.217*smooth(.613,.974,v)+.19*smooth(.719,.917,u)
        k+=.131*smooth(.257,.036,u)+.144*smooth(.183,.013,abs(wall))
        return blend(LIGHT,slate,k)
    g.layer(weights)
    n,m=(76,46,24)[g.lod],(37,23,12)[g.lod]
    g.patch(n,m,SKIN,shell,shade,reverse=side<0,seal=True)


def gills(g,project,side,atlas,weights=0):
    for j in range(5):
        def seam(u,v=0.):
            bow=math.sin(math.pi*u)**.56
            x=.311-.048*j-.042*u-.012*math.sin(math.pi*u)+v*.025*bow
            z=(.042+j*.0011+(.117-.012*j)*u)*side
            return project(x,z,-1)
        def flap(u,v):
            elevation=.0082*math.sin(math.pi*u)**.65*(1.-v)**1.16
            return seam(u,v)+Vector((0,.00031-elevation,0))
        def shade(u,v):
            value=.36+.64*smooth(.009,.31,v)
            return (value,value,value)
        n=(24,15,9)[g.lod]
        g.layer(weights,INK)
        g.tube([seam(k/n) for k in range(n+1)],
               [.00027+.0051*math.sin(math.pi*k/n)**.73 for k in range(n+1)],EDGE,8)
        g.patch(n,7,BODY,flap,shade,reverse=side>0,uv=lambda u,v:atlas(flap(u,v),-1))


def head(g,measure,weights):
    cavity(g,measure,weights,SKIN)
    sieve(g,measure,weights)
    for i,side in enumerate((1,-1)):
        cephalic(g,i,side)
        orbit(g,side,weights)
