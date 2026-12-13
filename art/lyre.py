"""Fork, spiny and soft fin rays, and paired appendages in total lengths."""
from math import sin, cos, pi, exp
from anatomy import EDGE, FIN, Vector, blend, smooth, spline


def membrane(g,point,color,intervals,radius=.00145,kind=0):
    n=(intervals*3,intervals*2,max(6,intervals))[g.lod]
    m=(9,6,3)[g.lod]
    g.patch(n,m,FIN,point,color,uv=lambda u,v:((kind+intervals*u/40.)*.25,v))
    for j in (0,intervals):
        u=j/intervals
        k=7 if not g.lod else 4
        r=radius*.81
        g.color=blend(color(u,.57),(.98,.617,.463),.173)
        g.tube([point(u,i/k) for i in range(k+1)],
               [r*(1.-.871*i/k) for i in range(k+1)],EDGE,5)


def caudal(g,b,display):
    # The inner field recedes into a crescent, with new marginal rays
    # carrying a lilac line all the way into the upper and lower tips.
    def at(u,v):
        q=2*u-1
        fold=sin(pi*u*18)**2
        tip=abs(q)**(2.68 if display else 2.35)
        span=.126+(.15 if display else .119)*tip+.011*q-.007*fold
        height=.046+.108*v+(.057 if display else .011)*v*v*tip
        return Vector((-.222-v*span+.016*sin(pi*v)*q*q,
                        q*height+.003+.011*q*v,.0036*v*fold-.008*v*v))
    def color(u,v):
        q=abs(2*u-1)
        base=blend((.727,.092,.016),(.528,.067,.109) if display else (.822,.263,.063),v**1.45)
        stain=.27*exp(-.5*((v-.73)/.13)**2)
        base=blend(base,(.658,.314,.413),stain)
        return blend(base,(.376,.492,.896),smooth(.94,1.,v)*.74)
    g.layer(b.spine)
    membrane(g,at,color,18,.00186,1)


def median(g,b,display,top):
    # Ten hard spines followed by sixteen soft rays. The ventral
    # counterpart carries three spines then seven softer rays.
    count=25 if top else 9
    profile=([(0.,.008,.019),(.09,.041,.049),(.34,.064,.061),
              (.617,.091,.085),(.79,.12,.095),(.93,.143,.082),(1.,.11,.053)] if top else
             [(0.,.012,.019),(.17,.096,.035),(.41,.138,.058),
              (.76,.135,.076),(.936,.12,.083),(1.,.095,.066)])
    def at(u,v):
        x=(.294-.438*u) if top else (.044-.19*u)
        y=b.section(x)[0 if top else 1]
        fold=sin(pi*u*count)**2
        sweep,rise=spline(profile,u)
        hard=u*count<(9 if top else 2)
        bow=.009*sin(pi*v)*(.481+.519*u)
        height=rise-(.01 if hard else .008)*fold
        if display and top:
            height+=.032*exp(-.5*((u-.08)/.019)**2)+.017*exp(-.5*((u-.13)/.019)**2)
        return Vector((x-v*sweep+bow,y+(1 if top else -1)*(v*height-.007),
                       (.002*fold+.005*sin(u*6.41))*v))
    def color(u,v):
        if display:
            base=blend((.622,.147,.127),(.206,.364,.636),v*(.26+.74*smooth(.83,.2,u)) if top else v)
        else:
            base=blend((.847,.191,.056),(.873,.461,.061),.46*v if top else v)
        spot=exp(-(.51-.5*cos(66.*u+1.4*cos(18*v)))*8.-7.*(.5-.5*cos(23*v+17*u)))
        base=blend(base,(.937,.733,.626) if display else (.733,.094,.057),spot*smooth(.57,.89,u))
        return blend(base,(.332,.612,.957),smooth(.934,1.,v)*(.94 if display else .46))
    g.layer(b.spine)
    membrane(g,at,color,count,.0016)
    if top and display:
        p=at(.08,.78)
        path=[Vector((p.x-.139*u**1.61,
                      p.y+.112*u,.003*sin(pi*u))) for u in (i/13 for i in range(14))]
        def weights(q):
            first=smooth(p.y,p.y+.021,q.y)
            second=smooth(p.y+.031,p.y+.093,q.y)
            return {1:1-first,20:first-second,21:second}
        g.layer(weights,(.567,.381,.595))
        g.tube(path,[.00411*(1.-.96*i/13)**1.3 for i in range(14)],EDGE,6)


def paired(g,b,i,side,display,lower):
    x,y=(.245,-.129) if lower else (.278,-.036)
    base=b.flank(x,y,side)
    base.z*=.926
    def at(u,v):
        theta=.15+.437*u if lower else -.454+.751*u
        span=((.256 if display else .165) if lower else .213)*v*(.63+.37*cos(pi*(u-.243)))
        fold=.00216*sin(pi*u*(5 if lower else 15))**2
        return base+Vector((-.018*u-span*cos(theta),
                            -.027*u-span*sin(theta)+.014*sin(pi*v),
                            side*(.004+.23*span+.017*sin(pi*v)-.008*u+fold*v)))
    def tint(u,v):
        if lower:
            return blend((.682,.048,.033),(.911,.273,.292),v)
        stain=smooth(1.31,.46,((u-.228)/.235)**2+((v-.683)/.207)**2)
        return blend((.813,.338,.167),(.339,.011,.038),stain*(1 if display else .09))
    g.layer((12 if lower else 10)+i)
    membrane(g,at,tint,5 if lower else 15,.00163,2 if lower else 3)
    g.layer((12 if lower else 10)+i,(.655,.113,.068))
    g.tube([at(u/8,.04) for u in range(9)],
           [.001+.004*sin(pi*u/8) for u in range(9)],EDGE,8)
