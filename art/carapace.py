"""A smooth low crown over a rolled perimeter and a narrower ventral bridge."""
import math
import numpy as np
from form import Vector, TAU
from anatomy import smooth, spline
from finish import image, normal_map, surface, field
from livery import ramp, paint

# radius to height in metres. Fold the edge over the soft tissues between
# the bridges so the limbs can move relative to the rigid lower plates.
DOME=[
    (0,.151),(.21,.145),(.41,.132),(.64,.101),(.747,.077),
    (.842,.051),(.938,.026),(.983,.014),(1,.008)]
FLOOR=[
    (0,-.099),(.22,-.098),(.49,-.091),(.67,-.081),(.80,-.062),
    (.881,-.038),(.937,-.012),(.978,-.005),(.994,.0004),(1,.008)]


def contour(c,s,w):
    # Taper at the rear, scallop around the neck and expose the nuchal.
    return Vector((-.071+.381*c*w-.023*max(0.,c)**51*w**5+
                   .008*max(0.,-c)**86*w**6,
                   0.,.322*s*w*(1.+.122*c-.035*c*c)))


def plate(a,t,belly=False):
    c,s=math.cos(a),math.sin(a)
    r=math.sin(t*TAU*.25)
    back=.5-.5*c
    flute=(.5+.5*math.cos(a*24))**5
    p=contour(c,s,r*(1.-.011*back*flute*r**10))
    shoulder=smooth(.38,.80,c)
    hip=smooth(-.41,-.86,c)
    eaves=.024*shoulder+.011*hip+.016*shoulder**5*max(0,c)**29
    shape=.017*c*r**2
    h,=spline(FLOOR if belly else DOME,r)
    if belly:
        b=math.sin(math.pi*r**3)**1.27
        p.x-=b*(shoulder*.068-hip*.078)
        p.z*=1.-b*(shoulder*.09+hip*.14)
        h+=.035*b*(shoulder+hip)
        p.z*=1.-.046*b
    p.y=h+eaves*r**5+shape+.002*math.cos(a*24)*r**9*back
    return p


def shell(g):
    n=(152,92,48)[g.lod]
    g.layer(0)
    for underside,rows,mat in [(False,(45,28,14),0),(True,(29,19,11),3)]:
        def axis(u,v):
            return plate(u*TAU,.002+.998*v,underside)
        def uv(u,v):
            r=.465*math.sin((.002+.998*v)*TAU*.25)
            return .5+math.cos(u*TAU)*r,.5+math.sin(u*TAU)*r
        g.patch(n,rows[g.lod],mat,axis,uv=uv,reverse=underside,seal=False)
        base=len(g.verts)-(n+1)*(rows[g.lod]+1)
        cap=list(range(base,base+n))
        g.face(cap if underside else cap[::-1],mat,True)


def distance(x,y,poly,dist):
    for (a,b),(c,d) in zip(poly,poly[1:]):
        u,v=c-a,d-b
        f=np.clip(((x-a)*u+(y-b)*v)/(u*u+v*v),0.,1.)
        dist=np.minimum(dist,(x-a-u*f)**2+(y-b-v*f)**2)
    return dist


def tiles(x,y,r,a):
    # Five vertebrals meet four costals per side at staggered junctions.
    sides=[(-.834,.17),(-.624,.224),(-.521,.323),(-.332,.216),
           (-.153,.362),(.015,.23),(.204,.358),(.354,.198),
           (.543,.307),(.651,.183),(.787,.298)]
    seam=distance(x,y,sides,np.full_like(r,1.))
    for i in [1,3,5,7]:
        u,v=sides[i]
        seam=distance(x,y,[(u-.038,0),(u,v)],seam)
    band=.852+.009*np.sin(11*a-.82)+.024*np.sin(6*a+.94)
    angle=np.arctan2(y,x)
    for i in [2,4,6,8]:
        u,v=sides[i]
        seam=distance(x,y,[(u,v),(u-.022,.64),(u-.061,1.)],seam)
    sep=np.sqrt(seam)
    step=(np.pi-.132)/12
    rad=np.where(angle<.132,.132-angle,abs(((angle-.132)/step+.5)%1-.5)*step)
    gap=np.minimum(np.abs(r-band),np.where(r>band,rad,sep))
    # Broken amber striations radiate from each growth centre. Voronoi
    # cells would put the rays on the wrong side of most of the sutures.
    cx=np.interp(x,[u for u,_ in sides],[v for _,v in sides])
    central=y<cx
    ix=np.searchsorted([-.663,-.37,-.023,.316],x-.17*y)
    jx=np.searchsorted([-.543,-.18,.168,.509],x)
    u=np.where(central,np.take([-.765,-.59,-.279,.049,.423],ix),
               np.take([-.766,-.456,-.107,.229,.604],jx))
    v=np.where(central,.028,np.take([.341,.489,.532,.612,.378],jx))
    star=np.arctan2(y-v,x-u)
    length=np.sqrt((y-v)**2+(x-u)**2)
    return gap,star,length,band


