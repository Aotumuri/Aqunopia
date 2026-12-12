"""Two-sided blade tissue. Long corrugations, weathered margins and scars."""
import numpy as np
from finish import image, normal_map, surface, field
from livery import ramp, paint


def lamina(lod,seed):
    n=(512,256,128)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    a,b,c,d,e=[field(n,m,seed+m) for m in (6,18,49,101,n)]
    edge=abs(u-.5)*2.
    row=u*31.+.41*a+.22*b+.28*c+.16*d+.54*np.sin(v*6.+u*2.)
    line=.5+.5*np.sin(row*6.2832)
    sun=ramp(.23,.81,b*.57+a*.31+.12*d)
    scar=ramp(.69,.91,.5*c+.32*d+.18*e)
    fringe=ramp(.61,.994,edge+.086*(c-.5))
    wear=ramp(.41,1.,v)*ramp(.38,.84,a*.43+b*.32+c*.25)
    light=paint((.122,.097,.012),(.458,.368,.043),sun)
    light=paint(light,(.57,.447,.043),.46*fringe)
    light=paint(light,(.246,.094,.008),wear)
    light=paint(light,(.69,.593,.336),scar*.6)
    light*=(.854+.134*c+.139*e+.086*line-.14*b-.15*ramp(.83,.953,v))[:,:,None]
    ridges=.34*a+.23*b+.25*c+.136*d+.07*e+.119*line+.031*fringe
    normal=normal_map(ridges,n/172)
    normal=np.round(normal*96)/96
    light=(np.round(np.sqrt(light)*92)/92)**2
    return surface('m06',image('t00',light,False),.013,.446,image('t01',normal),.752)


def stem(lod,seed):
    n=(192,96,48)[lod]
    a,b,c=[field(n,m,seed+3*m) for m in (8,31,n)]
    pigment=paint((.092,.047,.009),(.312,.22,.034),.5*a+.3*b+.2*c)
    normal=normal_map(.104*a+.083*b+.035*c,.93)
    return surface('m07',image('t02',pigment,False),.019,.487,image('t03',normal),.86)
