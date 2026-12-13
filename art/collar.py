"""Continuous Y-shaped insertions on opposite shoulders of a float."""
import math
from form import Y, TAU
from bladder import AXIS, radial
from anatomy import blend, spline


def loop(g,centre,tangent,normal,width,depth,n,level,child=False):
    indices=[]
    for k in range(n):
        theta=TAU*(k/n-.25 if not child else (k+1)/n-.5)
        u=math.cos(theta)
        v=math.sin(theta)
        pinch=1.-.39*math.exp(-8.*u*u)*math.sin(level*math.pi)**2
        p=centre+tangent*(u*width)+normal*(v*depth*pinch)
        i,=g.points([p])
        g.tint[i]=blend((.562,.559,.367),(.971,.978,.568),min(1.,level*1.79))
        g.uv[i]=(k/n,50.36+level*.38)
        indices.append(i)
    return indices


def fork(g,start,up,across,reach,rim):
    # At the crotch each child inherits half the final ring and the
    # same centre edge. All of the outer tissue stays continuous.
    normal=up.cross(across).normalized()
    n,rows=((16,7),(8,4),(4,1))[g.lod]
    last=rim
    for j in range(1 if rim else 0,rows+1):
        t=.32+.68*j/rows if rim else j/rows
        root=start+up*(reach*t)-normal*(.00024*math.sin(t*math.pi))
        width=.00084-.000133*math.sin(t*math.pi)+.000176*t
        ring=loop(g,root,across,normal,width,.000576-.000291*t,n,t*.49)
        if last is None:
            g.face(tuple(reversed(ring)),AXIS)
        else:
            g.stitch(last,ring,AXIS,True)
        last=ring
    if g.lod==2:
        g.face(last,AXIS)
        for direction in (-1,1):
            root_axis=(up+across*(direction*.344)).normalized()
            yield root-up*.00021+across*(direction*.000412),direction,root_axis
        return
    centre,=g.points([root])
    g.uv[centre]=(.5,.52)
    g.tint[centre]=(.719,.647,.342)
    for direction in (-1,1):
        half=n//2
        ring=(last[:half+1] if direction==1 else last[half:]+[last[0]])+[centre]
        stem=root+up*.00217+across*(direction*.001197)
        for j in range(1,rows+1):
            t=j/rows
            origin=root+up*(t*.00217)+across*(direction*(.000492+.000705*t**1.16))
            width=.000498-.000167*t-.000064*math.sin(math.pi*t)
            depth=.000221*(1.-.667*t)
            sprout=loop(g,origin,across*direction,normal*direction,
                        width,depth,len(ring),.49+.51*t,True)
            g.stitch(ring,sprout,AXIS,True)
            ring=sprout
        g.face(ring,AXIS)
        root_axis=(up+across*(direction*.344)).normalized()
        yield stem-root_axis*.000279,direction,root_axis


def shoulder_sites():
    for pair in range(4):
        for side in (-1,1):
            theta=side*(.382+.765*pair)+.104*math.sin(2.31*pair)
            h=.97098-.000636*pair+.000132*side
            yield pair,side,theta,h


class Shoulders:
    """Remove a small patch of quads and extend the exposed loop."""
    def __init__(self,levels,n,lod):
        self.openings=[]
        self.omit=set()
        self.loops=[]
        if lod==2:
            return
        # Start at the highest point. Positive ring travel follows
        # increasing azimuth, opposite to the stipe's column index.
        size=2-lod
        for _,_,theta,h in shoulder_sites():
            column=round(-theta*n/TAU)
            row=min(range(len(levels)),key=lambda i:abs(levels[i]-h))
            s=size
            assert s<row<len(levels)-s
            ring=[(s,0),(s,-s),(-s,-s),(-s,s),(s,s),(s,0)]
            rim=[]
            for (a,b),(c,d) in zip(ring,ring[1:]):
                m=max(abs(c-a),abs(d-b))
                for j in range(m):
                    rim.append((row+a+j*(c-a)//m,(column+b+j*(d-b)//m)%n))
            self.openings.append(rim)
            for i in range(row-s+1,row+s+1):
                for j in range(column-s+1,column+s+1):
                    assert (i,j%n) not in self.omit
                    self.omit.add((i,j%n))

    def extend(self,g,loop):
        if self.loops and len(self.loops[-1])<len(loop):
            # Preserve round shoulder highlights while keeping the fine
            # basal stipe wider than a position quantisation cell.
            prev=self.loops[-1]
            assert len(prev)*2==len(loop)
            for j,b in enumerate(prev):
                a=prev[j-1]
                k=2*j
                g.face((a,b,loop[k-1]),AXIS,True)
                g.face((a,loop[k-1],loop[k-2]),AXIS,True)
                g.face((b,loop[k],loop[k-1]),AXIS,True)
        elif self.loops:
            prev=self.loops[-1]
            for j,v in enumerate(loop):
                if (len(self.loops),j) not in self.omit:
                    g.face((prev[j-1],prev[j],v,loop[j-1]),AXIS,True)
        self.loops.append(loop)

    def soften(self,g):
        # Relax only the newly extruded shoulders. Preserve the sealed
        # chamber below and the contact loops under every emerging blade.
        if not self.openings:
            return
        nodes={self.loops[i][j] for rim in self.openings for i,j in rim}
        neighbours={}
        for face in g.polys:
            for i,k in enumerate(face):
                neighbours.setdefault(k,set()).update((face[i-1],face[(i+1)%len(face)]))
        for _ in range(2):
            nodes.update(w for k in list(nodes) for w in neighbours[k])
        for _ in range(4 if g.lod==0 else 2):
            new={}
            for k in sorted(nodes):
                ring=sorted(neighbours[k])
                scale=.471/len(ring)
                new[k]=tuple(.529*p+scale*sum(g.verts[j][d] for j in ring)
                             for d,p in enumerate(g.verts[k]))
            for k,p in new.items():
                g.verts[k]=p

    def opening(self,index):
        if not self.openings:
            return None
        return [self.loops[i][j] for i,j in self.openings[index]]


def insertions(g,axis,girth,shoulders):
    result=[]
    for index,(pair,side,theta,h) in enumerate(shoulder_sites()):
        out,across=radial(theta),radial(theta+math.pi/2)
        r=spline(girth,h)[0]
        start=axis(h)+out*(r-.00104)
        angle=.58+.118*pair+.079*math.sin(5.37*index)
        up=(out*angle+Y).normalized()
        rim=shoulders.opening(index)
        reach=.00346+.00019*pair+.00019*math.sin(index*2.603)
        for neck,branch,root_axis in fork(g,start,up,across,reach,rim):
            for strand in (-1,1):
                point=neck+across*(strand*(.000184 if g.lod<2 else .000154))
                phi=theta+.132*branch+.057*strand
                age=(pair+.5+.221*branch+.153*strand+.069*side)*.25
                result.append((point,phi,age,side,root_axis,across))
    shoulders.soften(g)
    return result
