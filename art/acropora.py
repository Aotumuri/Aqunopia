"""A branching colony grown around a central attachment. Run from Blender."""
from pathlib import Path
import math
import sys
from random import Random
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form, Vector, Y, TAU, begin
from finish import field, image, normal_map, surface
from colony import coordinates, fuse, publish


def radial(a):
    return Vector((math.cos(a),0,math.sin(a)))


def thicket(seed):
    rng=Random(seed)
    u=rng.uniform
    g=Form()
    tips=[]

    def grow(p,d,r,k,theta):
        # Thick load-bearing basal segments sweep outwards. Side shoots turn
        # up into the available water, gradually occupying the roof.
        length=d.length
        side=radial(theta+math.pi/2)*length*u(-.18,.18)
        a=p+d*.33+side*.69
        b=p+d*.69+side
        end=p+d
        if k==0:
            ring=r*u(.69,.92)
            axis=(end-b).normalized()
            g.tube([p,a,b,end-axis*ring*.47,end,end+axis*ring*.44,end+axis*ring*.65],
                   [r*1.16,r,r*.94,ring,ring*.95,ring*.76,ring*.41],0)
            tips.append(end+axis*ring*.63)
            return
        g.tube([p,a,b,end],[r*1.24,r,r*.88,r*.69],0)
        children=4 if k==2 else rng.choice([2,3,3,4])
        for j in range(children):
            turn=theta+j*2.4+u(-.36,.36)
            f=j/(children-1)
            q=p.lerp(end,.965-f*.614)+side*f
            run=(d.normalized()*(.66-.21*f)+radial(turn)*(.24+.62*f)+Y*u(.35,.89))
            reach=u(.108,.223) if k==1 else u(.135,.254)
            grow(q,run.normalized()*reach,r*u(.54,.76),k-1,turn)

    g.revolve((0,.015,0),Y,[(.153,-.115),(.177,-.047),(.135,.02),(.085,.128)],0)
    for i in range(13):
        angle=i*2.4+u(-.13,.13)
        ray=radial(angle)
        r=u(.104,.18) if i<4 else u(.242,.418)
        size=u(.027,.044)
        p=ray*u(.008,.069)-Y*u(.021,.069)
        rise=u(.32,.49)-.51*r
        grow(p,ray*r+Y*rise,size,2,angle)
    print('LOD living tips',len(tips),flush=True)
    return g,coordinates(tips)


def texture(lod):
    # Staggered radial cups. Each lip is raised along one edge, with
    # fine ridges radiating out toward its neighbours.
    n=[512,256,128][lod]
    def wrap(x):
        return x-np.floor(x+.5)
    y,x=np.mgrid[0:n,0:n].astype('f')/n
    a,b,c,d=[field(n,i,110+i)-.5 for i in (11,37,95,n)]
    # Stagger neighbouring rows along the disturbed growth axis.
    v=y*16+1.48*a+.21*b
    u=x*14+1.56*field(n,11,31)+.19*b-.5*np.floor(v+.5)
    dx=wrap(u)*.96
    dy=wrap(v)
    r=np.hypot(dx,dy)*(1.+.27*c)
    theta=np.arctan2(dy,dx)
    bowl=np.exp(-46*r*r)
    rim=np.exp(-121*(r-.289)**2)*(.74+.32*np.sin(theta))
    ribs=.5+.5*np.cos(12*theta+a*2.6+r*2.)
    relief=.1*c+.05*d+.27*rim-.247*bowl+.039*ribs*np.exp(-29*(r-.22)**2)
    rough=normal_map(relief,n/221)
    light=.56+.27*rim-.437*bowl+.19*c+.114*b+.091*d+.052*ribs
    diffuse=np.stack([light,light*.917+.106*rim,light*.852+.082*rim],axis=2)
    return surface('m0'+str(lod),image('t1'+str(lod),diffuse,False),0,.565,
                   image('t2'+str(lod),rough),.87)


def pigments(tips):
    def color(p,n,e):
        tip=math.exp(-580*tips.find(p)[2]**2)
        height=min(1,max(0.,p.z*1.6+.23))
        band=math.sin(p.z*21+p.x*17+1.2*math.sin(p.y*24-p.z*8.4))
        k=(.27+e*.73)*(.39+.68*height+.1*band)
        return (k*(.66+.24*height+tip*.132),
                k*(.088+.079*height+tip*.72),k*(.042+.052*height+tip*.571))
    return color


if __name__=='__main__':
    begin()
    args=sys.argv[sys.argv.index('--')+1:]
    form,tips=thicket(int(args[1]) if len(args)>1 else 382)
    obj=fuse(form,.0036)
    publish(obj,args[0],'acropora',texture,pigments(tips),[46200,8900,2100],6.1)
