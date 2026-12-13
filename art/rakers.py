"""Soft leading fins, lip returns, filtering folds and paired sensory fans."""
from math import sin,cos,pi,tau
from anatomy import EDGE,INK,Vector,blend,smooth
from lobes import SKIN,THROAT
from form import X,Y,Z

FAN=5
PALLOR=(.526,.477,.394)
SLATE=(.023,.057,.091)
BLUE=(.017,.194,.278)
THIN=(.117,.153,.166)


def throat(g,measure,weights):
    # Interpolate between the two independently moving lip edges. At
    # the back they taper into a deep, dark oval rather than a flat cap.
    def lining(u,v,side):
        z=.17*(2*u-1)
        p=measure(z,0,side)
        curl=sin(13*pi*u+v*6)*.0042*sin(pi*v)
        return Vector((p.x-.249*v,p.y*(1.-.68*v)-.016*v+curl,z*(1.-.43*v)))
    for side in [1,-1]:
        def color(u,v):
            value=.632+.091*cos(36*pi*u+v*2)+.11*sin(5*pi*u)*sin(v*16)
            return blend(INK,PALLOR,value*smooth(.784,.016,v)**2)
        g.layer(weights)
        n=(88,52,32)[g.lod]
        g.patch(n,(22,12,6)[g.lod],THROAT,lambda u,v:lining(u,v,side),color)
        def edge(u,v):
            p=lining(u,.011,side)
            a=tau*v
            r=.0017+.0087*sin(pi*u)**.5*(.893+.118*cos(5*pi*u)+.061*sin(54*u))
            # A much wider return inside the jaw. The front remains
            # almost flat in profile instead of forming a round cord.
            r*=smooth(0.,.087,u)*smooth(1.,.913,u)
            x=r*(.681*cos(a)-1.83*sin(a)**2)
            return p+X*x+Y*(r*1.136*sin(a))
        def lip(u,v):
            k=.46+.145*cos(u*91+v*7)+.08*sin(u*23)
            return blend(SLATE,PALLOR,k*(.493+.507*smooth(.11,-.79,side*sin(tau*v))))
        g.patch(n,(16,11,7)[g.lod],SKIN,edge,lip)
    g.layer(weights,INK)
    g.patch(n,6,THROAT,lambda u,v:lining(u,1,1)*(1.-v)+lining(u,1,-1)*v)
    if g.lod==2: return
    for j in range(24):
        u=.058+.884*(j+.5+.18*sin(j*7.3))/24
        def ridge(t):
            return lining(u+.006*sin(7*t+j),.063+(.511+.061*sin(j*1.113))*t,1)-Y*(.0021*sin(pi*t))
        g.layer(weights,blend(SLATE,PALLOR,.264+.06*sin(j*.73)))
        g.tube([ridge(i/11) for i in range(12)],[.00045+.0028*sin(i*pi/11)**.51 for i in range(12)],SKIN,7)
    for sign in [1,-1]:
        for j in range(17):
            t=.217+.717*j/17
            def membrane(u,v):
                f=t-.034*u
                z=.5+.369*sign
                a=lining(z,f,1)
                b=lining(z,f,-1)
                p=a*(1-v)+b*v
                p.z+=sign*(.016-.031*u)*sin(pi*v)
                return p
            g.patch((6,3)[g.lod],(14,8)[g.lod],THROAT,membrane,
                    lambda u,v:blend(INK,(.327,.149,.097),(.17+u*.53)*(1.-.83*t)))


