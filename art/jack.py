"""A coastal carangid. Length along X is one body length from lip to fork tip."""
import json
import math
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import Anatomy, BODY, EDGE, INK, Vector, blend, finishes, smooth
from form import begin
from gilt import plates
from pelagic import Fish, cover, ocular
from sculls import appendages

PI=math.pi
STEEL=(.081,.132,.126)


class Jack(Fish):
    def __init__(self):
        joints=Path(__file__).resolve().parents[1]/'src'/'life'/'jack.json'
        super().__init__('jack',[row[0] for row in json.loads(joints.read_text())],.243)

    def point(self,x,angle):
        p=super().point(x,angle)
        shoulder=smooth(-.308,.014,x)*smooth(.341,.208,x)
        # Slightly flattened swimming muscle, a hollow behind the pectoral
        # base and the small fleshy keel on either side of the peduncle.
        p.z*=1.+.147*shoulder*math.cos(angle)**2
        pit=math.exp(-((x-.189)*19)**2-((p.y+.009)*24)**2)
        keel=math.exp(-((x+.339)*27)**2-((p.y-.001)*194)**2)
        socket=math.exp(-((x-.353)*36)**2-((p.y-.032)*36)**2)
        p.z+=math.sin(angle)*(.0043*keel-.0047*pit-.0046*socket)
        return p

    def rig(self):
        bones=self.joints(-.5)
        for i,s in enumerate((1,-1)):
            bones.extend([
                (10+i,1,(.204,.009,s*.067),(.096,-.009,s*.103)),
                (12+i,1,(.165,-.103,s*.021),(.058,-.137,s*.051)),
                (14+i,0,(.292,.059,s*.049),(.234,-.023,s*.071)),
            ])
        return bones+[(16,0,(.364,-.021,0),(.493,-.007,0))]


def orbit(g,b,s,center):
    axis=Vector((.283,.239,s)).normalized()
    ocular(g,center,axis,.0186,(.884,.329,.021),(.013,.01,.006),(.067,.073,.036),1.21)
    # A pigmented, asymmetrical rim overlaps the round eye and rolls
    # back into the cheek. Map directly into the adjacent scaled skin.
    def fold(u,v):
        a=2*PI*u
        h,k=math.sin(a),math.cos(a)
        r=.0182+(.0177+.0061*math.cos(3*a+.55)+.002*k)*v
        p=b.flank(center.x+r*k,center.y+h*r*(.951+.057*v)+.052*r*k,s)
        d=.00381+.00145*h+.00094*math.cos(3*a)
        lip=.00057*math.sin(v*PI*2.2)*math.exp(-v*3.)
        lift=(1.-smooth(.041,.82,v))*d+lip-.00031*v*v
        p.z+=s*lift
        return p
    def shade(u,v):
        k=smooth(.013,.51,v)
        return blend((.31,.249,.112),(1.,1.,1.),k)
    g.layer(0)
    g.patch((52,31,16)[g.lod],(9,6,4)[g.lod],BODY,fold,shade,reverse=s>0,
            uv=lambda u,v:b.atlas(fold(u,v),s))


def cheek(g,b,index,s):
    def at(x,y,raise_by=0.):
        return b.flank(x,y,s)+Vector((0,0,s*raise_by))
    def margin(t):
        return .249-.033*math.sin(PI*t)+.038*t**5,.08-.141*t-.023*t*t
    cover(g,b,index,s,margin,.085,.291,(.377,.301,.226),(.037,.044,.034),False)
    orbit(g,b,s,at(.353,.033,.00227))
    if g.lod==2:
        return
    # The bony preopercle skirts the cheek, then sweeps under the lower
    # margin of the orbit. The recess is deepest at the angle of the plate.
    points=[(.281,.047),(.275,.028),(.271,.007),(.27,-.014),(.279,-.032),
            (.305,-.042),(.331,-.043),(.35,-.037),(.367,-.026)]
    size=[.0002,.00069,.0007,.00067,.00058,.00051,.00035,.00023,.00023]
    for offset,lift,color in ((0.,.00034,(.142,.127,.101)),(.0016,.00081,(.343,.316,.247))):
        g.layer(0,color)
        g.tube([at(x+offset,y+offset,lift) for x,y in points],size,EDGE,8)
    for x,y,r in ((.409,.037,.00246),(.419,.033,.00166)):
        p=at(x,y)
        normal=Vector((.37,.393,s)).normalized()
        g.layer(0,(.065,.069,.028))
        g.revolve(p,normal,[(r*1.33,-.002),(r*1.23,.0002),(r*.838,.00057),(r*.51,.00031)],EDGE,16)
        g.lens(p+normal*.00056,(r*.62,r*.56,r*.52),INK,13)
    if g.lod==0:
        # Small sensory pits along the infraorbital canal.
        for j in range(13):
            t=j/12
            p=at(.321+.105*t,.006+.015*t-.014*math.sin(PI*t),.00035)
            r=.00042+.00027*math.sin(PI*t)
            g.layer(0,STEEL)
            g.post(p,(.27,.13,s),r,.0004,EDGE,6)


