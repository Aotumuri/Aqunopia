"""Sculpt the face, ventral gape and mobile gill openings into a continuous skin."""
import math
from anatomy import BODY, Vector, TAU, blend, smooth
from pelagic import Fish

PI=math.pi
CHALK=(.413,.397,.352)
FLESH=(.217,.094,.083)
THROAT=(.019,.007,.009)


def bell(x,width):
    return math.exp(-(x/width)**2)


class Sleeper(Fish):
    gills=(.261,.244,.228,.213,.199)
    jaw=.414
    hinges=(.173,.119,.058,-.006,-.074,-.139,-.196,-.248,-.292,-.332,-.359,-.398)

    def __init__(self):
        super().__init__('sleeper',self.hinges,.183)

    def stations(self,lod):
        # Cross sections cluster on either side of narrow lip and gill folds.
        m=(83,51,25)[lod]
        xs=[self.root+i*(self.nose-self.root)/m for i in range(m+1)]
        for q in (*self.gills,self.jaw):
            lip=q==self.jaw
            reach=.012 if lip else .0041
            xs=[x for x in xs if abs(x-q)>reach]
            steps=([-.99,-.69,-.49,-.32,-.08,.28,.49,.76,.98] if lip else
                   [-.99,-.65,-.42,-.07,.32,.64,.99])
            if lod==1:
                steps=[-.99,-.54,-.07,.46,.99]
            if lod==2:
                steps=[-.99,-.07,.99]
            xs.extend(q+t*reach for t in steps)
        xs.extend([row[0] for row in self.sections if row[0]<-.331])
        if lod<2:
            for q in (.392,.459):
                xs=[x for x in xs if abs(x-q)>.015 or (x>.401 and x<.427)]
                xs.extend(q+t*.0031 for t in (-4,-3,-2,-1,0,1,2,3))
        xs.extend([.478,.485,.491,.495,.498])
        return sorted(set(xs))

    def feature(self,x,a):
        # a runs from the back towards the belly on either flank.
        t=abs((a+PI)%TAU-PI)
        y=math.cos(t)
        if x>.337:
            lat=(PI-t)/1.175
            corner=smooth(1.12,.704,lat)
            lift=bell(x-self.jaw,.039)
            shift=(.015-.05*min(1.,lat*lat))*corner*lift
            return 'jaw',x-self.jaw,corner,shift
        if x>.174 and x<.283:
            i=min(range(5),key=lambda j:abs(x-self.gills[j]))
            d=x-self.gills[i]
            q=(y+.209+.011*i)/(.253-.016*i)
            opening=smooth(1.,.53,abs(q))
            arch=(-.0014+.0029*q+.0017*q*q+.0005*math.sin(i+q*3))*smooth(1.58,.89,abs(q))
            return i,d,opening,arch
        return None,1.,0.,0.

    def orbit(self,x,y):
        dx=(x-.392)/.00772
        dy=(y-.026-.0107*dx)/.083
        return math.hypot(dx,dy)

    def point(self,x,a):
        mode,d,f,shift=self.feature(x,a)
        x+=shift
        top,bottom,width,axis=self.section(x)
        y=math.cos(a)
        z=math.sin(a)
        power=.96-.209*smooth(.22,.44,x)
        r=math.copysign(abs(y)**power,y)
        height=top-axis if r>=0 else axis-bottom
        # Head flattens toward the small mouth. An axial ridge catches
        # grazing light before the first dorsal.
        dorsal=.0032*bell(z,.084)*smooth(.77,.97,y)*smooth(.37,.14,x)*smooth(-.046,.02,x)
        cheek=.042*bell(x-.366,.034)*bell(y+.24,.38)
        pinch=.021*bell(y-.176,.117)*smooth(.41,.06,x)
        shoulder=bell(x-.151,.046)*bell(y+.477,.267)
        fold=bell(x-.091,.014)*bell(y+.521,.217)
        radial=1.+cheek-pinch+.082*shoulder-.035*fold
        if mode=='jaw':
            radial+=f*(.041*bell(d+.006,.0037)-.317*bell(d,.0038)+.042*bell(d-.006,.0045))
        elif mode is not None:
            radial+=f*(.021*bell(d-.00193,.0016)-.078*bell(d,.00103))
        # A shallow orbit and a much smaller anterior naris.
        vault=self.orbit(x,y)
        radial-=.098*bell(vault,1.07)-.038*bell(vault-1.27,.38)
        radial-=.143*bell(x-.459,.0083)*bell(y+.246,.117)
        h=axis+r*height*radial+dorsal
        w=math.copysign(abs(z)**power,z)*width*radial*(1.-.028*y)
        if x<-.32:
            w*=1.-.57*smooth(-.318,-.383,x)*smooth(.041,.71,abs(y))
        return Vector((x,h,w))

    def color(self,x,a):
        mode,d,f,shift=self.feature(x,a)
        x+=shift
        y=math.cos(a)
        tint=blend((.116,.103,.094),(.03,.027,.031),smooth(-.82,.54,y))
        color=blend(tint,(.024,.026,.029),smooth(.47,.96,y)*.65)
        color=blend(color,CHALK,smooth(.404,.498,x)*bell(y+.101,.129)*.42)
        color=blend(color,(.036,.031,.033),smooth(-.307,-.421,x)*.65)
        color=blend(color,CHALK,.18*bell(x-.126,.028)*bell(y+.412,.108))
        color=blend(color,THROAT,.57*bell(x-.137,.044)*bell(y+.49,.115))
        vault=self.orbit(x,y)
        color=blend(color,(.113,.073,.064),.61*bell(vault-1.25,.43))
        color=blend(color,(.009,.005,.007),.94*smooth(1.14,.69,vault))
        if mode=='jaw':
            color=blend(color,CHALK,bell(d,.012)*f)
            color=blend(color,FLESH,.78*bell(d,.006)*f)
            color=blend(color,THROAT,smooth(.005,.002,abs(d))*f)
        elif mode is not None:
            color=blend(color,(.084,.06,.057),f*bell(d,.0026))
            color=blend(color,THROAT,f*smooth(.0019,.00021,abs(d)))
        return color

    def weights(self,x,a):
        mode,d,f,_=self.feature(x,a)
        if mode=='jaw':
            weight=f*smooth(.001,-.006,d)*smooth(.349,.397,x)
            return {0:1.-weight,16:weight}
        if mode is not None:
            j=31+mode+(10 if a>PI else 0)
            k=f*bell(d-.0017,.0022)
            return {0:1.-k,j:k}
        return self.spine(Vector((x,0,0)))

    def loft(self,g):
        n=(86,50,26)[g.lod]
        xs=self.stations(g.lod)
        angles=[TAU*i/n for i in range(n+1)]
        if g.lod<2:
            for i in range(n):
                y=math.cos(TAU*(i+.5)/n)
                count=4 if abs(y-.019)<.148 else 2 if abs(y+.242)<.147 else 1
                angles.extend(TAU*(i+j/count)/n for j in range(1,count))
            angles.sort()
        last=None
        for x in xs:
            ring=[]
            for angle in angles:
                g.layer(self.weights(x,angle),self.color(x,angle))
                ring.extend(g.points([self.point(x,angle)]))
                g.uv[-1]=((x-self.root)/(self.nose-self.root),angle/TAU)
            if last:
                g.stitch(last,ring,BODY,True,False)
            else:
                g.face(tuple(reversed(ring[:-1])),BODY,True)
            last=ring
        g.face(last[:-1],BODY,True)

    def rig(self):
        joints=self.joints(-.51)
        for i,s in enumerate((1,-1)):
            joints.extend([
                (20+i,1,(.169,-.038,.059*s),(.058,-.092,.171*s)),
                (22+i,6,(-.118,-.044,.023*s),(-.182,-.077,.076*s)),
            ])
            for j,x in enumerate(self.gills):
                joints.append((31+10*i+j,0,(x+.011,.007,.063*s),(x,-.019,.089*s)))
        return joints+[(16,0,(.351,-.042,0),(.43,-.052,0))]
