"""Loft a reef swimmer around a continuously flexing axial skeleton."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, BODY, EDGE, LENS, INK, Vector, TAU, blend, finishes, smooth, spline
from form import begin
from livery import skin

# Longitudinal station, dorsal and ventral lines, half breadth and axial height.
TANG=[
    (-.333,.046,-.045,.011,.0),(-.291,.041,-.041,.015,.0),
    (-.238,.066,-.069,.023,.0),(-.186,.117,-.119,.036,.001),
    (-.085,.187,-.177,.056,.008),(.034,.219,-.202,.072,.012),
    (.14,.218,-.198,.074,.013),(.226,.188,-.178,.063,.011),
    (.299,.143,-.143,.051,.0),(.352,.096,-.109,.04,-.009),
    (.397,.043,-.081,.027,-.026),(.436,-.005,-.064,.018,-.034),
    (.458,-.019,-.052,.013,-.035),(.461,-.031,-.042,.006,-.036),
]
PIVOTS=(.181,.073,-.034,-.141,-.228,-.294,-.332)


def spine(p):
    # Linear neighbouring influences are smooth at every knot.
    for i,pivot in enumerate(PIVOTS):
        if p.x>=pivot:
            start=.31 if i==0 else PIVOTS[i-1]
            f=smooth(start,pivot,p.x)
            return {i:1.-f,i+1:f}
    return {len(PIVOTS):1.}


class Body:
    def __init__(self,sections):
        self.sections=sections

    def section(self,x):
        return spline(self.sections,x)

    def point(self,x,angle):
        top,bottom,width,h=self.section(x)
        side=math.sin(angle)
        up=math.cos(angle)
        depth=top-h if up>0 else h-bottom
        y=h+up*depth
        cheek=.0099*smooth(.157,.263,x)*smooth(.395,.281,x)
        relief=.975+.073*up-.071*math.sin(3.7*up)
        z=side*(width*relief+cheek)
        return Vector((x,y,z))

    def flank(self,x,y,side):
        top,bottom,_,h=self.section(x)
        q=(y-h)/max(.001,top-h if y>h else h-bottom)
        return self.point(x,side*math.acos(min(1.,max(-1.,q))))

    def loft(self,g):
        g.layer(spine)
        a,b=self.sections[0][0],self.sections[-1][0]
        g.patch((48,30,14)[g.lod],(73,47,24)[g.lod],BODY,
                lambda u,v:self.point(a+(b-a)*v,u*TAU),seal=True,uv=lambda u,v:(v,u))


def skeleton():
    joints=[(0,None,(.185,0,0),(.37,.0,.0))]
    for i,x in enumerate(PIVOTS):
        tip=PIVOTS[i+1] if i+1<len(PIVOTS) else -.519
        joints.append((i+1,i,(x,0,0),(tip,0,0)))
    for i,side in enumerate((1,-1)):
        joints.extend([
            (10+i,1,(.144,-.035,side*.071),(-.019,-.069,side*.163)),
            (12+i,1,(.123,-.176,side*.022),(-.014,-.218,side*.049)),
            (14+i,0,(.259,.051,side*.044),(.17,-.076,side*.063)),
        ])
    joints.append((16,0,(.397,-.049,0),(.466,-.053,0)))
    return joints


def eyes(g,at,side):
    # The limbus, variegated iris and reflective lens have separate curvature.
    center=at(.298,.064,side)
    radius=.0269
    axis=Vector((.263,.113,side)).normalized()
    g.layer(0,(.007,.014,.024))
    g.revolve(center,axis,[(radius*1.19,-.006),(radius*1.14,.001),(radius,.007),
                           (radius*.84,.01),(radius*.57,.011)],EDGE,34)
    def rings(u,v):
        a=u*TAU
        r=radius*(.53+.399*v)
        x=r*math.cos(a)
        y=r*math.sin(a)
        return center+Vector((x,y,-side*(.263*x+.113*y)))+axis*(.013-v*v*.004)
    def pigment(u,v):
        k=.237+.104*math.sin(u*TAU)+.14*math.cos(39*u*TAU)+.084*math.sin(11*u*TAU)
        k*=.49+.51*math.sin(v*math.pi)
        return blend((.012,.024,.026),(.415,.298,.069),k)
    g.patch((64,32,16)[g.lod],4,LENS,rings,pigment)
    g.lens(center+axis*.012,(.0179,.0184,.0103),(.0014,.0024,.0039),40)
    if not g.lod:
        for x,y in ((.038,-.012),(.056,-.021)):
            p=at(center.x+x,center.y+y,side)
            g.revolve(p,axis,[(.0041,-.002),(.0038,.002),(.0027,.003),(.0012,.002)],EDGE,12)
            g.lens(p+axis*.002,(.002,.002,.002),INK,8)


def lips(g,body):
    palate=Vector((.457,-.037,0))
    g.layer(0,INK)
    g.lens(palate,(.009,.006,.0176),INK,18)
    for upper in (1,-1):
        joint=0 if upper>0 else 16
        g.layer(joint,(.045,.037,.024) if upper>0 else (.389,.317,.215))
        points=[]
        for i in range(19):
            q=i/9-1
            points.append(palate+Vector((.007-.026*q*q,upper*(.0058-.0023*q*q),.0186*q)))
        g.tube(points,[.0056-.0022*(i/9-1)**2 for i in range(19)],EDGE,n=10)
    for side in [-1,1]:
        g.layer(16,(.533,.529,.429))
        p=body.flank(.397,-.071,side)
        g.tube([p,body.flank(.424,-.063,side),Vector((.458,-.048,.012*side))],
               [.001,.0044,.003],EDGE,n=9)


def flap(g,body,index,side):
    def curve(t):
        return .226-.057*math.sin(math.pi*t)+.038*t*t, .117-.249*t

    # A recessed gill cavity behind each cover. The posterior edge moves
    # while the hinge shares the fixed cheek's skin.
    g.layer(0,INK)
    g.tube([body.flank(*curve(i/24),side) for i in range(25)],
           [.0003+.0057*math.sin(math.pi*i/24) for i in range(25)],EDGE,8)

    def point(u,v):
        x,y=curve(u)
        q=body.flank(x+.085*(1-v),y,side)
        q.z+=side*((.0056+.0034*v)*math.sin(math.pi*u)**.91-.0041*(1-v)**2-.0007)
        return q

    def atlas(u,v):
        p=point(u,v)
        top,bottom,_,h=body.section(p.x)
        z=(p.y-h)/(top-h if p.y>h else h-bottom)
        angle=math.acos(min(1.,max(-1.,z)))/TAU
        return (p.x+.333)/.794,angle if side>0 else 1.-angle

    g.layer(lambda p:{0:1.-smooth(.246,.166,p.x),14+index:smooth(.246,.166,p.x)})
    g.patch((28,18,10)[g.lod],(9,5,3)[g.lod],BODY,point,reverse=side>0,uv=atlas)
    if g.lod==0:
        g.layer(14+index,(.064,.127,.135))
        g.tube([point(i/28,1.) for i in range(29)],.00081,EDGE,7)


def build(folder,kind,lod):
    from fins import appendages
    begin()
    g=Anatomy(lod)
    body=Body(TANG)
    body.loft(g)
    for index,side in enumerate((1,-1)):
        eyes(g,body.flank,side)
        flap(g,body,index,side)
    lips(g,body)
    appendages(g,body,spine)
    g.bind(finishes(skin(lod,kind)),skeleton(),folder/(kind+'-'+str(lod)+'.glb'))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    for lod in range(3):
        build(Path(args[0]),args[1] if len(args)>1 else 'tang',lod)