def snout(g,b):
    # Separate the throat and crown only along the gape. The mandible
    # remains continuous with the scaleless belly through a bank or yawn.
    def face(t,x,lower):
        p=b.point(x,2*PI*t)
        if lower:
            reach=smooth(.36,.465,x)
            p.x+=.0056*smooth(.428,b.nose,x)
            p.y-=.0054*reach
            p.z*=1.-.038*reach
        return p
    def bend(p):
        if p.x<=.321:
            return b.spine(p)
        jaw=smooth(.321,.402,p.x)
        return {0:1.-jaw,16:jaw}
    def at(u,v):
        t=t0+u*(t1-t0)
        return face(t,b.root+v*(b.nose-b.root),lower)
    n=(14,8,4)[g.lod]
    rings=(116,63,31)[g.lod]
    for t0,t1,lower in ((0.,.25,False),(.25,.75,True),(.75,1.,False)):
        g.layer(bend if lower else b.spine)
        g.patch(2*n if lower else n,rings,BODY,at,uv=lambda u,v:(v,t0+u*(t1-t0)))
    def cap(t0,t1,x,low,layer):
        pts=[face(t0+i*(t1-t0)/(2*n),x,low) for i in range(2*n+1)]
        g.layer(layer,(.162,.117,.062))
        g.face(g.points(pts[:-1] if x==b.root else pts),EDGE,True)
    cap(1.,0.,b.root,False,7)
    cap(-.25,.25,b.nose,False,0)
    cap(.25,.75,b.nose,True,16)
    def rim(u,lower):
        s=2*u-1
        x=b.nose-(b.nose-.36)*s*s
        return face(.25 if s>=0 else .75,x,lower)
    def lining(u,v):
        p=rim(u,False).lerp(rim(u,True),v)
        recess=math.sin(PI*v)
        p.z*=1.-.139*recess
        p.x-=.011*recess
        return p
    count=(60,36,22)[g.lod]
    def tissue(p):
        above=b.section(p.x)[3]
        w=smooth(above+.0006,above-.0041,p.y)*smooth(.321,.402,p.x)
        return {0:1.-w,16:w}
    g.layer(tissue)
    g.patch(count,10,EDGE,lining,lambda u,v:blend((.011,.004,.003),(.085,.028,.024),v**3))
    for low,hue,r in ((False,(.123,.084,.041),.00284),(True,(.381,.233,.161),.00356)):
        g.layer(bend if low else 0,hue)
        path=[rim(.063+.874*i/count,low) for i in range(count+1)]
        g.tube(path,[r*(.43+.6*math.sin(PI*i/count)) for i in range(count+1)],EDGE,10)
    for s in (-1,1):
        def plate(u,v):
            # The trailing tip tucks into the cheek just under the orbit.
            x=.359+.087*u+.0037*(1-u)*math.cos(2*PI*v)
            y=b.section(x)[3]+.0021-(.004+.019*(1.-u)**2)*v
            p=b.flank(x,y,s)
            p.z+=s*(.00336*math.sin(PI*v)-.0018*v+.00071)*smooth(1.,.764,u)-.0021*(1.-smooth(0.,.157,u))
            return p
        def tint(u,v):
            fold=.47-.21*math.sin(PI*v)+.21*math.sin(2*PI*v)
            return blend((.968,.839,.649),(.19,.141,.08),fold-.112*math.cos(20*u+26*v))
        g.layer(0)
        g.patch((26,15,10)[g.lod],9,BODY,plate,tint,uv=lambda u,v:b.atlas(plate(u,v),s))


def build(folder,lod):
    begin()
    g=Anatomy(lod)
    b=Jack()
    snout(g,b)
    for i,s in enumerate((1,-1)):
        cheek(g,b,i,s)
    appendages(g,b)
    g.unit_uv()
    g.bind(finishes(plates(lod)),b.rig(),folder/('jack-'+str(lod)+'.glb'))


if __name__=='__main__':
    for lod in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),lod)
