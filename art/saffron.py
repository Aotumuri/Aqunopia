"""Two live phases of a reef basslet. All channels share body-space marks."""
import numpy as np
from livery import paint, ramp, TAU
from finish import field, image, normal_map, surface


def scales(lod,display):
    n=(768,384,192)[lod]
    h=n*2//3
    v,u=np.mgrid[:h,:n].astype('f')/np.array([h,n],dtype='f')[:,None,None]
    a,b,c,d=[field(n,i,143+i)[:h]-.5 for i in (9,31,103,n)]
    grain=.13*b+.33*c+.54*d
    y=np.cos(TAU*v)
    flank=ramp(.97,.56,abs(y))
    layer=ramp(.007,.089,u)*ramp(.837,.69,u)*(.21+.79*flank)
    # Staggered scale rows crowd the peduncle. The pale basal fleck
    # and dark outer crescent turn together into the lateral line.
    row=v*46+1.42*np.sin(5.4*u-.71)*np.sin(TAU*v)+.262*b+.131*c+.27*a
    span=(u+.038*y*y-.017*y+.015*a+.0048*c+.0042*b)*49+.5*np.floor(row)
    across=np.mod(span,1.)-.5
    above=np.mod(row,1.)-.5
    rise=across-.81*above**2
    rim=np.exp(-182*(rise+.309)**2)
    plate=np.exp(-16*(rise-.058)**2-5.81*above**2)*(.534+.61*b+.63*c+.27*a)
    roll=np.exp(-73*(rise+.174)**2)
    dorsal=ramp(.13,.965,y+.102*a+.057*b)
    pearl=ramp(-.08,-.98,y+.109*a+.057*b)
    gold=(.938,.354,.049)
    if display:
        color=paint((.631,.213,.193),(.338,.113,.143),dorsal)
        color=paint(color,(.972,.304,.056),ramp(.57,.19,u)*.69)
        color=paint(color,(.938,.566,.482),pearl)
        color=paint(color,(.568,.316,.534),ramp(.423,.896,u)*ramp(-.683,.147,y))
        color=paint(color,(.969,.537,.146),plate*layer*.596)
    else:
        color=paint(gold,(.761,.204,.036),dorsal)
        color=paint(color,(.966,.663,.354),pearl)
        color=paint(color,(.847,.193,.021),ramp(.282,.034,u))
        color=paint(color,(.925,.647,.421),plate*layer*.57)
    color=paint(color,(.632,.491,.676),layer*.437*rim)
    line=.23+.225*np.sin(4.422*u-.613)-.037*u+.041*b
    pore=np.exp(-1680*(y-line)**2)*ramp(-.12,.63,np.cos(TAU*span))
    color*= (1+.274*grain+.132*a+.168*b+layer*(.108*roll-.117*rim-.243*pore))[:,:,None]
    # Pigment runs from below the eye towards the pectoral root. The
    # violet margin also crosses the moving flap of the gill cover.
    path=-.258+.987*(u-.795)+.023*b+.009*c
    cheek=ramp(.615,.732,u)*ramp(.996,.918,u)
    color=paint(color,(.949,.664,.44),ramp(.675,.825,u)*ramp(-.13,-.45,y)*.75)
    color=paint(color,(.811,.179,.083),.71*cheek*ramp(.145,.032,abs(y-path)))
    color=paint(color,(.562,.406,.859),.584*cheek*ramp(.054,.016,abs(y-path+.099)))
    socket=np.exp(-((u-.904)**2*437.+(y-.072)**2*6.32))
    color=paint(color,(.452,.095,.109),socket*.47)
    color=paint(color,(.763,.306,.171),ramp(.925,.996,u)*.53)
    color=paint(color,(.731,.117,.026),.77*ramp(.121,.0,u))
    relief=.075*grain+.037*c+.046*b+layer*(.043*roll-.051*rim-.049*pore+.046*plate)
    normal=np.round(normal_map(relief,n/431)*128)/128
    color=np.round(np.sqrt(np.maximum(0,color))*127)**2/16129
    return surface('m57',image('t00',color,False),.123,.344,image('t01',normal),.829)
