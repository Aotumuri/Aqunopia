"""Continuous neck and skull, hooded eye, short cutting beak and nares."""
import math
from anatomy import EDGE, LENS, TAU, Vector, smooth, blend, spline

# axial distance, crown, jaw, cheek radius and maxillary seam
SKULL=[
    (.157,.046,-.061,.116,-.018),(.239,.039,-.068,.088,-.022),
    (.277,.037,-.062,.069,-.023),(.321,.036,-.053,.052,-.022),
    (.353,.047,-.05,.056,-.021),(.392,.062,-.051,.062,-.0175),
    (.429,.066,-.047,.058,-.0135),(.456,.061,-.041,.052,-.01),
    (.474,.054,-.034,.044,-.007),(.492,.046,-.027,.036,-.004),
    (.5,.04,-.022,.0285,-.003),(.507,.033,-.015,.021,-.002),
    (.511,.022,-.005,.012,-.003),(.513,.007,.0,.004,.001),
]
SOOT=(.009,.006,.005)


def head(x,a):
    top,bottom,width,seam=spline(SKULL,x)
    neck=smooth(.374,.315,x)
    fold=458*x+2.36*math.sin(2*a)+1.08*math.sin(9*a+164*x)+.639*math.sin(19*a-97*x)
    ripple=(.00112*math.sin(fold)+.00058*math.sin(1.856*fold-.78))*neck
    h=.5*(top+bottom)
    u=math.cos(a)
    y=h+u*(top-h+ripple)
    z=(width+ripple)*math.sin(a)*(1.-.059*u)
    groove=math.exp(-((y-seam)/.0029)**2)*smooth(.39,.432,x)
    z*=1.-.032*groove
    z*=1.-.026*math.exp(-((x-.454)/.022)**2-((y-.032)/.013)**2)
    return Vector((x,y,z))


def cheek(x,y,s):
    top,bottom,_,_=spline(SKULL,x)
    q=(2*y-top-bottom)/(top-bottom)
    return head(x,s*math.acos(min(1.,max(-1.,q))))


def weights(p):
    a=smooth(.221,.312,p.x)
    b=smooth(.303,.366,p.x)
    return {0:1.-a,1:a*(1.-b),2:a*b}


def orbit(g,s):
    # Ring rows. The eyelids follow the curved cheek instead of lying on
    # an inclined disc. Nictitating edges crest slightly above the lens.
    rows=[(.013,.006),(.416,.0056),(.597,.0052),(.77,.0045),(.96,.0037),
          (1.,.00345),(1.016,.0043),(1.13,.0046),(1.31,.0036),
          (1.42,.0024),(1.58,.00276),(1.832,.0012),(2.08,-.0009)]
    def row(u,j):
        a=u*TAU
        k,e=rows[j]
        w=k*.0155*math.cos(a)
        lid=math.sin(a)
        h=.00894*k*lid*(1.-.388*math.cos(a)**2)
        w*=1.-.216*smooth(1.,2.,k)
        h*=1.+.233*smooth(1.,2.,k)
        x=.454+w
        y=.032+h-.381*w
        floor=cheek(x,y,s)
        if j>=6:
            e+=.00038*math.sin(18*a+.67*j)*math.sin(math.pi*(j-6)/7)
        return floor+Vector((.163*e,.147*e,s*e))
    def iris(u,v):
        if v<.23:
            return (.0014,.0016,.0023)
        fleck=.291+.145*math.sin(u*TAU*37)+.086*math.cos(u*TAU*13)
        return blend((.013,.008,.005),(.239,.126,.044),
                     fleck*math.sin(v*math.pi)**1.57)
    def lid(u,v):
        crease=(.04,.351,.678,.946,.643,.941,.907,.989)[round(v*7)]
        power=1.-smooth(.3,.923,v)
        ridges=.13*math.cos(u*TAU*23+v*3)+.102*math.sin(37*u)
        level=crease+power*ridges
        return (level,level*.986,level*.952)
    def lens_uv(u,v):
        p=row(u,5+round(7*v))
        top,bottom,_,_=spline(SKULL,p.x)
        q=(2*p.y-top-bottom)/(top-bottom)
        return (p.x-.157)/.356,(s*math.acos(min(1.,max(-1.,q)))/TAU)%1.
    g.layer(2)
    n=(64,32,16)[g.lod]
    g.patch(n,5,LENS,lambda u,v:row(u,round(5*v)),iris,reverse=s>0)
    g.patch(n,7,4,lambda u,v:row(u,5+round(7*v)),lid,reverse=s>0,uv=lens_uv)
    g.layer(2,SOOT)
    g.lens(row(0,0),(.0012,.00093,.0005),SOOT,10)


def nostril(g,s):
    p=head(.505,s*.439)
    axis=Vector((.813,.529,.241*s)).normalized()
    n=(24,15,9)[g.lod]
    g.layer(2,(.117,.071,.039))
    g.revolve(p,axis,[(.0041,-.0018),(.0038,-.0002),(.0032,.00031),(.0024,.00026)],EDGE,n)
    g.layer(2,SOOT)
    g.revolve(p,axis,[(.00243,-.001),(.00225,.00039)],EDGE,n)


def mandible(g):
    n=(32,21,12)[g.lod]
    path=[]
    for i in range(-n,n+1):
        x=.51235-.109*(abs(i)/n)**1.38
        y=spline(SKULL,x)[3]
        p=cheek(x,y,1 if i>0 else -1)
        if i==0:
            p=Vector((.5133,y,0))
        path.append(p)
    g.layer(2,SOOT)
    g.tube(path,[.00017+.00058*math.sin(math.pi*i/(2*n)) for i in range(len(path))],EDGE,10)


def features(g):
    g.layer(weights)
    g.patch((70,44,24)[g.lod],(130,73,39)[g.lod],4,
            lambda u,v:head(.157+.356*v,u*TAU),uv=lambda u,v:(v,u),seal=True)
    for s in [-1,1]:
        orbit(g,s)
        nostril(g,s)
    mandible(g)
