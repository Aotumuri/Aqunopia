"""A hollow pear and the short connection between stipe and blade."""
import math
from anatomy import blend, spline
from form import TAU

# Reserve a separate repeat beyond the holdfast and the stipe.
SAC_U=4.


def bridge(g,first,second,slot):
    reverse=len(first)>len(second)
    a,b=(second,first) if reverse else (first,second)
    assert len(a)*2==len(b)
    for j,k in enumerate(a):
        i=j*2
        for face in [(a[j-1],k,b[i-1]),(k,b[i],b[i-1]),(a[j-1],b[i-1],b[i-2])]:
            g.face(face[::-1] if reverse else face,slot,True)


def float_base(g,origin,out,across,direction,size,age,slot,runner=None):
    # Smooth the short lateral branchlet into the gas sac. The tight
    # turn and narrow neck lie behind the round body. Put the blade's
    # single pivot inside its distal collar, even at the middle tier.
    if g.lod==2:
        return origin
    width=size*.001218
    bend=out*.00198*size
    reach=direction*.00549*size
    if runner is not None:
        # A branchlet first emerges across the local supporting stem,
        # then turns to follow the blade in the current.
        wing=out-runner*out.dot(runner)
        bend=bend.lerp(wing.normalized()*.00221*size,.817)
    profile=[(0.,0.,0.,.211,.61),(.081,.364,.009,.181,.683),
             (.19,.788,.056,.169,.772),(.286,.958,.152,.204,.836),
             (.372,1.,.253,.348,.877),(.497,1.,.403,.664,.916),
             (.613,1.,.543,.929,.94),(.712,1.,.664,1.,1.),
             (.802,1.,.778,.921,1.),(.878,1.,.87,.714,.949),
             (.941,1.,.941,.432,.903),(1.,1.,1.,.208,.824)]
    def centre(t):
        x,y,_,_=spline(profile,t)
        return origin+bend*x+reach*y
    # A small neck cannot support as many vertices as the widest
    # ring after quantization. Double the count on the broad flank.
    # Spend rings on changes of curvature. At the middle tier, the
    # bulb is roughly 4 to 13 pixels across, the neck often below one.
    if not g.lod:
        sectors=max(7,min(11,int(13*size)))
        steps=(0.,.077,.169,.263,.358,.427,.508,.602,.687,.759,.832,.889,.937,.981,1.)
    else:
        sectors=4
        steps=(0.,.179,.321,.515,.717,.914,1.)
    last=None
    for t in steps:
        axis=(centre(t+.005)-centre(t-.005)).normalized()
        over=axis.cross(across).normalized()
        cross=over.cross(axis)
        _,_,radius,light=spline(profile,t)
        skin=blend((.528,.441,.206),(.992,.983-.229*age,.591),light)
        n=2*sectors if .347<t<.982 else sectors
        loop=[]
        for j in range(n):
            u=j/n
            a=TAU*u
            offset=cross*math.cos(a)+over*(math.sin(a)*(.947+.036*age))
            r=width*radius*(1.+.013*math.cos(3.*a+t)+.007*math.sin(5.*a-3.*t))
            k,=g.points([centre(t)+offset*r])
            # A higher integer repeat identifies the thin chamber
            # in the shared stipe material. V follows its growth.
            g.uv[k]=(u+SAC_U,t)
            g.tint[k]=skin
            loop.append(k)
        if last is None:
            # Ease the lateral socket into a narrow collar even if the
            # first ring surrounds the stipe. Close the buried face too.
            k,=g.points([origin-axis*.000174*size])
            g.tint[k]=skin
            g.uv[k]=(SAC_U+.5,-.027)
            for j in range(n):
                g.face((loop[j],loop[j-1],k),slot,True)
        elif len(last)==n:
            g.stitch(last,loop,slot)
        else:
            bridge(g,last,loop,slot)
        last=loop
    k,=g.points([centre(1.)+axis*width*.053])
    g.uv[k]=(SAC_U+.5,1.021)
    g.tint[k]=skin
    for j in range(n):
        g.face((last[j-1],last[j],k),slot,True)
    return centre(.958)
