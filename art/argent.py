"""Countershading, overlapping lamellae and a broken lateral line."""
import numpy as np
from finish import field, image, normal_map, surface
from livery import paint, ramp, TAU


def scales(lod):
    # A half resolution in latitude still gives approximately square texels.
    n=(1024,512,256)[lod]
    h=n//2
    v,u=np.mgrid[0:h,0:n].astype('f')/np.array([h,n],dtype='f')[:,None,None]
    y=np.cos(TAU*v)
    a,b,c,d=[field(n,i,i*13+17)[:h,:]-.5 for i in (9,31,127,n)]
    grain=.61*d+.27*c+.12*b
    x=u+.0062*b+.00182*c+.002*a
    line=y-.128-.042*np.sin(u*9.1)+.028*b
    ridge=np.sqrt(line*line+.001)
    # Large myomeres are visible under the rows of much smaller scales.
    band=(x-.036*ridge+.009*ridge*ridge+.007*np.sin(6*u))*60.
    phase=TAU*band
    stripe=(np.cos(phase)-.31*np.sin(2*phase))*(.83+.55*a+.27*b)
    row=v*48+.516*np.sin(7*u)*np.sin(TAU*v)+.21*b+.086*c
    along=x*102.+np.floor(row)*.5-.25*np.cos(phase)+1.36*y*y
    lat=np.mod(row,1.)-.5
    lon=np.mod(along,1.)-.5
    delta=lon+.93*lat*lat
    edge=np.exp(-128*(delta-.296)**2)
    roll=np.exp(-57*(delta-.15)**2)
    strength=ramp(.017,.18,u)*ramp(.793,.644,u)*ramp(.97,.63,abs(y))
    cheek=ramp(.709,.77,u)*ramp(.971,.84,u)
    upper=ramp(.018,.89,y+.117*b+.042*c+.28*ramp(.78,.93,u))
    pigment=paint((.655,.709,.691),(.047,.062,.087),upper)
    pigment=paint(pigment,(.812,.785,.673),ramp(-.094,-.98,y))
    pigment=paint(pigment,(.074,.083,.11),ramp(.76,.969,y+.057*a))
    pigment=paint(pigment,(.112,.164,.186),ramp(.098,.007,u)*.62)
    blues=ramp(-.43,.38,.37*np.sin(21*v*TAU+17*u)+b+c)
    pigment=paint(pigment,(.074,.469,.481),cheek*blues*ramp(.65,-.21,y)*.63)
    pigment=paint(pigment,(.504,.319,.269),cheek*(1-blues)*ramp(.76,-.81,y)*.53)
    pigment=paint(pigment,(.017,.021,.023),ramp(.29,.423,c+.29*d)*ramp(-.44,.53,y)*.89)
    pore=np.exp(-1723*line**2)*ramp(.02,.51,np.cos(487*u))*strength
    pigment*= (1.+.28*grain+.15*b+.12*a-.26*pore-.25*np.exp(-583*line**2)*strength+
               strength*(.113*stripe+.138*roll-.193*edge))[:,:,None]
    relief=.024*grain+.038*b+.032*a-.026*pore+strength*(
        .084*(.6*lon+.53*roll-.58*edge)+.028*stripe)
    normal=np.round(normal_map(relief,n/427)*128.)/128.
    pigment=np.round(np.sqrt(np.maximum(0,pigment))*127)**2/16129
    return surface('m43',image('t00',pigment,False),.39,.304,image('t01',normal),.87)
