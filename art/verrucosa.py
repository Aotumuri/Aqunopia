"""An upright bush of short, warty branches. Y-up, in metres before export."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

from form import Form, Vector, Y, TAU, basis, begin, project_uv
from colony import coordinates, fuse, publish
from corallites import tissue

sin,cos=math.sin,math.cos


def horizontal(angle,length=1):
    return Vector((length*cos(angle),0,length*sin(angle)))


def knot(g,p,d,r,h):
    # Rounded verruca with a blunt apex and a broad living shoulder.
    g.revolve(p,d,[(.82*r,-.84*r),(1.01*r,.09*h),(.934*r,.56*h),
                  (.745*r,.811*h),(.459*r,.965*h),(.17*r,h)],0,n=9)


def shoot(g,rng,p,q,w,tops,lips):
    u=rng.uniform
    main=(q-p).normalized()
    d=(main*.52+Y*.48).normalized()
    length=(q-p).length
    axis=q-d*length*.48
    v1,v2=basis(d)
    fat=u(.893,1.217)*w
    g.tube([p,p.lerp(axis,.61),axis,axis.lerp(q,.56),q,
            q+d*.52*fat,q+d*.82*fat,q+d*.97*fat],
           [1.22*w,w,.93*fat,1.136*fat,fat,.816*fat,.523*fat,.229*fat],0,n=17)
    tops.append(q+d*fat)
    a=u(0,TAU)
    for j in range(int(u(21,36))):
        a+=u(2.15,2.64)
        lateral=v1*cos(a)+v2*sin(a)
        t=j/35
        along=(.38-1.35*t)*min(.061,length*.674)
        center=q+d*along
        if along>fat*.51:
            along=fat*u(.42,.74)
            center=q+d*along
        face=(lateral+d*u(.007,.58)).normalized()
        anchor=center+lateral*fat*(.647 if along>fat*.36 else .839)
        r=u(.00323,.00752)
        h=r*u(1.19,2.143)
        knot(g,anchor,face,r,h)
        lips.append(anchor+face*h)
    for j in range(4):
        a+=1.563
        direction=(d+v1*cos(a)*.36+v2*sin(a)*.36).normalized()
        p=q+d*.61*fat+(v1*cos(a)+v2*sin(a))*.412*fat
        r=u(.003,.0068)
        knot(g,p,direction,r,1.73*r)
        lips.append(p+direction*1.73*r)


def foot(g,seed):
    """Low ribs grow out over the mineral stem. Stubs remain in shade."""
    rng=Random(seed+37)
    u=rng.uniform
    # Taper into the old skeleton. A flat collar would be exposed by
    # an inclined bed or by a narrow pocket in the rock.
    for j in range(11):
        v=2.39996*j+u(-.23,.23)
        d=horizontal(v,u(.032,.073))
        tangent=horizontal(v+1.571,u(-.013,.013))
        start=d*.13-Y*.021
        end=d+Y*u(.004,.049)
        mid=start.lerp(end,.54)+tangent
        r=u(.007,.013)
        g.tube([start,mid,end,end+d*.146+Y*.004],
               [r*1.56,r*1.27,r,.39*r],0,n=12)
        for _ in range(12):
            ledge=mid.lerp(end,u(.17,1.1))
            lateral=horizontal(v+u(-1.932,1.932))
            nub=ledge+lateral*r*.82+Y*u(-.007,.008)
            knot(g,nub,(lateral+Y*u(-.61,1.14)).normalized(),u(.0027,.0067),u(.003,.009))
    for i in range(9):
        a=i*2.39996
        d=horizontal(a,u(.043,.092))
        start=d*.113+Y*.018
        top=d+Y*u(.037,.093)
        r=u(.005,.011)
        g.tube([start,top.lerp(start,.537),top,top+Y*.004],[1.56*r,r*1.22,r,r*.63],0)
        for _ in range(14):
            face=horizontal(u(0,TAU))
            knot(g,top.lerp(start,u(.03,.83))+face*r*.77,face,u(.003,.0064),u(.004,.007))


def stem(g,rng,p,elbow,shoulder,r):
    """Weathered lower stalk with scars and retained lateral growth."""
    middle=p.lerp(elbow,.548)
    g.tube([p,middle,elbow,shoulder],[.763*r,1.244*r,r*1.014,r],0,n=16)
    u=rng.uniform
    a=u(0,TAU)
    axis=(shoulder-p).normalized()
    x,z=basis(axis)
    for i in range(43):
        a+=u(2.03,2.71)
        lateral=x*cos(a)+z*sin(a)
        rise=u(.146,1.12)
        young=p.lerp(elbow,rise) if rise<=1 else elbow.lerp(shoulder,(rise-1)*6.3)
        young+=lateral*r*(.828+.224*sin(3*rise))
        outward=(lateral+Y*u(.17,.937)).normalized()
        k=u(.0033,.0091)
        knot(g,young,outward,k,k*u(.765,1.636))
        if i%8==3:
            end=young+outward*.017+Y*.008
            g.tube([young-lateral*.008,young,end],[.014,.0087,.0048],0)
            knot(g,end,outward,.005,.006)

def thicket(seed,form=Form):
    rng=Random(seed)
    u=rng.uniform
    g,tops,lips=form(),[],[]
    foot(g,seed)
    scar=Random(seed+709)
    for i in range(13):
        a=2.398*i+u(-.25,.25)
        radius=math.sqrt((i+.382)/13)*u(.141,.17)
        reach=horizontal(a,radius)
        high=.193-radius*radius*2.08+u(-.024,.028)
        head=reach+Y*high
        p=reach*.113-Y*u(.001,.009)
        elbow=reach*.679+Y*(high*u(.414,.551))
        shoulder=elbow.lerp(head,.449)
        r=u(.017,.024)
        stem(g,scar,p,elbow,shoulder,r)
        count=rng.choice((3,4,5,6))
        for j in range(count):
            turn=a+TAU*j/count+u(-.34,.34)
            limb=horizontal(turn,u(.026,.049))
            end=head+limb+Y*(u(-.019,.023)-.476*limb.dot(reach.normalized()))
            start=shoulder.lerp(elbow,u(0.,.55))
            shoot(g,rng,start,end,u(.0102,.0184),tops,lips)
        if i%3:
            shoot(g,rng,elbow,head+Y*.018,u(.014,.024),tops,lips)
    print('LOD shooting axes',len(tops),'verrucae',len(lips),flush=True)
    return g,coordinates(tops),coordinates(lips)


def open_growth(seed,form=Form):
    """Splayed clumps with a common hold and distinct subsidiary branches."""
    rng=Random(seed)
    u=rng.uniform
    scar=Random(seed+709)
    g,tops,lips=form(),[],[]
    foot(g,seed)
    for i in range(9):
        a=2.39996*i+u(-.316,.316)
        d=math.sqrt((i+.307)/9)*u(.132,.154)
        outward=horizontal(a)
        side=horizontal(a+1.571)
        head=outward*d+Y*(u(.176,.221)-2.39*d*d)+side*u(-.019,.021)
        low=outward*d*.109-Y*.007
        fork=head*u(.423,.601)+side*u(-.012,.012)
        split=fork.lerp(head,u(.234,.427))
        stem(g,scar,low,fork,split,u(.016,.022))
        # Some shoots end just after a fork. Older ones carry a
        # shorter lateral fan illuminated by the common opening.
        for j in range(rng.choice((3,4,4,5))):
            origin=split.lerp(fork,u(.07,.845))
            tangent=side*((-1)**j)*u(.012,.043)
            arm=tangent+outward*u(-.023,.029)
            top=head+arm+Y*u(-.026,.017)
            shoot(g,rng,origin,top,u(.0084,.0133),tops,lips)
        if i%3!=0:
            shoot(g,rng,fork,head+Y*.014,u(.009,.015),tops,lips)
        if i>2:
            offset=(fork+outward*u(.038,.069)+side*u(-.034,.034))
            tip=offset+Y*u(.021,.055)
            shoot(g,rng,fork,tip,u(.009,.014),tops,lips)
            shoot(g,rng,fork,tip+side*.032-Y*.012,u(.008,.013),tops,lips)
    print('LOD shooting axes',len(tops),'verrucae',len(lips),flush=True)
    return g,coordinates(tops),coordinates(lips)

def pigments(tips,lips):
    def color(p,n,e):
        high=max(0,min(1,(p.z-.018)*6.47))
        young=math.exp(-1734*tips.find(p)[2]**2)
        wart=math.exp(-12175*lips.find(p)[2]**2)
        stain=sin(69*p.x+103*p.z+1.73*sin(p.y*52))
        speck=sin(p.x*275+1.7*sin(p.y*219))+sin(p.z*322+p.y*179)
        k=(.089+.958*e**.787)*(.553+.536*high+.064*stain)
        flush=min(1,.776*wart+.35*young+.079*high)
        # Pale growing tips contrast with the stained undersides of
        # older branches. Encrusting forms spread across dead patches.
        fade=max(0,min(1,(.148-p.z)*10.76+.169*speck-.517*wart-.212*stain))
        rose=max(0,min(1,.29+.76*stain-.24*speck))
        ochre=max(0,min(1,.443+.361*stain+.217*speck+.323*n.z))
        living=(.232+.683*flush**1.34,.107+.617*flush**1.84,.071+.514*flush**1.98)
        chalk=(.119+.287*ochre,.217+.481*ochre,.141+.337*ochre)
        coat=(.197+.084*speck,.082+.024*speck,.164+.062*speck)
        old=tuple((1-rose)*a+rose*b for a,b in zip(chalk,coat))
        return tuple(k*((1-fade)*a+fade*b) for a,b in zip(living,old))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    if args[1:]==['open']:
        g,tops,lips=open_growth(1642)
        limits=[51900,8010,1310]
    elif len(args)==1:
        g,tops,lips=thicket(648)
        limits=[62400,9830,1510]
    else:
        raise ValueError('Supply a destination and optionally open')
    obj=fuse(g,.00141)
    publish(obj,args[0],'verrucosa',tissue,pigments(tops,lips),limits,27.56,
            unwrap=lambda mesh,scale: project_uv(mesh,scale,continuous=True), tangents=False)
