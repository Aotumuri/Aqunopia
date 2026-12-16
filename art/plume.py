"""Growth paths on the folded surface of a gorgonian colony, Y up."""
import math
from random import Random
from form import Vector, TAU, Y
from colony import coordinates

sin,cos=math.sin,math.cos


def fold(x,y):
    # The tree and its later lateral fusions share a gently folded surface.
    z=y*(.116*sin(x*7.4+2.71*y-.33)+.047*cos(x*16-4.38*y))
    z+=.021*sin(12*y+2.6*x)+.012*sin(21*x-5.14*y)
    return Vector((x,y,z))


def edge(x,y):
    r=math.hypot((x-.008)*1.73,(y-.555)*2.21)
    q=math.atan2(y-.555,x-.008)
    return y>.116 and r<1.+.095*sin(5*q)+.046*cos(11*q-.4)+.029*sin(27*q)


def footing(g,rng):
    g.revolve((0,-.018,0),Y,[(.056,-.039),(.06,.013),(.041,.046),(.019,.131)],0)
    for i in range(13):
        a=i*TAU/13+rng.uniform(-.187,.187)
        r=Vector((sin(a),0,cos(a)))
        w=rng.uniform(.76,1.2)
        g.tube([Y*.077,Y*.024+r*(.043*w),r*(.069*w),r*(.129*w)-Y*.041],
               [.021*w,.017*w,.016*w,.007],0)


def arc(x,y,angle,turn,length,radius,order,rng):
    """Taper while curving toward the growing edge. Close with a rounded bud."""
    steps=max(6,round(length/.012))
    path,radii=[],[]
    wave,step,wiggle=rng.random()*TAU,length/steps,.08
    bend=0.
    for j in range(steps+1):
        s=j/steps
        if j:
            bend=.71*bend+rng.uniform(-wiggle,wiggle)
            a=angle+turn*s+.109*sin(10*s+wave)+bend
            x+=step*sin(a)
            y+=step*cos(a)
            if order and not edge(x,y):
                break
        point=fold(x,y)
        point.z+=.00067*sin(18*s+wave)
        path.append(point)
        swell=.19*max(0.,sin(24*s+wave))**6
        r=radius*(1.-s)**1.23+(.00326 if order else .00395)*s
        radii.append(r*(1.+swell+rng.uniform(-.072,.072)))
    if len(path)<4: return
    d=(path[-1]-path[-2]).normalized()
    tip=radii[-1]
    for f,r in [(.54,.83),(.87,.47)]:
        path.append(path[-1]+d*tip*f*.69)
        radii.append(tip*r)
    return path,radii


def laterals(path,radii,order,rng):
    # Main forks occur in bursts. The youngest twigs run in loose parallel
    # groups before they meet a neighbour or terminate at the outer margin.
    distance=rng.uniform(.01,.054)
    side=rng.choice((-1,1))
    spacing=(.062,.054,.034)[order]
    for j in range(1,len(path)-3):
        distance-=(path[j]-path[j-1]).length
        p=path[j]
        if distance>0 or p.y<.145: continue
        distance=spacing*rng.uniform(.56,1.31)
        if rng.random()<.74: side=-side
        d=path[j+1]-path[j-1]
        a=math.atan2(d.x,d.y)
        delta=side*rng.uniform(.54,1.18)
        pull=-.73*delta-.21*a+rng.uniform(-.23,.24)
        length=(.272,.125,.053)[order]*rng.uniform(.46,1.42)
        r=max(.0032,radii[j]*rng.uniform(.43,.694))
        if order==2 and rng.random()<.29: continue
        child=arc(p.x,p.y,a+delta,pull,length,r,order+1,rng)
        if child: yield j/(len(path)-1),child


def grow(g,seed=1109):
    rng=Random(seed)
    footing(g,rng)
    main=[(-1.162,.393,.69,.021),(-.284,-.491,.838,.022),
          (-.084,-.085,.95,.024),(.069,.438,.902,.022),
          (.271,1.09,.712,.021),(1.13,-.426,.59,.016)]
    branches=[[],[],[],[]]
    order=[arc(0,.035,a,b,length,r,0,rng) for a,b,length,r in main]
    core,shoots=[],[]
    for rank in range(4):
        next_order=[]
        total=0.
        for parent,(path,radii) in enumerate(order):
            g.tube(path,radii,0,n=10 if rank==0 else 7)
            total+=sum((p-q).length for p,q in zip(path,path[1:]))
            if rank<2:
                core.extend(path)
            if rank:
                shoots.append((path,radii,rank))
            if rank==0:
                branches[0].append(reduce_axis(path,radii,14))
            if rank<3:
                for f,child in laterals(path,radii,rank,rng):
                    next_order.append(child)
                    points=reduce_axis(*child,(4,2,1)[rank])
                    branches[rank+1].append([parent,round(f*255)]+points)
        print('LOD branches',rank,len(order),round(total,2),flush=True)
        order=next_order
    return coordinates(core),shoots,branches


def reduce_axis(path,radii,count):
    # Keep a common parameter for the parent junctions at every tier.
    row=[round(10000*radii[0])]
    for j in range(1,count+1):
        t=j*(len(path)-1)/count
        i=min(len(path)-2,int(t))
        p=path[i].lerp(path[i+1],t-i)
        row.extend(round(v*1000) for v in p)
    return row


def record(path,*branches):
    with path.open('w') as file:
        file.write('// From art/plume.py. Each row has an optional parent and station,\n')
        file.write('// a root radius in tenths of mm and successive positions in mm.\n')
        for key,group in zip(('stems','sprigs','twigs','buds'),branches):
            file.write('export const '+key+'=[\n')
            for values in group:
                file.write('  '+','.join(map(str,values))+',\n')
            file.write(']\n')
