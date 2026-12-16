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


def float_base(g,origin,out,across,direction,size,age,slot):
    # Smooth the short lateral branchlet into the gas sac. The tight
    # turn and narrow neck lie behind the round body. Put the blade's
    # single pivot inside its distal collar, even at the middle tier.
    if g.lod==2:
        return origin
    width=size*.001293
    bend=out*.00184*size
    reach=direction*.00491*size
    profile=[(0.,0.,0.,.191,.06),(.103,.562,.014,.133,.157),
             (.193,.901,.071,.116,.197),(.29,1.,.18,.171,.41),
             (.392,1.,.312,.454,.6),(.525,1.,.464,.786,.78),
             (.63,1.,.586,.952,.941),(.72,1.,.705,1.,.971),
             (.804,1.,.798,.944,1.),(.889,1.,.892,.776,.956),
             (.956,1.,.96,.449,.853),(1.,1.,1.,.166,.617)]
    def centre(t):
        x,y,_,_=spline(profile,t)
        return origin+bend*x+reach*y
    # A small neck cannot support as many vertices as the widest
    # ring after quantization. Double the count on the broad flank.
    # Spend rings on changes of curvature. At the middle tier, the
    # bulb is roughly 4 to 13 pixels across, the neck often below one.
    if not g.lod:
        sectors=max(6,min(10,int(14*size)))
        steps=(0.,.075,.177,.247,.321,.427,.551,.659,.752,.844,.906,.953,.984,1.)
    else:
        sectors=4
        steps=(0.,.179,.321,.515,.717,.914,1.)
    last=None
    for t in steps:
        axis=(centre(t+.005)-centre(t-.005)).normalized()
        over=axis.cross(across)
        _,_,radius,light=spline(profile,t)
        skin=blend((.528,.441,.206),(.985,.977-.19*age,.574),light)
        n=2*sectors if .347<t<.982 else sectors
        loop=[]
        for j in range(n):
            u=j/n
            a=TAU*u
            offset=across*math.cos(a)+over*(math.sin(a)*(.947+.036*age))
            r=width*radius*(1.+.023*math.cos(3.*a+t)+.012*math.sin(5.*a-3.*t))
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
    return centre(.931)
