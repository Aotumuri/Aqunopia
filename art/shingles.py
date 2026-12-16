"""Radial corallites and the contrast between old skeleton and new tissue."""
import math
import numpy as np
from finish import field, surface, image, normal_map
from colony import coordinates


def radial_skin(lod):
    n=(512,256,128)[lod]
    y,x=np.mgrid[0:n,0:n].astype('f')/n
    warp,tone,grit,salt=[field(n,k,133+k)-.5 for k in (7,31,167,n)]
    v=y*14+.725*warp+.128*tone
    row=np.floor(v+.5)
    u=x*13+.5*row+.739*field(n,11,818)+.196*tone
    ax,ay=u-np.floor(u+.5),v-row
    # Nearly horizontal openings with the lower edge extended. A finer
    # second mouth sometimes survives between the older, wider hoods.
    size=1.+.36*field(n,26,137)-.19
    dx=ax*(1+.25*ay+.17*tone)*size
    dy=(ay+.283*dx*dx+.119*tone)*1.53
    d=np.hypot(dx,dy)*(1+.177*grit)
    q=np.arctan2(dy,dx)
    wall=np.exp(-158*(d-.259)**2)
    lip=wall*np.clip(.64-2.97*dy,.073,1.34)
    veil=np.exp(-21*(dx*dx+(dy*.526+.32)**2))
    spokes=(.5+.5*np.cos(12*q+2.6*warp))**2
    rays=spokes*np.exp(-56*(d-.193)**2)
    opening=np.exp(-33*(dx*dx+(dy-.021)**2))
    second=np.exp(-151*((np.abs(ax)-.464)**2+(ay-.172)**2))
    ridge=np.exp(-122*(dy+.184)**2)*np.exp(-8*dx*dx)
    shadow=(.216+.242*tone)*opening
    coral=.212*lip+.147*veil+.039*rays-.104*opening-.073*second+.113*ridge
    coral+=.124*grit+.058*salt+.105*tone
    light=.527+.202*lip+.171*veil+.297*tone+.197*grit+.176*warp+.084*rays
    dust=np.clip((grit+salt*.38-.317)*2.37,0,1)
    light+=.151*dust+.09*salt-.196*second-shadow
    texture=np.stack([light+.046*lip,.981*light+.104*wall,.91*light+.132*wall],axis=2)
    normal=normal_map(coral,n/159)
    return surface('m0'+str(lod),image('t1'+str(lod),texture,False),0,.594,
                   image('t2'+str(lod),normal),.983)


def cortex(axes,kind):
    tips,pores=coordinates(axes.tips),coordinates(axes.pores)
    pigment={
        'table':((.424,.211,.161),(.951,.722,.661),.027),
        'digits':((.193,.154,.312),(.704,.728,.938),.047),
        'fork':((.481,.302,.055),(.976,.856,.57),.047),
    }
    base,tip,span=pigment[kind]
    def color(p,n,exposure):
        distance=tips.find(p)[2]
        young=math.exp(-(distance/span)**2)
        hole=math.exp(-(pores.find(p)[2]/((.044 if kind=='fork' else .091)*span))**2)
        h=max(0,min(1,(p.z-.015)*3.8))
        mottled=.7*math.sin(24*p.x+50*p.z)+.46*math.cos(39*p.y-13*p.x)
        bloom=.61+.23*math.sin(14*p.x-11*p.y+1.87*math.sin(13*p.z))+.13*mottled
        k=(.133+.897*exposure**.711)*(.693+.274*h+.114*mottled)*(1.-.86*hole)
        live=young*(.638+.431*bloom) if kind=='fork' else young*(.662+.486*bloom)
        age=min(.91,(1-h)**1.213*.812*(1.+.11*mottled))
        return tuple(k*((1-age)*((1-live)*b+live*t)+age*rock)
                     for b,t,rock in zip(base,tip,(.19,.151,.09)))
    return color
