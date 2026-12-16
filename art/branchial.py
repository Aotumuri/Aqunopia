"""The ventral skin doubles back into five pairs of moving pockets."""
from math import sin, pi
from anatomy import smooth


# Rest depth along the chord, outer and inner span of the aperture.
ARCHES=(
    (.169,.177,.026),(.242,.170,.027),(.314,.159,.029),
    (.385,.144,.034),(.451,.129,.043),
)
# Distance behind each leading edge, height into the body, share of
# the local lift, pigmentation. The undercut stays inside the skin.
FOLDS=(
    (-.039,0.,0.,1.),(-.024,-.0012,.18,1.),(-.012,-.0037,.59,1.),
    (-.004,-.0066,.94,.987),(.001,-.0068,1.,.851),
    (.003,-.0057,1.,.75),(.001,-.003,.88,.186),
    (-.008,.005,.52,.052),(-.013,.013,.2,.019),
    (.004,.015,0.,.009),(.012,.009,0.,.062),(.014,.0024,0.,.445),
    (.024,.0008,0.,.958),
)
LEVELS=(range(13),(0,2,4,6,8,9,10,11,12),(0,4,8,10,12))


def hinges(measure):
    for i,side in enumerate((1,-1)):
        for j,(depth,outer,inner) in enumerate(ARCHES):
            p=measure(side*(outer+inner)*.5,depth-.018,-1)
            yield (40+i*5+j,0,tuple(p),(p.x,p.y,p.z+.06*side))


def across(d):
    return .041*smooth(.01,.19,d)+.011*sin(pi*smooth(.016,.177,d))


def band(g,belly,weights,measure):
    """Continue a single UV and normal field over the lip and its return."""
    def strip(start,arch=None,step=0):
        row=[]
        for a in belly.start(start):
            d=abs(a)
            bend=smooth(.26,.158,d)
            sweep=across(d)
            v=start
            lift=hinge=0.
            tint=1.
            if arch is not None:
                depth,outer,inner=ARCHES[arch]
                at=max(0.,min(1.,(d-inner)/(outer-inner)))
                taper=sin(pi*at)**.65 if 0.<at<1. else 0.
                spread=taper*(.642+.503*at-.053*arch)
                open_=smooth(.0,.18,taper)
                bend_back=.0043*sin(pi*at*2.-.26)+.0009*arch*at
                delta,y,influence,col=FOLDS[step]
                # Compress the supporting grid into a narrow corner as
                # well as reducing the opening toward the two ends.
                v+=open_*(depth+delta*(.11+.96*spread)-v+bend_back)
                lift=spread*y
                hinge=spread*influence
                tint-=smooth(.022,.404,spread)*(1.-col)
            v+=bend*sweep*smooth(.005,.127,start)*smooth(.752,.477,start)
            p=measure(a,v,-1)
            p.y+=lift
            skin=weights(p)
            if hinge:
                skin={k:w*(1.-hinge) for k,w in skin.items()}
                skin[40+(5 if a<0 else 0)+arch]=hinge
            g.layer(skin,(tint,tint,tint))
            row.extend(g.points([p]))
            g.uv[-1]=(.5+.5*a,1.-.5*v)
        belly.finish(row)

    before,after=(17,10,6)[g.lod],(28,17,10)[g.lod]
    for i in range(before):
        strip(.13*(i/before)**2.27)
    for j,(depth,*_) in enumerate(ARCHES):
        levels=LEVELS[g.lod]
        for i,k in enumerate(levels):
            strip(depth-.039+.063*i/(len(levels)-1),j,k)
    for i in range(1,after+1):
        strip(1.-.525*(1.-i/after)**1.65)
