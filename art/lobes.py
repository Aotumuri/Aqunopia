"""Folded cephalic fins, recessed intake, eyes, spiracles and gill covers."""
import math
from anatomy import BODY, EDGE, INK, Vector, blend, smooth
from form import TAU

SKIN,THROAT=3,4

DARK=(.009,.017,.029)
TISSUE=(.183,.132,.117)
LIGHT=(.736,.742,.667)
LIP=(.481,.523,.487)


def intake(g,measure,weights):
    # A continuous dark return from each lip enters the throat.
    def inner(u,v):
        z=.15*(2*u-1)
        edge=measure(z,0,side)
        return Vector((edge.x-.194*v,edge.y*(1.-.53*v)-.009*v,
                      z*(1.-.262*v)))
    def color(u,v):
        shade=.43+.31*math.cos(21*math.pi*u)
        return blend(INK,blend(TISSUE,LIP,shade),.077*smooth(.39,.0,v)**2)
    for side in (1,-1):
        g.layer(weights)
        g.patch((57,28,13)[g.lod],(12,6,4)[g.lod],THROAT,inner,color)
        g.layer(weights,DARK if side>0 else (.168,.19,.171))
        n=(43,31,19)[g.lod]
        g.tube([inner(i/n,0.) for i in range(n+1)],
               [.00032+.00271*math.sin(math.pi*i/n)**.6 for i in range(n+1)],EDGE,11)
    def wall(u,v):
        a,b=measure((2*u-1)*.15,0,1),measure((2*u-1)*.15,0,-1)
        return Vector((a.x-.193,((1.-v)*a.y+v*b.y)*.49-.009,a.z*.752))
    g.layer(0)
    g.patch(26,5,THROAT,wall,lambda u,v:INK)
    if g.lod==0:
        # Tapering folds catch a little light at the corners of the opening.
        for sign in (1,-1):
            for j in range(15):
                g.layer(0,blend(INK,TISSUE,.18+.09*math.sin(j*3)))
                x=.293+.008*j
                width=.127+.014*j/15
                points=[(x-.014*math.sin(t*.23),(t-7)*.004-.007,sign*(width-.015*math.sin(t*.23))) for t in range(15)]
                g.tube(points,.00126,THROAT,5)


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
    def fold(u,v,inside=0):
        curl=4.318+1.094*math.sin(v*math.pi*.87)-.63*v**3
        a=u*curl-1.68+.64*v
        radius=(.046-.0254*v**1.63+.0027*math.sin(a*2.1+v*9.))*(.86+.21*math.sin(v*math.pi))-.0031*inside
        x=.376+v*(.25+.025*math.sin(u*math.pi))+.022*u*v
        y=-.017-.024*math.sin(v*math.pi)+.031*v**3+radius*math.sin(a)
        z=.144+.018*math.sin(v*math.pi)+.033*v**3+radius*math.cos(a)
        return Vector((x,y,side*z))
    def color(u,v):
        k=smooth(.076,.36,u)*smooth(.947,.781,u)
        k*=.61+.24*math.cos(v*13.+u*.5)+.096*math.sin(u*38.)
        return blend(DARK,(.029,.041,.042),k)
    def lining(u,v):
        return blend(DARK,LIGHT,smooth(.93,.23,u)*smooth(.92,.6,v))
    g.layer(weights)
    n,m=(33,22,13)[g.lod],(29,18,10)[g.lod]
    g.patch(n,m,SKIN,fold,color)
    g.patch(n,m,SKIN,lambda u,v:fold(u,v,1),lining,reverse=True)
    for u in (0.,1.):
        g.layer(weights,blend(DARK,LIP,.28 if u==0 else .043))
        g.tube([fold(u,v/m,.5) for v in range(m+1)],.00184,EDGE,8)
    g.layer(weights,DARK)
    g.tube([fold(u/n,1.,.5) for u in range(n+1)],.0018,EDGE,7)


def orbit(g,project,side):
    pos=Vector((.39,.006,.202*side))
    axis=Vector((.41,.063,side)).normalized()
    forward=Vector((1,0,-.41*side)).normalized()
    up=axis.cross(forward)*side
    def surround(u,v):
        a=TAU*u
        upper=math.sin(a)
        length=.0141+.043*(1.-v)**1.42
        radius=.0127+.0241*(1.-v)**1.47
        x=math.cos(a)*length
        y=upper*(.83+.17*abs(upper))*radius+x*.021
        h=.0071-.039*(1.-v)**2.28-.002*math.sin(math.pi*v*3.6)
        h+=.0018*math.sin(a*3.)*(1.-v)*v+.0012*upper*v
        return pos+forward*x+up*y+axis*h
    def tone(u,v):
        k=.46+.31*math.sin(TAU*u)+.17*math.sin(TAU*u*4.+v)
        k*=.56+.44*math.cos(v*9.-1.8)
        return blend(INK,(.046,.073,.079),k)
    g.layer(0)
    g.patch((56,31,16)[g.lod],(19,12,7)[g.lod],SKIN,surround,tone)
    def iris(u,v):
        x=.0138*(1.-.39*v)*math.cos(u*TAU)
        y=.0129*(1.-.48*v)*math.sin(u*TAU)
        return pos+forward*x+up*y+axis*(.0068+.0024*math.sin(v*1.61))
    def strands(u,v):
        intensity=(.51+.24*math.sin(u*TAU*36.)+.13*math.sin(u*TAU*14.+v*3.))
        return blend(INK,(.154,.117,.048),math.sin(math.pi*v)*intensity)
    g.patch((72,38,20)[g.lod],6,EDGE,iris,strands)
    g.lens(pos+axis*.009,(.0093,.0076,.0052),(.001,.002,.004),34)
    # The spiracle folds back into the skin just behind the orbit.
    def hole(u,v):
        a=math.sin(math.pi*u)
        x=.294+.063*u
        z=(.178+.009*a-.015*v*a-.013*u)*side
        p=project(x,z,1)
        p.y+=a*(.0029+.0016*math.cos(v*math.pi))-.0003
        return p
    n=(25,15,9)[g.lod]
    g.layer(0,INK)
    g.patch(n,6,THROAT,hole)
    g.layer(0,(.014,.021,.024))
    g.tube([hole(i/n,.936) for i in range(n+1)],
           [.00028+.00163*math.sin(math.pi*i/n) for i in range(n+1)],EDGE,8)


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


def head(g,measure,project,weights,atlas):
    intake(g,measure,weights)
    for i,side in enumerate((1,-1)):
        cephalic(g,i,side)
        orbit(g,project,side)
        gills(g,project,side,atlas)
