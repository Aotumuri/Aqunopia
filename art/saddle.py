"""Black bars, broken facial tracery and imbricated flank scales."""
import numpy as np
from anatomy import spline
from finish import image, normal_map, surface, field
from livery import ramp, paint, TAU


def bars(y):
    # Continue the posterior bar across both median fins. The blue
    # pinstripe follows the caudal side of the same curve.
    fore=-.094-.009*np.cos(14.1*y)+.029*np.exp(-265*(y-.316)**2)
    fore-=.104*np.exp(-292*(y+.349)**2)+.117*np.exp(-689*(y-.413)**2)
    width=.109-.051*ramp(.071,.315,y)+.008*np.sin(14*y)
    return fore,fore-width


def colours(x,y,mottle,grain):
    dark=paint((.004,.0046,.011),(.026,.023,.032),ramp(.05,.97,mottle))
    ice=(.485,.709,.814)
    ivory=(.795,.757,.666)
    gold=(.883,.737,.091)
    front=.069+.013*np.sin(8*y+.644)+.012*(mottle-.5)+.005*grain
    fore,aft=bars(y)
    jitter=.0047*grain+.0067*(mottle-.5)
    fore+=jitter
    aft+=jitter
    c=paint(ivory,(.489,.646,.701),ramp(-.141,-.274,y))
    yellow=ramp(.066,-.014,x+.073*y+.03*(mottle-.5))*ramp(-.196,.012,y+.057*np.cos(16*x))
    c=paint(c,gold,yellow)
    c=paint(c,(.862,.74,.062),ramp(-.162,-.206,x))
    c=paint(c,dark,ramp(.004,-.003,x-fore)*ramp(-.003,.003,x-aft))
    c=paint(c,ice,ramp(.0048,.001,np.abs(x-aft-.014)))
    c=paint(c,dark,ramp(.002,-.002,x+.292+.023*y))
    c=paint(c,(.778,.891,.862),ramp(.005,.001,np.abs(x+.28+.031*y)))
    # The anterior bar covers the operculum and passes through the pupil.
    face=.295+.103*y-.358*y*y+.0038*grain
    c=paint(c,dark,ramp(-.007,.003,x-front)*ramp(.006,-.002,x-face))
    brow=y-(.067+.22*(x-.274)+.006*np.sin(x*178.))
    stripe=x-.249+.183*y-.005*np.sin(49.*y)
    trim=ramp(.006,.001,np.abs(brow))*ramp(.233,.266,x)
    trim+=ramp(.005,.001,np.abs(stripe))*ramp(.052,.109,y)
    c=paint(c,ice,np.minimum(1.,trim)*ramp(.332,.317,x))
    # The dark bridle separates the amber saddle from the ivory cheek.
    bridle=.342-.117*y+.002*np.sin(93*y)+.002*grain
    jaw=-.088+.76*(x-.356)+3.86*(x-.378)**2
    low=y-jaw
    c=paint(c,dark,ramp(-.006,.001,x-bridle)*ramp(-.016,-.009,low))
    c=paint(c,(.982,.508,.017),ramp(.007,.011,x-bridle)*ramp(.43,.407,x)*ramp(-.004,.004,low))
    c=paint(c,(.021,.017,.02),ramp(.401,.421,x)*ramp(-.072,-.055,y))
    c=paint(c,(.044,.028,.034),ramp(.416,.45,x)*ramp(-.076,-.091,y))
    c=paint(c,(.032,.026,.021),ramp(.438,.452,x)*ramp(-.069,-.065,y))
    # Irregular pale losses in the dark band. Keep the leading face
    # paler above the nostrils and roll off glints around the socket.
    flecks=ramp(.71,.831,mottle+.31*grain)*ramp(.08,.171,x)*ramp(.309,.217,x)
    c=paint(c,(.082,.071,.057),.53*flecks)
    bulge=((x-.252)/.034)**2+((y-.052)/.028)**2
    c=paint(c,(.012,.009,.018),ramp(1.16,.49,bulge))
    pit=np.exp(-(((x-.153)/.065)**2+((y+.037)/.11)**2))
    return c*(1.-pit*.437)[:,:,None]


def pigment(lod,sections):
    n=(1024,512,256)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    x=u*.783-.301
    top,bottom,_,h=np.asarray([spline(sections,i) for i in x[0]]).T
    y0=np.cos(v*TAU)
    y=h+y0*np.where(y0>0,top-h,h-bottom)
    cloud,a,b,d=[field(n,k,k+215) for k in (9,32,118,n)]
    grain=.57*(d-.5)+.29*(b-.5)+.14*(a-.5)
    c=colours(x,y,cloud*.32+a*.68,grain)
    # Gently displaced scale rows close to the narrow lateral canal.
    s=v*127+1.912*np.sin(TAU*v)*np.sin(u*4.12)+.267*(a-.5)+.112*(b-.5)
    t=u*104+.5*np.floor(s)+y*y*23+.317*(a-.5)+.121*grain
    dx,dz=t-np.floor(t)-.5,s-np.floor(s)-.5
    da=dx-.903*dz*dz
    rim=np.exp(-176*(da+.382)**2)
    ledge=np.exp(-202*(da+.307)**2)
    fan=(.5+.5*np.cos(36*dz+.47*dx))**2
    strength=ramp(-.29,-.16,x)*ramp(.34,.203,x)
    line=.013+.127*np.sin(4.784*(x+.242))
    pores=np.exp(-46320*(y-line)**2)*ramp(-.14,.36,np.sin(539*x))
    pattern=.609*ledge-.912*rim+.082*fan+.186*dx
    relief=strength*(.132*pattern-.069*pores)+.083*grain+.053*(b-.5)+.041*(a-.5)
    intensity=.897+.089*cloud+.086*a+.312*grain+strength*(.16*pattern-.056*pores)
    c*=intensity[:,:,None]
    c=paint(c,(.309,.324,.296),.091*strength*pores)
    normal=np.round(normal_map(relief,n/348)*28)/28
    pigment=np.round(np.sqrt(np.maximum(0.,c))*64)**2/(64**2)
    return surface('m45',image('t00',pigment,False),.043,.487,image('t01',normal),.929)
