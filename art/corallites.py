"""Close surface for Pocillopora-like skeletons. All fields wrap by construction."""
import numpy as np
from finish import field, image, normal_map, surface


def calices(n):
    # A field of irregular neighbours, rather than an aligned lattice.
    # Keep the nearest radial coordinate and the gap to the nearest wall.
    y,x=np.mgrid[0:n,0:n].astype('f')/n
    w,h=17,18
    u=x*w+.51*field(n,7,708)+.127*field(n,34,781)
    v=y*h+.43*field(n,6,397)+.136*field(n,24,101)
    a,b=np.floor(u).astype(int),np.floor(v).astype(int)
    rng=np.random.default_rng(85613)
    stamps=rng.random((5,h,w),dtype='f')
    near=np.full_like(x,3)
    far=near.copy()
    angle=np.zeros_like(x)
    tone=angle.copy()
    for j in range(-1,2):
        for i in range(-1,2):
            dx,dy,scale,shift,shade=stamps[:,(b+j)%h,(a+i)%w]
            xx=u-(a+i+.49+.412*(dx-.5)+.28*((b+j)%2-.5))
            yy=v-(b+j+.53+.386*(dy-.5))
            dist=np.hypot(xx,yy)*(.894+.247*scale)
            pick=dist<near
            far=np.where(pick,near,np.minimum(far,dist))
            near=np.minimum(dist,near)
            angle=np.where(pick,np.arctan2(yy,xx)+np.pi*shift,angle)
            tone=np.where(pick,shade,tone)
    return near,angle,tone,far-near


def tissue(lod):
    # At normal viewing distances each coloured opening resolves to
    # an occluded centre with just a hint of the tentacle ring.
    n=[512,256,128][lod]
    r,q,shade,gap=calices(n)
    dust,bloom,grit=[field(n,k,98+k)-.5 for k in (n,49,212)]
    radial=.5+.5*np.cos(q*12+1.23*r)
    d=r*(1+.051*radial+.126*grit)
    pit=np.exp(-62*d*d)
    mouth=np.exp(-426*d*d)
    disc=np.exp(-41*(d-.176)**2)
    beams=radial**2*np.exp(-51*(d-.236)**2)
    lips=np.exp(-125*(d-.306)**2)
    fingers=np.exp(-341*(d-.286-.018*shade)**2)*radial**2
    wall=np.exp(-106*gap*gap)
    salt=np.clip((grit+.43*dust-.324)*5.2,0,1)
    relief=.07*bloom+.075*grit+.031*dust-.24*pit+.086*lips+.045*beams
    relief+=.107*fingers+.026*salt-.013*wall-.026*disc
    value=.669+.162*bloom+.086*dust+.189*grit+.139*lips+.104*beams
    value+=.051*salt-.069*wall-.459*disc-.239*pit+.143*shade*disc
    speck=(.403+.322*shade)*fingers+.461*mouth
    base=np.stack([value+speck+.061*lips,value+.953*speck-.071*disc,
                   .94*value+1.15*speck-.061*disc],axis=2)
    norm=normal_map(relief,n/146)
    return surface('m0'+str(lod),image('t1'+str(lod),base,False),0,.612,
                   image('t2'+str(lod),norm),.93)
