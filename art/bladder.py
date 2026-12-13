"""Connected, curved kelp stalks, floats and flattened blades."""
import math
from form import Vector, Y, TAU
from anatomy import blend, smooth, spline

BLADE=0
AXIS=1


def along(path,t):
    # The supporting chord, including its tier's simplification, is
    # where the new growth starts. The ideal curve may miss the tube.
    q=t*(len(path)-1)
    j=min(len(path)-2,int(q))
    return path[j].lerp(path[j+1],q-j)


def radial(a):
    return Vector((math.cos(a),0,math.sin(a)))


def float_base(g,origin,out,across,direction,size,age):
    # Continue the branchlet into a pear-shaped float, sharing the
    # perimeter rings. Distances here are fractions of a tall stipe.
    if g.lod==2:
        return origin
    width=size*.00104
    bend=out*.00197*size
    reach=direction*.00452*size
    profile=[(0.,0.,0.,.246,.06),(.11,.71,.019,.16,.12),
             (.234,.965,.097,.136,.24),(.32,1.,.21,.241,.32),
             (.46,1.,.38,.617,.56),(.664,1.,.614,1.,.86),
             (.772,1.,.742,.961,1.),(.857,1.,.846,.772,.956),
             (.946,1.,.92,.446,.735),(1.,1.,.99,.184,.453)]
    def centre(t):
        x,y,_,_=spline(profile,t)
        return origin+bend*x+reach*y
    def point(u,t):
        axis=(centre(t+.006)-centre(t-.006)).normalized()
        normal=axis.cross(across)
        radius=width*spline(profile,t)[2]
        angle=u*TAU
        return centre(t)+(across*math.cos(angle)+normal*math.sin(angle)*.959)*radius
    def color(u,t):
        light=spline(profile,t)[3]
        return blend((.491,.428,.269),(1.,.926-.32*age,.463),light)
    n,m=(10,11) if not g.lod else (5,6)
    first=len(g.verts)
    g.patch(n,m,AXIS,point,color)
    # The start is embedded in the stipe. Close the exposed lip
    # with a centre fan to avoid fragile quantized slivers.
    last=first+m*(n+1)
    k,=g.points([centre(1.)])
    g.uv[k]=(.5,1.)
    g.tint[k]=color(.5,1.)
    for i in range(n):
        g.face((last+i,last+i+1,k),AXIS,True)
    return centre(.922)


def blade_axis(origin,theta,phase,reach,turn,elevation,drop,twist):
    # Transport a blade across a chain of short bends. A vertical leaf
    # has a vertical tangent but its cross-section stays fully open.
    def frame(t):
        a=theta+turn*smooth(.0,1.,t)+.204*math.sin(phase+7.1*t)*t
        pitch=elevation-drop*t+.184*math.sin(t*9.34+phase)*t
        along=radial(a)*math.cos(pitch)+Y*math.sin(pitch)
        side=radial(a+math.pi*.5)
        angle=twist*t+.414*math.sin(phase+t*7.1)+.051*math.sin(22.*t+phase)
        side=side*math.cos(angle)+side.cross(along)*math.sin(angle)
        return along,side,side.cross(along)
    path=[origin]
    for i in range(56):
        path.append(path[-1]+frame((i+.5)/56)[0]*(reach/56.))
    return frame,path


def margin(g,first,n,m,phase,age):
    # Fine marginal teeth share both base vertices with the membrane.
    # Keep a few bald arcs where a damaged edge has receded.
    stride=n+1
    for edge in (0,n):
        inward=1 if edge==0 else -1
        for j in range(2,m-2):
            wave=math.sin(phase*3.4+2.312*j+edge)
            if wave<-.92 or math.sin(phase+.35*j+edge)*age>.594:
                continue
            a=first+(j-1)*stride+edge
            b=a+stride
            def pos(i):
                x,z,y=g.verts[i]
                return Vector((x,y,-z))
            p=pos(a).lerp(pos(b),.63)
            vein=pos(a+inward).lerp(pos(b+inward),.63)
            growth=(p-vein).normalized()*(.000147+.000065*wave)
            tip=p+growth+(pos(b)-pos(a))*(.189+.065*wave)
            # Skip a tooth folded flat against an eroded margin.
            # Two vertices may move by sqrt(3)/32767 relative to
            # one another during packing of a unit-scale frond.
            tangent=(pos(b)-pos(a)).normalized()
            if tip.y>=1. or tangent.cross(growth).length<.000063: continue
            k,=g.points([tip])
            g.uv[k]=(edge/n,(j+.7)/m)
            g.tint[k]=(.916,.844,.627)
            g.face((b,a,k) if edge==n else (a,b,k),BLADE,True)


