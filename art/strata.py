"""Low, jointed reef outcrops. Local Y points out of the seabed."""
import math
from mathutils.noise import noise
import numpy as np
from anatomy import blend, smooth
from form import TAU, Vector
from finish import field, image, normal_map, surface
from lamina import pigment_image
from livery import paint, ramp


def rind(lod):
    """Mineral grit under lobed crusts with a narrow calcified margin."""
    n=480
    a,b,c,d,e,f=[field(n,k,k+261) for k in (4,13,31,78,197,n)]
    h=field(n,9,18)
    fleck=field(n,n,41)
    stain=.23*a+.22*b+.21*c+.15*d+.1*e+.09*f
    rock=paint((.018,.021,.023),(.328,.303,.229),ramp(.236,.823,stain))
    patina=ramp(.442,.661,.361*h+.33*c+.159*d+.15*f)
    rock=paint(rock,paint((.057,.042,.019),(.141,.19,.063),d),patina)
    pools=.312*a+.334*b+.219*c+.086*d+.031*e+.018*f
    lip=ramp(.557,.579,pools)
    edge=lip*(1.-ramp(.571,.591,pools))
    living=ramp(.573,.607,pools)
    rock=paint(rock,(.377,.234,.159),.818*lip)
    coral=paint((.049,.009,.014),(.412,.107,.094),ramp(.35,.68,.51*c+.19*d+.18*e+.12*f))
    rock=paint(rock,coral,living)
    pores=ramp(.313,.135,.356*e+.28*f+.185*d+.179*fleck)
    scabs=ramp(.639,.81,.326*d+.216*e+.324*f+.134*c)
    rock=paint(rock,(.589,.487,.342),scabs)
    rock*=(.39+.434*d+.376*e+.25*f+.182*fleck-.354*pores)[:,:,None]
    height=.214*b+.109*c+.096*d+.061*e+.032*f+.015*fleck
    height+=.12*lip+.026*edge+.029*living+.092*scabs-.153*pores
    # Both smaller tiers sample the same field with the same phase.
    # Average linear pigment and tangent vectors before encoding.
    def reduced(values):
        if lod==0:
            return values
        k=(1,2,5)[lod]
        return values.reshape(n//k,k,n//k,k,3).mean(axis=(1,3))
    skin=pigment_image('t00',(np.round(np.sqrt(reduced(rock))*96.)/96.)**2)
    bumps=image('t01',np.round(reduced(normal_map(height,n/97))*102.)/102.)
    return surface('m63',skin,.017,.746,bumps,.779)


def curl(p):
    return noise(p,noise_basis='PERLIN_NEW')


def shaped(x):
    return math.copysign(abs(x)**.724,x)


def bench(g,offset,radii,strike,phase,density,lean):
    """Fractures cut across the grain. The flat underside embeds in a slope."""
    center=Vector(offset)
    ax,up,az=radii
    c,s=math.cos(strike),math.sin(strike)
    du=Vector((c,0.,-s))
    dv=Vector((s,0.,c))
    def point(u,v):
        a=TAU*u
        x,z=shaped(math.cos(a)),shaped(-math.sin(a))
        wall=math.sin(math.pi*(v-.5))
        r=math.cos(3.119*(v-.5))**.693
        r*=1.+.107*math.cos(3.*a+phase)+.072*math.sin(6.*a-.94*phase)
        p=du*(ax*x*r)+dv*(az*z*r)
        q=Vector((p.x,up*wall,p.z))
        coarse=curl(q*4.97)+.386*curl(q*11.45)
        fine=curl(q*31.93)+.517*curl(q*63.84)
        grain=math.sin(1.8*phase+32.*p.z+17.*p.x+3.7*coarse)
        split=smooth(.79,1.,grain+.086*fine)
        h=wall+.29*coarse+.087*fine-.244*split
        rift=1.+.347*coarse+.063*fine-.057*split
        p*=rift
        p.y=up*h+lean*p.x-.161*p.z
        return center+p
    def uv(u,v):
        # Fold the outside of each spur down into the buried seam.
        a=u*TAU
        r=math.sin((1.-v)*1.978)
        return .5+.481*r*math.cos(a+phase),.5-.39*r*math.sin(a+phase)
    def tint(u,v):
        p=point(u,v)
        f=smooth(.13,.919,v+.164*curl(p*14.3))
        vein=math.sin(8.3*phase+14.*p.z+37.*p.x+6.2*curl(p*4.71))
        grain=(.384+.539*smooth(-.072,.124,p.y))*(.926+.37*curl(p*23.)-.242*smooth(.62,.982,vein))
        return tuple(k*grain for k in blend((.135,.164,.128),(.963,.958,.977),f))
    n,m=78,34
    g.patch(round(n*density),round(m*density),0,point,tint,seal=True,uv=uv)


def spur(g):
    bench(g,(0.,-.091,0.),(.441,.218,.271),.073,3.689,1.,-.047)
    bench(g,(.071,-.073,.213),(.293,.158,.115),.176,5.96,.711,-.097)
    bench(g,(-.192,-.082,-.167),(.244,.114,.119),.294,2.341,.654,.187)
    bench(g,(-.309,-.046,.096),(.117,.174,.182),-.115,.157,.587,-.061)
