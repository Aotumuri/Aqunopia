"""Four feeding states on a common axis. Each is reused by glTF nodes."""
from math import pi,sin,cos
from random import Random
import bpy
from mathutils import Quaternion
from form import Vector,X,Y,Z,TAU

THROAT=(.137,.033,.081,.013)
PURPLE=(.159,.031,.091,0.)
CHERRY=(.431,.127,.137,.009)
MEMBRANE=(.33,.147,.173,.012)
FIRE=(.248,.123,.169,.491)
ARM=(.259,.148,.203,.054)
SILK=(.683,.531,.579,.068)
GLASS=(.681,.634,.539,.088)


def sepal(g,i,splay,rng,turn):
    a=TAU*i/8+turn
    u=X*cos(a)+Z*sin(a)
    size=rng.uniform(.935,1.054)
    rows=[]
    for h,r,w,tone in ((.064,.138,.056,CHERRY),(.222,.195,.051,PURPLE),
                        (.284,.183,.042,PURPLE),(.337,.174,.023,CHERRY),
                        (.38,.162,.0041,MEMBRANE)):
        rows.append((Y*h*size+u*r*(.86+.087*splay),w,tone))
    g.strand(rows,6)


def tentacle(g,i,splay,rng,turn):
    a=TAU*i/8+turn+rng.uniform(-.104,.104)
    u=X*cos(a)+Z*sin(a)
    v=Y.cross(u)
    bend=rng.uniform(-.676,.326)
    yaw=rng.uniform(-.297,.284)
    scale=rng.uniform(.869,1.16)
    opening=splay*(1.+.176*sin(3.*a+.34))
    def path(t):
        side=scale*t*(.043+.181*opening+.073*opening*t+(.131*opening-.118)*t*t)
        arch=scale*t*(.267-.039*opening+.026*sin(pi*t)-(.053+.142*opening-bend*.14)*t*t)
        return Y*(.531+arch)+u*(.106+side)+v*(.269*yaw*t*t)
    # Colour and thickness change continuously along the curl.
    rows=[(path(t),r,m) for t,r,m in [
        (0,.0465,ARM),(.137,.0552,MEMBRANE),(.317,.0471,ARM),(.513,.041,ARM),
        (.716,.0329,SILK),(.852,.0263,SILK),(.948,.019,GLASS),(1,.0095,GLASS)]]
    g.strand(rows,6)
    if splay<.279: return
    for k in range(3):
        for side in [-1,1]:
            t=.191+.262*k+side*.021
            q=path(t)
            tangent=(path(t+.031)-path(t-.031)).normalized()
            d=(v*side+tangent*.539+u*rng.uniform(-.184,.117)).normalized()
            s=rng.uniform(.776,1.026)*(1.-.48*t)
            p=q+v*side*(.029-.011*t)
            g.strand([(p,.0145*s,ARM),(p+d*.061*s,.0184*s,SILK),
                      (p+(d*.102+tangent*.022)*s,.0023*s,GLASS)],4)


def head(g,index):
    rng=Random(91252+index)
    splay=(.812,.589,.253,.103)[index]
    turn=rng.random()*TAU
    rows=[(-.158,.078,PURPLE),(.041,.171,CHERRY),(.154,.196,PURPLE),(.27,.187,CHERRY),
          (.303,.176,MEMBRANE),(.356,.157,FIRE),(.399,.153,(.173,.041,.119,.212)),(.456,.151,ARM),
          (.497,.148,PURPLE),(.563,.128,MEMBRANE),(.574,.099,CHERRY),(.562,.058,THROAT),
          (.51,.039,THROAT)]
    # Both the cleft and the eight radial ribs taper into the mouth.
    g.strand([(Y*h,r,tone) for h,r,tone in rows],16,.091)
    for i in range(8):
        sepal(g,i,splay,rng,turn)
        tentacle(g,i,splay,rng,turn)


def install(templates,sites):
    count=10
    for i,source in enumerate(templates):
        placements=[site for site in sites if site[0]==i]
        assert placements
        for j,(_,p,d,scale,a) in enumerate(placements):
            obj=source if j==0 else source.copy()
            if j: bpy.context.collection.objects.link(obj)
            obj.name='g'+str(count)
            obj.location=(p.x,-p.z,p.y)
            axis=Vector((d.x,-d.z,d.y))
            up=Vector((0,0,1))
            obj.rotation_mode='QUATERNION'
            obj.rotation_quaternion=up.rotation_difference(axis)@Quaternion(up,a)
            obj.scale=(scale,)*3
            count+=1
