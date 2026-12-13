"""Shared cartilage stations and smooth jaw and wing influences."""
from anatomy import smooth

RIBS=(.16,.27,.386,.51,.64,.77,.89)


def disc_weights(p):
    a=abs(p.z)
    if a<.16:
        w=smooth(.285,.459,p.x)*smooth(-.012,-.053,p.y)*smooth(.16,.127,a)
        return {0:1.-w,30:w}
    offset=1 if p.z>0 else 11
    for j,current in enumerate(RIBS):
        center=current+.066
        if a<=center:
            previous=RIBS[j-1]+.066 if j else .16
            f=smooth(previous,center,a)
            return {offset+j-1 if j else 0:1.-f,offset+j:f}
    return offset+6