def scoop(g,i,side):
    # Open, rolled leading fins guide water to each side of the jaw.
    def weights(p):
        base=31+i*2
        if p.x<.484:
            f=smooth(.367,.471,p.x)
            return {0:1.-f,base:f}
        f=smooth(.488,.581,p.x)
        return {base:1.-f,base+1:f}
    def curve(u,v,inside=0.):
        s=sin(pi*v)
        a=-1.871+.528*v+u*(4.824-1.774*v+.411*s)
        flute=.0021*cos(36*u+1.7*v)*s+.0014*cos(12.1*u+3*v)
        r=(.046+.027*s-.022*v*v)*(1.+.07*sin(3*a+5*v))+flute-.0033*inside
        x=.352+v*(.282+.037*sin(pi*u))+.011*cos(7*u)*v*v+.0052*sin(21*u+.5*side)*v**5
        y=-.038-.064*s+.014*v+r*sin(a)+.035*(1.-v)**12
        z=.149+.039*s+.069*v**3+r*cos(a)-.022*(1.-v)**9
        z+=.02*smooth(.71,1.,u)*smooth(.47,.077,v)
        return Vector((x,y,z*side))
    def pigment(u,v):
        k=.19+.14*cos(u*23+v*7)+.21*smooth(.64,.99,v)
        band=smooth(.231,.48,v)*smooth(.834,.531,v)
        k+=.113*(cos(36*u+1.7*v)+.13*sin(87*u))*band
        return blend(SLATE,BLUE,k)
    g.layer(weights)
    n,m=(36,21,12)[g.lod],(44,23,12)[g.lod]
    g.patch(n,m,SKIN,curve,pigment)
    g.patch(n,m,SKIN,lambda u,v:curve(u,v,1),
            lambda u,v:blend(THIN,PALLOR,.68-.29*v+.14*sin(63*u)),reverse=True)
    # Join both sides at the exact contours, including the curled end.
    for u in [0,1]:
        g.patch(2,m,SKIN,lambda a,v:curve(u,v,a),
                lambda a,v:blend(pigment(u,v),THIN,a))
    g.patch(n,2,SKIN,lambda u,a:curve(u,1,a),
            lambda u,a:blend(pigment(u,1),THIN,a))


def stem(measure,side,j,t):
    # The sensory fan trails the jaw rather than standing in front of it.
    z=(.025+.023*j)*side
    p=measure(z,.097,-1)
    length=.287-.083*(j/4)**1.5+.022*sin(j*7+side)
    p.y+=.018-length*(t-.197*t**3)
    p.z+=side*(t*(.013+.008*j)+.006*sin(9*t+j)*t)
    p.x+=.024*sin(t*pi*1.39)-(.203+.065*cos(.85*j))*t*t+.013*sin(t*8+side+j)*t
    return p


def fringe_bones(measure):
    joints=[]
    for i,side in enumerate((1,-1)):
        for j in range(5):
            base=35+15*i+j*3
            for k in range(3):
                joints.append((base+k,base+k-1 if k else 30,
                  stem(measure,side,j,k/3),stem(measure,side,j,(k+1)/3)))
    return joints


def curtain(g,measure,i,side):
    for j in range(5):
        base=35+15*i+3*j
        def weights(t):
            u=min(2.,max(-1.,t*3-.51))
            a=int(u+1)-1
            f=smooth(0.,1.,u-a)
            return {base+a if a>=0 else 30:1-f,min(base+2,base+a+1):f if a<2 else 1.}
        def center(t): return stem(measure,side,j,t)
        def curve(u,t):
            a=tau*u
            p=center(t)
            tangent=(center(t+.003)-center(t-.003)).normalized()
            x=Z.cross(tangent).normalized()
            z=tangent.cross(x)
            r=.0137*(1-t**.614)+.0004+.0029*expansion(t)+.0067*(1.-t)**22
            r*=1.+.053*cos(30*t+2*j)+.017*cos(74*t)
            blade=.68+.311*sin(pi*t)
            return p+x*(r*1.37*cos(a))+z*(blade*r*sin(a))
        def expansion(t): return smooth(.73,.93,t)*smooth(1.,.936,t)
        def coat(u,t):
            k=.37+.196*cos(7*t+2.1*j)+.241*sin(u*tau)+.123*cos(8*tau*u+11*t)
            return blend(blend(SLATE,BLUE,k),PALLOR,smooth(.139,0.,t)*.31)
        # Paint and bind the mantle in the same longitudinal coordinate.
        n,m=(17,11,7)[g.lod],(37,23,12)[g.lod]
        start=len(g.verts)
        g.layer(30)
        g.patch(n,m,FAN,curve,coat,seal=True)
        for k in range(m+1):
            off=start+k*(n+1)
            g.weights[off:off+n+1]=[weights(k/m)]*(n+1)
        if g.lod: continue
        for h in range(8):
            t=.194+.066*h
            p=curve(.531,t)*.69+center(t)*.31
            g.layer(weights(t),BLUE)
            g.tube([p,p-X*.018-Y*.006,p-X*(.033+.012*sin(j+h))-Y*.009],
                   [.0026,.0014,.0003],EDGE,7)
