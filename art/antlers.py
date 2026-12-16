"""Staghorn tips swept along the local axis of extension, in metres."""
import math
from form import TAU, Y, basis
from axes import Axes, radial


class Antlers(Axes):
    def __init__(self,g):
        super().__init__(g)
        self.beds=[]

    def support(self,points,thickness,n=13):
        # Curved axial growth with a callus just before a whorl. The
        # side branches still meet their parent's original axis.
        a,b,c=points
        start,belly,end=thickness
        bend=b-(a+c)*.5
        lean=(b-a).cross(c-b).normalized()
        path=[]
        radii=[]
        u,f=10,.31*len(self.axes)
        for i in range(u+1):
            t=i/u
            p=a.lerp(c,t)+bend*(4*t*(1-t))
            delta=math.sin(TAU*t)
            path.append(p+lean*(.11*belly*delta*math.sin(5*t+f)))
            k=start+(end-start)*t+(belly-(start+end)*.5)*4*t*(1-t)
            r=k*(1+.077*math.sin(16*t+f)+.116*math.exp(-71*(t-.537)**2))
            radii.append(r)
        # A junction can turn through a broad angle. Round off the
        # buried ends to prevent the flat cut from crossing the stem.
        a0=(path[0]-path[1]).normalized()*radii[0]
        b0=(path[-1]-path[-2]).normalized()*radii[-1]
        path=[a+.91*a0,a+.57*a0]+path+[c+.57*b0,c+.91*b0]
        radii=[radii[0]*.38,radii[0]*.819]+radii+[radii[-1]*.819,radii[-1]*.38]
        self.g.tube(path,radii,0,n)
        self.beds.append((a,c,bend*4,belly,False))
        for p,q,r in [(a,b,start),(b,c,belly)]:
            d=(q-p).normalized()
            arm,flank=basis(d)
            self.axes.append((p,d,arm,flank,(q-p).length,r,0.))

    def shoot(self, origin, tip, width, angle, rng):
        axis=(tip-origin).normalized()
        arm,flank=basis(axis,radial(angle))
        h=(tip-origin).length
        self.axes.append((origin,axis,arm,flank,h,width,angle))
        self.tips.append(tip)
        self.shoots.append((origin,tip,width))
        # Lightward extension at the tip, followed by growth around
        # its circumference. Preserve a throat after voxel fusion.
        radius=max(.00371,min(width*rng.uniform(.26,.46),.00567))
        bias=rng.uniform(-.313,.314)
        sweep=arm*bias+flank*rng.uniform(-.165,.176)-Y*rng.uniform(.099,.294)
        self.beds.append((origin,tip,sweep*h,width,True))
        n=29
        slope=rng.uniform(.582,1.096)
        phase=rng.random()*TAU
        waves=h/rng.uniform(.0053,.0081)
        steps=max(18,min(74,round(waves*3.39)))
        last=None
        def ring(t,r,detail):
            nonlocal last
            p=origin+axis*(h*t)+sweep*(t*(1-t)*h)
            hoop=[]
            for j in range(n):
                a=j*TAU/n
                whirl=math.cos(a*7+t*4+phase)
                ripple=math.sin(a*3+t*9+angle)+.82*math.cos(5*a+14*t)
                cup=math.sin(TAU*waves*t+.83*whirl+1.86*ripple)
                lip=(.31+.69*whirl)*(.79*cup+.52*cup*cup)+.27*ripple
                rim=r+detail*(.00138*lip+.094*r*math.sin(2*a+phase+t*1.213))
                hoop.append(p+(arm*math.cos(a)+flank*math.sin(a))*rim)
            loop=self.g.points(hoop)
            if last is None:
                self.g.face(tuple(reversed(loop)),0)
            else:
                self.g.stitch(last,loop,0)
            last=loop
        for t,r in [(-.91,.34),(-.544,.891)]:
            ring(t*width/h,r*width,0.)
        for i in range(steps):
            u=i/steps
            f=u*(1-radius*.839/h)
            k=max(0,1-u)**slope
            r=radius+(width*1.124-radius)*k
            ring(f,r,min(1,7.3*f)*(1-f**5))
        for y,r in [(-.85,1.),(-.52,.973),(-.23,.914),(-.041,.771),
                    (0,.54),(-.117,.411),(-.919,.341),(-1.2,.19)]:
            ring(1+y*radius/h,r*radius,.02)
        self.g.face(last,0)
        self.pores.append(tip-axis*.716*radius)
