"""Connected, curved kelp stalks, floats and flattened blades."""
import math
from form import Vector, Y, TAU
from anatomy import blend, smooth
from sac import float_base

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


def blade_axis(origin,theta,phase,reach,turn,elevation,drop,twist,width):
    # Transport a blade across a chain of short bends. A vertical leaf
    # has a vertical tangent but its cross-section stays fully open.
    # Turn the midrib before the sheet reaches the water. Simply
    # clamping a tip folds its rows onto one plane after packing.
    rise=max(.001,.9978-origin.y-1.34*width)
    bend=1.82*rise/(reach*max(.147,math.sin(elevation)))
    def frame(t):
        a=theta+turn*smooth(.0,1.,t)+.204*math.sin(phase+7.1*t)*t
        pitch=elevation-drop*t+.184*math.sin(t*9.34+phase)*t
        if pitch>0.:
            pitch*=1.-smooth(.0,bend,t)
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
    # A hooked transparent tooth springs from the outermost row.
    # Its base shares the full membrane edge. Give the short spine
    # its own UV footprint so it has a finite tangent in the bake.
    stride=n+1
    def pos(i):
        x,z,y=g.verts[i]
        return Vector((x,y,-z))
    for edge in (0,n):
        inward=1 if edge==0 else -1
        for j in range(2,m-2):
            wave=math.sin(phase*3.4+2.312*j+edge)
            if wave<-.91 or math.sin(phase+.35*j+edge)*age>.594:
                continue
            a=first+(j-1)*stride+edge
            b=a+stride
            span=pos(b)-pos(a)
            vein=pos(a).lerp(pos(b),.731)-pos(a+inward).lerp(pos(b+inward),.731)
            tangent=span.normalized()
            outward=(vein-tangent*vein.dot(tangent)).normalized()
            h=(.000382+.000063*wave)*(.974-.32*age)
            h*=.69+.31*smooth(.031,.18,j/m)*smooth(.977,.86,j/m)
            if span.length<.00036 or h<.000247 or not outward.length:
                continue
            growth=outward*h
            # The young margin is thin and bends toward the tip. Narrow
            # the hook at large internodal spacings, and leave enough
            # surface for a stable normal after position quantization.
            width=max(.131,min(.272,.000191/span.length))
            start=.762+.047*math.sin(phase+j*.539)
            arc=min(.392,.000275/span.length)
            profile=[(start-width,.266,.009),(start,.427,.013),
                     (start-.5*width+.258*arc,.699,.026),
                     (start+.911*arc,1.,.042)]
            points=[pos(a)+span*f+growth*q for f,q,_ in profile]
            if max(p.y for p in points)>.999: continue
            c,d,e,k=g.points(points)
            for v,(f,q,t) in zip((c,d,e,k),profile):
                g.uv[v]=(edge/n-inward*t,(j+f)/m)
                g.tint[v]=(.986,.953,.81) if v!=k else (1.,1.,1.)
            for face in [(a,b,c),(c,b,d),(c,d,e),(e,d,k)]:
                g.face(face[::-1] if edge==n else face,BLADE,True)


def blade(g,origin,theta,age,rng,afloat=False,weathered=False,bud=0.,side=0,leading=None,runner=None):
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
    if bud:
        # Shoots near the terminal bud are still unfurling. Keep
        # neighbouring blades aligned and partly rolled together.
        size=(1.-.472*bud)*size+.227*bud
        length=length*(1.-.702*bud)+.0156*bud
        width=width*(1.-.735*bud)+.00086*bud
        twist=twist*(1.-.76*bud)+side*.38*bud
        turn=turn*(1.-.89*bud)-side*.354*bud
        lift=lift*(1.-bud)+(.154+.114*side)*bud
        curl=curl*(1.-.477*bud)
        if side==0:
            size=.543
            width=.00163
            lift=.306
            length=.019
    if leading is not None:
        theta=math.atan2(leading.z,leading.x)
        lift=.21+.61*math.asin(leading.y)
    out=radial(theta)
    side=radial(theta+math.pi*.5)
    axis=out*math.cos(lift)+Y*math.sin(lift)
    neck=out if leading is None else leading
    foot=float_base(g,origin,neck,side,axis,size,age,AXIS,runner)
    frame,path=blade_axis(foot,theta,phase,length,turn,lift,curl,twist,width)
    sunburn=blend((1.,.984,.601),(.678,.536,.248),age)
    # New growth is thinner, greener and less spotted than old tissue.
    sunburn=blend(sunburn,(.368,.976,.685),bud*(.846+.142*math.sin(phase)))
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
        w=.016+math.sin(t*math.pi)**.574*(1.123-.249*t)
        w*=1.+.032*swell+.016*ripple-.166*frayed*notch*e**4
        # A curled lip rises off each flank of the centreline.
        camber=.389*e*e*(1.-.62*t)+.159*math.sin(5.12*u+phase+t*5.2)
        fall=camber+(.175*swell+.042*ripple)*(e*e+.058)
        lateral=e+.047*math.sin(phase+10.17*t)*smooth(.0,.17,t)
        p=along(path,t)+(span*lateral+normal*fall)*(width*w)
        if p.y>.996:
            p.y=.996+.003*math.tanh((p.y-.996)/.003)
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
    n=(4+round(2.4*spans+1.37*curvature),3,1)[g.lod]
    m=(33+round(15*extent+12*curvature),11+round(5*extent+2*curvature),5+round(extent))[g.lod]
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
