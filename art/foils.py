"""Solid, cambered folds with a thick base and a narrow swept trailing edge."""
import math
from anatomy import BODY, Vector, TAU, blend, smooth, spline

BASE=(.055,.05,.049)
RIDGE=(.037,.034,.035)


def section(g,shape,shade,reverse=False):
    # Share the leading edge normal. Sample the last few millimetres
    # densely as the chord rounds off and closes.
    n,m=(32,20,12)[g.lod],(31,18,10)[g.lod]
    last=None
    for j in range(m+1):
        v=math.sin(j/m*math.pi/2)
        ring=[]
        for k in range(n):
            a=TAU*k/n
            ring.extend(g.points([shape(a,v)]))
            g.tint[-1]=shade(a,v)
        if reverse:
            ring.reverse()
        if last is None:
            g.face(tuple(reversed(ring)),BODY,True)
        else:
            g.stitch(last,ring,BODY,True)
        last=ring
    g.face(last,BODY,True)


def chord(a,start,end,r):
    f=.5-.5*math.cos(a)
    return start+(end-start)*f,r*math.sin(a)*(1.28-.92*f),f


def dorsal(g,b,second):
    table=[(0,.049,-.063,-.012,.012),(.23,.034,-.069,.001,.009),
           (.37,.022,-.051,.009,.0067),(.65,.007,-.042,.021,.0043),
           (.92,-.007,-.034,.029,.0027),(1.,-.018,-.023,.03,.0011)]
    def surface(a,v):
        start,end,rise,thick=spline(table,v)
        x,z,f=chord(a,start,end,thick)
        if second:
            x=-.215+x*.817
            z*=.67
            rise*=.81
        curve=.0026*math.sin(v*2.33)*f
        h=b.section(x)[0]+rise
        return Vector((x,h,z+curve))
    def color(a,v):
        return blend(BASE,RIDGE,smooth(.07,.79,v)*(.82+.18*math.cos(a)))
    g.layer(b.spine)
    section(g,surface,color,True)


def paired(g,i,s,pelvic):
    if not pelvic:
        # The dorsal root sits partly inside the flank. The outer corner
        # is rounded in plan and its thin rear edge turns back up.
        table=[(0.,.209,.092,-.036,.038,.034),(.13,.194,.073,-.044,.067,.024),
               (.24,.173,.069,-.052,.081,.015),(.42,.159,.077,-.060,.104,.0106),
               (.69,.139,.076,-.066,.136,.0069),(.884,.12,.08,-.07,.154,.0043),
               (.96,.107,.084,-.071,.159,.003),(.991,.101,.09,-.0714,.1608,.0019),
               (1.,.0968,.0946,-.0716,.161,.00049)]
    else:
        table=[(0.,-.108,-.187,-.032,.01,.011),(.34,-.12,-.183,-.043,.034,.009),
               (.72,-.135,-.183,-.049,.053,.006),(.94,-.153,-.179,-.049,.060,.0031),
               (1.,-.166,-.169,-.049,.061,.0008)]
    def surface(a,v):
        start,end,y,z,r=spline(table,v)
        x,h,f=chord(a,start,end,r)
        sweep=math.sin(v*math.pi)
        rise=(.011*f*f-.005)*sweep
        bay=math.exp(-((v-.497)/.19)**2)
        return Vector((x+.0049*f*f*bay,y+rise+h-.003*sweep*math.cos(a),s*z))
    def tint(a,v):
        f=math.sin(a)
        base=blend((.061,.041,.032),(.113,.107,.098),smooth(.3,-.82,f))
        tip=blend(base,(.034,.029,.031),v*.641+.063*f)
        wear=.24*smooth(.79,1.,v)+.51*smooth(.76,.99,math.cos(a))*smooth(.28,.78,v)
        return blend(tip,(.193,.159,.134),wear)
    g.layer((22 if pelvic else 20)+i)
    section(g,surface,tint,s<0)


def appendages(g,b):
    for i,side in enumerate((1,-1)):
        for low in (True,False):
            paired(g,i,side,low)
        dorsal(g,b,i==1)
