"""Region-specific scales, keratin edge and the wrinkled skin between."""
import numpy as np
from finish import field, image, normal_map, surface
from livery import TAU, paint, ramp

# Distance along the neck and around one side of the face. Separate
# paired prefrontals from larger crown plates and a fan of cheek scales.
PLATES=[
    (.341,.013),(.373,-.003),(.407,.006),(.437,.011),(.471,.011),
    (.333,.041),(.362,.032),(.389,.027),(.417,.032),(.462,.029),
    (.343,.059),(.371,.056),(.398,.051),(.422,.047),
    (.332,.081),(.359,.078),(.382,.074),(.403,.071),(.426,.067),
    (.446,.068),(.365,.092),(.389,.091),(.411,.089),(.431,.084),
    (.351,.102),(.376,.105),(.396,.106),(.416,.105),(.434,.109),
    (.357,.119),(.38,.118),(.402,.121),(.423,.12),
    (.369,.133),(.39,.136),(.411,.133),(.438,.133),
]


def borders(x,y,seeds,reach):
    first=np.full_like(x,999.)
    second=first.copy()
    idx=first.copy()
    for i,(a,b) in enumerate(seeds):
        local=(x-a)**2+(y-b)**2
        second=np.minimum(second,np.maximum(local,first))
        idx=np.where(local<first,i,idx)
        first=np.minimum(first,local)
    delta=(np.sqrt(second)-np.sqrt(first))*.5
    return np.minimum(delta,reach),np.mod(np.sin(idx*417.824)*175.11,1.)


def head(u,v,f,g,h,grain):
    x=.157+.356*u
    t=np.minimum(v,1.-v)
    y=.389*t
    from anatomy import spline
    from terrapin import SKULL
    top,bottom,_,lip=np.asarray([spline(SKULL,q) for q in x[0]]).T
    alt=bottom+(top-bottom)*(.5+.5*np.cos(TAU*v))
    mask=ramp(.336,.364,x+.007*(g-.5)-.051*(y-.067))
    jitter=.00091*(h-.5)+.00053*grain+.00171*(g-.5)
    skew=.00151*np.sin(133*x+282*y)+.00176*np.sin(231*x-113*y)
    edge,tone=borders(x+jitter+skew,y+.00123*(h-.5)+.0017*(f-.5)+.5*skew,
                      PLATES+[(.471,-.011),(.437,-.011),(.341,-.013),
                              (.451,.083),(.456,.103),(.476,.075)],.017)
    tinge=.53*f+.31*g+.16*h
    clay=paint((.009,.008,.008),(.176,.059,.021),ramp(.372,.879,tone+.22*tinge))
    clay=paint(clay,(.006,.005,.004),ramp(.027,.078,y))
    clay=paint(clay,(.389,.179,.059),ramp(.646,.851,.43*h+.39*g+.18*f+.18*grain))
    enamel=paint((.744,.682,.498),(.389,.283,.159),tinge*.51)
    relief=ramp(.00034,.00214,edge+jitter*.43)
    dark=paint(enamel,clay,relief)
    dark=paint(dark,enamel,ramp(.127,.169,y)*.73)
    gap=alt-lip-.001+jitter
    chin=paint((.414,.339,.208),(.796,.732,.574),tinge)
    chin*=1.-.214*(1.-relief[:,:,None])
    face=paint(chin,dark,ramp(-.005,.002,gap))
    # A blunt cutting ridge wraps around the end of the snout below
    # the paired nasal openings. Paler worn keratin at the cutting edge.
    end=.439+.037*ramp(-.012,.012,alt)+.022*ramp(.01,.04,alt)
    beak=ramp(-.001,.002,x-end+jitter)*ramp(-.001,.0003,gap)
    brush=.57*g+.29*h+.14*grain+.141*np.sin(2161*x+97*y+.958*h)
    ink=paint((.007,.006,.005),(.074,.045,.028),brush)
    amber=paint((.215,.117,.046),(.536,.311,.106),brush)
    tip=ramp(.479,.511,x+.01*(g-.5))+.72*ramp(.016,.0001,gap+.005*(g-.5))
    ochre=paint(ink,amber,np.minimum(1.,tip))
    ochre=paint(ochre,enamel,ramp(.006,.0009,gap+.0025*grain))
    face=paint(face,enamel,ramp(-.004,.0001,x-end+jitter)*ramp(-.005,-.001,gap))
    face=paint(face,ochre,beak)
    crease=ramp(.00169,.0004,np.abs(alt-lip))*ramp(.396,.443,x)
    face=paint(face,(.011,.008,.004),crease)
    face=paint(face,(.682,.576,.362),ramp(.497,.509,x+.004*(g-.5))*.36)
    iris=np.hypot((x-.454)/.022,(alt-.032+(x-.454)*.381)/.017)
    lids=ramp(1.298,.91,iris+.104*(g-.5))
    stria=np.sin(33.*np.arctan2(alt-.032,x-.454)+3.78*iris+2*g)
    spots=ramp(.58,.891,h+.264*grain)*ramp(.819,1.25,iris)
    eyes=paint((.227,.153,.067),(.894,.769,.539),.381*f+.476*g+.195*h+.143*stria)
    eyes=paint(eyes,(.014,.007,.003),spots)
    face=paint(face,eyes,lids)
    # The neck is creased rather than armoured. Fold spacing varies with
    # position on the throat. Small spots collect in the flexible tissue.
    angle=v*TAU
    fold=27.6*u+.967*np.sin(angle*2)+1.41*g+.282*h+.059*grain
    ripple=.5+.5*np.sin(TAU*fold)
    b=34*u+.56*g+.19*np.sin(TAU*v*4)
    c=54*v+.47*np.floor(b)+.256*f+.36*h
    spots=np.hypot(b%1.-.5,c%1.-.5)
    darks=ramp(.382,.151,spots+.066*grain)*ramp(.137,.542,tinge)*ramp(.137,.046,y)
    neck=paint((.317,.184,.07),(.893,.817,.608),ramp(.188,.61,tinge+.114*grain))
    neck=paint(neck,(.019,.009,.007),darks)
    neck*=1.-.472*ripple[:,:,None]**4
    scales=mask*(1.-beak)*ramp(-.014,.0,gap)*(1.-lids)
    color=paint(neck,face,mask)
    height=.092*relief*scales-(.121*ripple**3+.06*spots)*(1.-mask)-.14*crease
    return color,height