def textures(n,lower):
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    f,g,h,k,d=[field(n,q,q+421) for q in (6,17,74,181,n)]
    jitter=.008*(g-.5)+.003*(h-.5)+.0015*(d-.5)
    x=(u-.5)/.465+jitter
    z=(v-.5)/.465+.003*(k-.5)+.008*(f-.5)
    y=np.abs(z)
    r=np.hypot(x,z)
    a=np.arctan2(z,x)
    grain=d-.5
    if lower:
        seam=(x-.185*y*y+.018*np.cos(9*y))
        gaps=np.minimum.reduce([np.abs(seam-t) for t in [-.55,-.28,.099,.344,.581]])
        line=.633-.302*x*x+.027*np.sin(13*x)
        edges=np.abs(y-line)
        bridge=np.abs((x+.041*y+.143)% .286-.143)
        gap=np.minimum(edges,np.where(y>line,bridge,np.minimum(gaps,y)))
        stain=.47*g+.27*f+.26*h+.13*grain
        rgb=paint((.662,.583,.371),(.277,.177,.064),ramp(.61,.913,stain))
        rgb=paint(rgb,(.371,.236,.118),ramp(.872,.99,r)*(.72-.41*k))
        rgb=paint(rgb,(.121,.071,.027),ramp(.009,.0,gap)*.556)
    else:
        gap,star,length,band=tiles(x,y,r,a)
        b=star+.617*length+.141*(f-.5)+.093*(g-.5)+.041*(h-.5)
        light=.538*np.sin(14*b)+.29*np.sin(47*b)+.322*np.sin(99*b)
        fire=ramp(.21,1.15,light+.78*(k-.5)+.361*grain)
        weather=.42*f+.23*g+.27*h+.08*k+.116*grain
        dark=paint((.016,.013,.012),(.173,.065,.024),ramp(.071,.82,weather))
        rgb=paint(dark,(.483,.309,.131),fire*ramp(.054,.223,length)*(.29+.627*g))
        brown=paint((.067,.042,.021),(.376,.187,.058),ramp(band,.98,r+.12*(h-.5)))
        rgb=paint(rgb,brown,ramp(band-.006,band+.006,r))
        rgb=paint(rgb,(.494,.394,.132),.697*ramp(.713,.884,h+.13*grain+.123*(g-.5)))
        rgb=paint(rgb,(.041,.071,.031),ramp(.457,.703,weather)*.72)
        haze=.47*f+.325*g+.163*h+.044*k+.121*grain
        rgb=paint(rgb,(.338,.322,.17),ramp(.479,.763,haze)*.57)
        line=.137*np.sin(186*x+7*g)+.27*np.sin(99*z+6*f)
        speck=h*.38+.28*grain+.307*k+.252*line
        rgb=paint(rgb,(.012,.008,.006),ramp(.54,.741,speck)*.79)
        rgb=paint(rgb,(.515,.49,.276),ramp(.011,.002,gap)*(.312+.493*h))
        rgb=paint(rgb,(.028,.018,.009),ramp(.0039,.0003,gap))
    rgb*=np.maximum(.5,.88+.14*k+.069*h+.414*grain)[:,:,None]
    relief=.049*k+.053*h+.046*grain-.316*ramp(.021,.001,gap)-.185*ramp(.006,0.,gap)
    normal=np.round(normal_map(relief,n/550)*32)/32
    colour=np.round(np.sqrt(np.maximum(0.,rgb))*64)**2/4096
    return colour,normal


def keratin(lod,lower):
    n=((640,320,160) if lower else (1024,512,256))[lod]
    rgb,normal=textures(n,lower)
    i=2 if lower else 0
    return surface('m50' if lower else 'm49',image('t0'+str(i),rgb,False),.013,
                   .591 if lower else .514,image('t0'+str(i+1),normal),.924)
