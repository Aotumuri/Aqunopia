"""Reusable feeding organs. Templates use the same Y-up basis as the branch."""
import math
from random import Random
from form import Form, Vector, TAU, Y


def tentacle(form, rng, angle, reach, lift):
    # Each tapered arm turns outwards and carries paired lateral pinnules.
    # The flanges fold about a central ridge instead of facing the viewer.
    radial=Vector((math.cos(angle),0,math.sin(angle)))
    side=radial.cross(Y)
    twist=rng.uniform(-.21,.21)
    reach*=rng.uniform(.84,1.15)
    lift*=rng.uniform(.86,1.11)

    def spine(t):
        arc=t*(.324+.676*t)
        return (radial*(.535+reach*arc)+side*(twist*t*t)
                +Y*(1.044+lift*(1.51*t-.51*t*t)))

    prior=None
    for t,r in ((0,.219),(.315,.174),(.581,.143),(.798,.091)):
        p=spine(t)
        tangent=(spine(t+.01)-spine(t-.01)).normalized()
        rim=tangent.cross(side).normalized()
        # A section through the thin, curved tentacle. Each pair of
        # pinnules shares its root with the edge of that section.
        a,b,c=form.points([p+side*r,p+rim*r,p-side*r])
        if prior:
            i,j,k=prior
            g=rng.uniform(.871,1.211)
            width=(.501-.17*t)*g
            l,m=form.points([spine(t+.08)+Y*.045+side*(width*.934),
                             spine(t+.09)+Y*.05-side*width])
            form.face((i,j,b,a),0,True)
            form.face((j,k,c,b),0,True)
            form.face((i,a,l),0,True)
            form.face((k,m,c),0,True)
        prior=(a,b,c)
    point=form.points([spine(1)])[0]
    form.face((a,b,point),0,True)
    form.face((b,c,point),0,True)


def purse(g):
    last=None
    for h,r in ((-.64,1.09),(.296,.947),(.675,.751),(.779,.244)):
        ring=[]
        for j in range(8):
            phase=TAU*j/8+.33*h
            radius=r*(1+.091*math.cos(3*j+2.7*h))
            ring.append((radius*math.cos(phase),h+.097*math.sin(j*2.6+1.2*h),radius*math.sin(phase)))
        loop=g.points(reversed(ring))
        if last: g.stitch(last,loop,0)
        last=loop
    centre=g.points([(0,.662,0)])[0]
    for j in range(8):
        g.face((last[j-1],last[j],centre),0,True)


def crown(kind):
    g=Form()
    if kind==0:
        # Mid-distance crown. The feeding field remains legible below
        # the scale at which the viewer can distinguish the eight arms.
        g.revolve((0,0,0),Y,[(1.26,-.62),(1.17,1.2),(.47,1.94)],0,n=5)
    elif kind==1:
        purse(g)
    else:
        g.revolve((0,0,0),Y,[(1.11,-.62),(.86,.56),(.934,1.22),(.321,1.39),(.152,.97)],0,n=8)
        rng=Random(176*kind)
        for i in range(8):
            a=i*TAU/8+rng.uniform(-.058,.058)
            tentacle(g,rng,a,1.64 if kind==2 else .83,1.83 if kind==2 else 2.47)
    return g


# A template is stored at this scale so the host retains its own
# quantization. Instance scale recovers the physical radius in metres.
UNIT=.23


def template(kind, material):
    g=crown(kind)
    g.verts=[tuple(UNIT*v for v in p) for p in g.verts]
    # Pigment and normals are per vertex. Giving this organic surface
    # an unused box projection would split every feather along UV seams.
    obj=g.object('g1'+str(kind),[material],uv_scale=None)
    mesh=obj.data
    colors=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for v in mesh.vertices:
        x,y,z=v.co/UNIT
        r=math.hypot(x,y)
        h=max(0,min(1,.062+.487*z))**1.21
        base=(.271,.032,.038)
        top=(.662,.506,.571) if kind!=1 else (.691,.254,.267)
        k=.539 if r<.36 and kind!=0 else .878+.09*math.sin(15*x+7*y)
        rgb=[k*(a+h*(b-a)) for a,b in zip(base,top)]
        colors.data[v.index].color=(*rgb,1.)
    mesh.color_attributes.active_color=colors
    mesh.update()
    return obj