def fins(u,v,f,g,h,grain):
    # The root is flexible and pebbled. Long plates protect the leading
    # edge, decreasing in size towards the trailing and distal margins.
    x=u+.0052*(g-.5)+.003*(h-.5)+.0018*grain
    y=np.minimum(v,1.-v)+.0021*(h-.5)
    seeds=[]
    rng=np.random.default_rng(17)
    for row,a in enumerate([.014,.067,.112,.153,.185,.221,.251,.281,.313,.368]):
        count=[8,9,10,12,15,17,21,21,17,12][row]
        for j in range(count+1):
            seeds.append(((j+(.41 if row%2 else .12)+rng.uniform(-.233,.233))/count,
                          a+rng.uniform(-.011,.011)))
    gap,tone=borders(x,y,seeds,.05)
    skin=paint((.588,.53,.31),(.831,.737,.511),g)
    amber=ramp(.27,1.19,.35*tone+.47*g+.26*f+.072*h+.36*ramp(.19,.03,y))
    plate=paint((.011,.012,.01),(.335,.139,.036),amber**2)
    shade=.67*f+.28*g+.05*grain
    scales=ramp(.0006,.0046,gap+.0014*grain)
    claw=paint(skin,plate,scales)
    base=paint((.085,.046,.017),(.718,.59,.321),ramp(.216,.771,shade))
    crease=.5+.5*np.cos(149*u+5*g+7*np.sin(TAU*v)+2*h)
    base*=1.-.641*crease[:,:,None]**3
    mask=ramp(.117,.33,x+.107*(g-.5))*ramp(.324,.268,y+.037*(h-.5))
    color=paint(base,claw,mask)
    color=paint(color,skin,ramp(.255,.313,y)*.874)
    relief=.185*scales*mask-.137*crease*(1.-mask)
    return color,relief


def integument(lod,face):
    n=((768,384,192) if face else (640,320,160))[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    f,g,h,k,d=[field(n,q,q+111) for q in (11,42,128,222,n)]
    grain=.74*(d-.5)+.26*(k-.5)
    c,relief=(head if face else fins)(u,v,f,g,h,grain)
    c*=(.91+.13*h+.054*k+.492*grain)[:,:,None]
    bump=np.round(normal_map(relief+.033*h+.048*grain,n/439)*32)/32
    rgb=np.round(np.sqrt(np.maximum(0.,c))*64)**2/4096
    i=4 if face else 6
    return surface('m51' if face else 'm52',image('t0'+str(i),rgb,False),.012,.493,
                   image('t0'+str(i+1),bump),.879)
