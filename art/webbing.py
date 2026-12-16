"""Folded fins with paired mechanical rays, curved leading edges and thin webs."""
from math import sin, cos, exp, pi
from anatomy import Vector, FIN, EDGE, blend, smooth, spline


def field(g,group,count,point,color,radius=.00131):
    # Four UV ranges pack the median, caudal, pelvic and pectoral webs.
    # U measures ray intervals. V runs along a ray, not along the spine.
    n=count*(4,2,1)[g.lod]
    m=(12,7,4)[g.lod]
    g.patch(n,m,FIN,point,color,uv=lambda u,v:((group+u*count/32)*.25,v))
    # Tubular edges remain visible along the fin in profile and end on.
    for u in (0.,1.):
        g.color=blend(color(u,.39),(.427,.589,.513),.057)
        path=[point(u,i/m) for i in range(m+1)]
        g.tube(path,[radius*(1.-.893*i/m) for i in range(m+1)],EDGE,6)
    g.color=(1.,1.,1.)


def median(g,b,top):
    # Eight spines and thirteen soft rays on the wrasse, twelve and
    # ten on the chromis. Where the leading edge folds back, the rear
    # rays follow the body contour past their insertion on the spine.
    if b.small:
        start,end,count,hard=(.296,-.181,21,11) if top else (.081,-.182,11,1)
        line=([(0.,.009,.011),(.16,.036,.022),(.37,.062,.028),(.65,.081,.053),
               (.82,.092,.061),(.94,.079,.031),(1.,.051,.012)] if top else
              [(0.,.007,.013),(.21,.056,.035),(.66,.103,.059),(.89,.091,.045),(1.,.045,.015)])
    else:
        start,end,count,hard=(.201,-.291,20,7) if top else (-.017,-.297,12,1)
        line=([(0.,.013,.013),(.14,.042,.03),(.51,.056,.031),(.79,.066,.044),
               (.947,.077,.036),(1.,.068,.012)] if top else
              [(0.,.014,.012),(.17,.045,.027),(.48,.073,.061),(.76,.081,.042),(1.,.059,.014)])
    sign=1 if top else -1
    def point(u,v):
        x=start+(end-start)*u
        run,rise=spline(line,u)
        fold=sin(pi*u*count)**2
        sweep=x-run*v+.004*sin(pi*v)
        y=b.section(sweep)[0 if top else 1]
        height=rise-(.0036 if u*count<hard else .0021)*fold
        return Vector((sweep,y+sign*(height*v-.0042),(.0027*fold+.003*sin(u*8))*v))
    def color(u,v):
        if b.small:
            return blend((.071,.411,.328) if top else (.496,.627,.522),(.021,.156,.194),v)
        base=blend((.046,.211,.191) if top else (.126,.371,.312),(.006,.064,.149),v)
        band=smooth(.24,.07,abs(v-.557+.046*sin(8*u)))
        base=blend(base,(.535,.043,.138),band*.86)
        return blend(base,(.118,.379,.531),smooth(.882,1.,v))
    g.layer(b.spine)
    field(g,0,count,point,color,.00155)


