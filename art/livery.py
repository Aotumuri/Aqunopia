"""Original tissue pigments and microrelief, evaluated in material space."""
import numpy as np
from finish import image, normal_map, surface, field

TAU=2*np.pi


def ramp(a,b,x):
    t=np.clip((x-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)


def paint(rgb,ink,alpha):
    return rgb+(np.asarray(ink)-rgb)*alpha[:,:,None]


def powder(u,y,grain,mottle):
    # Compressed blue flank, black hood, pale throat, and a gold caudal base.
    c=paint((.009,.133,.347),(.074,.489,.869),ramp(1.03,-.51,y))
    c=paint(c,(.601,.816,.819),ramp(-.41,-.99,y)**1.65)
    c=paint(c,(.021,.094,.249),ramp(.08,.01,u))
    arc=.709-.067*y+.086*y*y+.006*np.cos(11.*y)+.008*grain
    cheek=u-arc
    edge=np.minimum(cheek,u-.754)
    c=paint(c,(.794,.817,.774),ramp(-.146,-.061,edge)*ramp(.089,-.168,y+.08*np.sin(8.*u)))
    c=paint(c,(.064,.224,.42),ramp(-.019,-.012,cheek)*ramp(-.002,-.012,cheek)*ramp(-.24,.42,y))
    shadow=paint((.003,.007,.018),(.012,.026,.058),ramp(.5,.83,mottle))
    c=paint(c,shadow,ramp(-.005,.016,cheek))
    c=paint(c,(.863,.884,.726),ramp(.856,.987,u)*ramp(-.13,-.38,y))
    # Faintly darker where the pectoral fin folds back against the body.
    pit=np.exp(-((u-.587)**2*203.+(y+.313)**2*13.))
    c*=1.-.436*pit[:,:,None]
    streak=u+.054*y+.053*np.sin(2.4*y)
    c=paint(c,(.977,.613,.019),ramp(.137,.054,streak))
    c=paint(c,(.026,.286,.574),ramp(.011,.003,np.abs(y-.29+.08*np.sin(8*u)))*ramp(.22,.38,u)*ramp(.69,.56,u))
    c=paint(c,(.053,.195,.358),ramp(.987,.997,y))
    return c


def skin(lod,kind='tang'):
    n=(768,384,192)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    y=np.cos(v*TAU)
    c,a,b,d=[field(n,i,147+i) for i in (7,23,109,n)]
    grain=.54*(d-.5)+.34*(b-.5)+.12*(a-.5)
    pigment=powder(u,y,grain,a)
    # Overlap individual scales in offset rows. Thin out on the cheek and
    # along the peduncle where the section tapers.
    u0=u*.971+.008*np.sin(8*y+u*3.)+.035*y*y+.0011*(b-.5)
    row=102*v+.53*np.sin(u*8)*np.sin(TAU*v)+.127*(a-.5)
    face=87*u0+.5*np.floor(row)
    x=face-np.floor(face)-.5
    z=row-np.floor(row)-.5
    delta=x+.68*z*z
    arc=np.exp(-176*(delta-.31)**2)
    ring=np.exp(-64*(delta-.222)**2)
    strength=ramp(.042,.25,u)*ramp(.864,.636,u)
    bands=.08*np.cos((u+.012*y)*78.)*ramp(.61,.27,u)
    pigment*=(.878+.27*grain+.11*c+.12*a+bands+strength*(.071*ring-.111*arc))[:,:,None]
    # A broken band of sensory pores, subtly brighter along the lateral line.
    line=.296+.1*np.sin(u*5.8)+.163*(u-.53)
    pores=np.exp(-2340*(y-line)**2)*ramp(.3,.72,np.cos(u*571))*strength
    pigment=paint(pigment,(.59,.687,.71),pores*.217)
    relief=.052*grain+.025*b+.016*c+.098*strength*(.58*x+.46*ring-.496*arc)-.061*pores
    # The scale ridges survive narrow, bounded quantization, while random
    # sub-code-value variation wastes space on nearly uniform areas.
    normal=normal_map(relief,n/411)
    normal=np.round(normal*128)/128
    pigment=np.round(np.sqrt(np.maximum(pigment,0))*128)**2/(128*128)
    return surface('m00',image('t00',pigment,False),.058,.36,image('t01',normal),.89)