def blade(g,origin,theta,age,rng,afloat=False,weathered=False):
    length=rng.uniform(.032,.073)*(.702+.551*math.sqrt(age))
    width=rng.uniform(.00278,.00591)*(.849+.31*age)
    shade=rng.uniform(.699,1.)
    turn=rng.uniform(-.84,.85)
    phase=rng.uniform(0,TAU)
    lift=rng.uniform(.87,1.39)-.16*age
    curl=rng.uniform(.13,1.08)+1.139*age
    twist=rng.uniform(-2.31,2.08)
    size=rng.uniform(.77,1.165)
    if weathered:
        # Less supported old fronds droop and twist below the sunlit tier.
        old=smooth(.269,.84,age)
        size*=1.-.237*old
        lift-=old*.591
        length*=1.-.312*old
        width*=1.-.211*old
        curl+=old*.497
        twist*=1.+old*.236
    if afloat:
        length*=1.27
        width*=1.081
        lift=.173+.139*math.sin(phase)
        curl=.13+.34*age
    out=radial(theta)
    side=radial(theta+math.pi*.5)
    axis=out*math.cos(lift)+Y*math.sin(lift)
    foot=float_base(g,origin,out,side,axis,size,age)
    frame,path=blade_axis(foot,theta,phase,length,turn,lift,curl,twist)
    sunburn=blend((1.,.984,.601),(.678,.536,.248),age)
    frayed=smooth(.32,.93,age)*smooth(-.56,.24,math.sin(phase*1.6))
    def panel(u,v):
        # Preserve a growing neck and asymmetric erosion on older ends.
        # Keep the lip tangent to the bladder, even on a deeply bent frond.
        e=u*2.-1.
        fray=.093+.048*math.sin(phase+e*2.387)+.019*math.cos(7.81*e-phase)
        t=v*(1.-fray*frayed*smooth(.56,1.,v))
        _,span,normal=frame(t)
        swell=math.sin(t*(18.41+8.*shade)+phase+e*1.77)
        ripple=math.sin(43.73*t+phase*1.3+e*2.61)
        notch=smooth(.61,.99,math.sin(38.*t+phase*e+.81*ripple))
        w=.027+math.sin(t*math.pi)**.531*(1.173-.462*t)
        w*=1.+.032*swell+.016*ripple-.166*frayed*notch*e**4
        # A curled lip rises off each flank of the centreline.
        camber=.389*e*e*(1.-.62*t)+.159*math.sin(5.12*u+phase+t*5.2)
        fall=camber+(.175*swell+.042*ripple)*(e*e+.058)
        lateral=e+.047*math.sin(phase+10.17*t)*smooth(.0,.17,t)
        p=along(path,t)+(span*lateral+normal*fall)*(width*w)
        if p.y>.989:
            p.y=.989+.009*math.tanh((p.y-.989)/.009)
        return p
    def pigment(u,v):
        edge=abs(u*2.-1.)
        k=shade*(.923+.183*edge**3+.101*math.sin(phase+v*5.1+u))
        return blend(tuple(a*k for a in sunburn),(.51,.249,.077),frayed*smooth(.66,1.,v))
    # Resolve wide, twisted leaves across their curvature. A short
    # juvenile has fewer cells, even in a detailed standing crop.
    spans=smooth(.00276,.00537,width)
    curvature=.54*abs(twist)/2.31+.46*smooth(.36,2.04,curl)
    extent=smooth(.028,.083,length)
    n=(5+round(2.1*spans+.94*curvature),3,1)[g.lod]
    m=(34+round(16*extent+9*curvature),11+round(4*extent+2*curvature),5+round(extent))[g.lod]
    first=len(g.verts)
    # Narrow ends cannot support seven spans in the packed mesh.
    # Terminate the two rows in fans. Keep torn ends as a blunt edge.
    def vertex(u,v):
        i,=g.points([panel(u,v)])
        g.tint[i]=pigment(u,v)
        g.uv[i]=(u,v)
        return i
    last=None
    whole=frayed>.254
    for j in range(1,m+int(whole)):
        loop=[vertex(i/n,j/m) for i in range(n+1)]
        if last is not None:
            g.stitch(last,loop,BLADE,True,False)
        last=loop
    k=vertex(.5,0.)
    for i in range(n):
        g.face((k,first+i+1,first+i),BLADE,True)
    if not whole:
        k=vertex(.5,1.)
        for i in range(n):
            g.face((last[i],last[i+1],k),BLADE,True)
    if not g.lod:
        margin(g,first,n,m,phase,age)