def caudal(g,b):
    count=16 if b.small else 14
    def point(u,v):
        q=2*u-1
        fold=sin(pi*u*count)**2
        if b.small:
            reach=.092+.191*abs(q)**1.82-.007*abs(q)**19-.003*fold
            rise=.039+.063*v+.024*v*v*q*q
            x=-.221-reach*v+.012*sin(pi*v)*q*q
        else:
            reach=(.144 if b.initial else .129)+(.022 if b.initial else .038)*smooth(.32,.968,abs(q))+.006*q-.008*abs(q)**21-.0032*fold
            rise=.047+.042*v+.004*v*q*q
            x=-.332-reach*v+.009*sin(pi*v)*q*q
        y=.002+q*rise+.006*v*q*q
        return Vector((x,y,(.0021*fold-.004*q)*v))
    def color(u,v):
        q=abs(2*u-1)
        if b.small:
            hue=blend((.026,.405,.305),(.008,.19,.239),v*v)
            return blend(hue,(.052,.123,.143),smooth(.68,.13,q)*smooth(.26,.86,v))
        hue=blend((.034,.284,.195),(.013,.176,.312),smooth(.234,.921,v))
        if b.initial:
            return blend((.126,.397,.219),(.252,.093,.109),smooth(.118,.351,q)*smooth(.948,.314,q))
        stripe=smooth(.284,.061,abs(q-.584+.038*sin(31*u)))
        root=smooth(.185,.072,abs(v-.612+.133*q))
        hue=blend(hue,(.296,.043,.184),max(stripe*.764,root*.596))
        return blend(hue,(.046,.363,.454),smooth(.849,.988,v))
    g.layer(b.spine)
    field(g,1,count,point,color,.00232)


def pelvic(g,b,i,s):
    a=b.anchor(s,True)
    def point(u,v):
        span=(.149 if b.small else .137)*(.724+.276*cos(pi*(u-.193)))*v
        return a+Vector((-.017*u-span,-.001-.061*v*(1.-.85*u)+.006*sin(pi*v),
                       s*(-.012+.064*v+.009*u*v+.0017*sin(pi*u*5)**2*v)))
    def color(u,v):
        root=(.434,.542,.483) if b.small else (.181,.419,.341)
        return blend(root,(.051,.26,.342),v*(1.-u*.31))
    g.layer(12+i)
    field(g,2,5,point,color)


def paired(g,b,i,s):
    pelvic(g,b,i,s)
    a=b.anchor(s)
    count=16 if b.small else 14
    def point(u,v):
        # Tapered wing and broader trailing web. Elevation and sweep
        # change independently as the outer half rolls into recovery.
        taper=.753+.254*cos(pi*(u-.15))-.126*u**7-.094*(1-u)**12
        span=(.176 if b.small else .187)*v*taper
        theta=(.377 if b.small else .469)-(.739 if b.small else .593)*u
        x=-.023*u-span*cos(theta)
        y=-.044*u+span*sin(theta)+.007*sin(pi*v)
        contact=b.flank(a.x-.023*u,a.y-.044*u,s)
        inset=s*(contact.z-a.z)-.0074
        z=inset*(1.-smooth(.0,.181,v))+.0047*smooth(.0,.181,v)
        z+=.418*span+.0074*sin(pi*v)+.0023*sin(pi*count*u)**2*v
        return a+Vector((x,y,s*z))
    def color(u,v):
        if b.small:
            base=blend((.099,.438,.345),(.034,.196,.163),v)
            return blend(base,(.351,.459,.389),smooth(.17,.042,v)*u)
        if b.initial:
            return blend((.156,.397,.259),(.057,.162,.147),v*.896)
        base=blend((.057,.436,.424),(.021,.118,.243),smooth(.148,.987,v))
        base=blend(base,(.037,.206,.133),smooth(.392,.804,u))
        return blend(base,(.516,.114,.181),exp(-543*(v-.053)**2))
    def weights(p):
        distal=smooth(.016,.098,a.x-p.x)
        trailing=distal*smooth(.024,-.034,p.y-a.y)
        locked=1.-smooth(.018,.061,a.x-p.x)
        return {1:locked,10+i:(1.-locked)*(1.-distal),17+i:(1.-locked)*(distal-trailing),
                19+i:(1.-locked)*trailing}
    g.layer(weights)
    field(g,3,count,point,color,.00221)
    # A short, immobile pad covers the articulating root.
    g.layer(1,(.183,.411,.384) if b.small or b.initial else (.531,.108,.141))
    g.tube([point(u/12,.051) for u in range(13)],
           [.0014+.0038*sin(pi*u/12) for u in range(13)],EDGE,9)
