"""Original pigment fields in body space and staggered, overlapping scales."""
import numpy as np
from livery import TAU, paint, ramp
from finish import field, image, normal_map, surface


def face(x,y,brow,grain):
    # Split an oblique cheek bar below the orbit. A second, shorter
    # fork reaches the top of the skull. Both lips carry colour.
    malar=x-(.281-.082*y+.029*np.cos(y*39.-.16))
    stem=ramp(.035,.015,abs(malar))*ramp(-.112,-.072,y)
    fork=ramp(.016,.008,abs(malar+.92*(y-.009)))*ramp(.067,.024,y)*ramp(-.083,-.046,y)
    bib=ramp(.02,.005,abs(x-.348+.436*y))*ramp(.001,.062,y)
    hood=ramp(.352,.382,x)*ramp(.021,.064,y+.023*np.cos(98*x))
    lip=ramp(.024,.009,abs(x-.447+.586*y))*ramp(-.041,.012,y)
    mask=np.maximum.reduce([stem,fork,bib,hood,lip,brow])
    return ramp(.138,.936,mask+.537*grain)


def wrasse(x,y,up,scale,a,b,c):
    hue=paint((.024,.381,.176),(.019,.197,.169),ramp(.264,.931,up+.17*a))
    hue=paint(hue,(.072,.443,.381),ramp(.11,-.781,up))
    hue=paint(hue,(.216,.461,.384),ramp(-.754,-.981,up+.028*b))
    pigment=(.56,.041,.174)
    # Two longitudinal fields on the plates, with a line of broken
    # commas between the upper field and the saddle on the back.
    wave=.008*np.sin(11*x+1.23)+.0037*a+.002*b+.0015*c
    upper=up-.061-.086*np.sin(6*x+.452)+.079*b+.034*c+.068*a
    lower=up+.467+.063*np.cos(10*x)+.073*b+.033*c+.049*a
    stops=ramp(.184,.093,x)*ramp(-.41,-.337,x)
    barb=.5+.5*np.cos(TAU*(scale+.181*a+.159*np.sin(5.8*up)+.291*b))
    lines=np.maximum(ramp(.128,.037,abs(upper)),ramp(.095,.043,abs(lower)))
    hook=ramp(.003,.187,upper)*ramp(.617,.292,upper)*ramp(.489,.883,barb+.677*a+.401*b)
    dorsal=ramp(.493,.711,up+.18*barb+.062*b+.053*a)
    stripe=np.maximum.reduce([lines,hook,dorsal])*stops
    hue=paint(hue,paint(pigment,(.224,.056,.166),dorsal),stripe)
    hue=paint(hue,(.065,.316,.226),ramp(.063,.143,x)*ramp(.279,.18,x)*.743)
    throat=ramp(.18,.297,x)*ramp(.047,-.061,y)
    hue=paint(hue,(.039,.342,.381),throat)
    xx=x+.012*a+.006*b+.0027*c
    stain=face(xx,y+wave,ramp(.064,.108,y+wave)*ramp(.163,.285,x),c)
    hue=paint(hue,paint((.678,.103,.172),(.243,.054,.091),ramp(.023,.123,y)),stain*ramp(.14,.207,x))
    orbit=np.exp(-838*(x-.327)**2-1280*(y-.062)**2)
    ripple=.5+.5*np.cos(314*x+1.71*np.sin(87*y)+2.1*b+1.7*a)
    throat=ramp(.203,.276,x)*ramp(.461,.332,x)*ramp(.057,-.014,y)
    spots=ramp(.29,.531,c+.269*b)*ripple*throat
    hue=paint(hue,(.099,.489,.471),.548*spots)
    hue=paint(hue,(.037,.108,.163),.576*orbit)
    # Thinner pigment along the jaw, a dark orbital recess, and
    # irregular short blue striae radiating out from the gill cover.
    fan=np.arctan2(y-.084,x-.379)
    radius=np.hypot(y-.084,x-.379)
    arc=ramp(.294,.137,radius)*ramp(.051,.116,radius)
    seam=ramp(-.11,-.048,y)*ramp(.073,.02,y)
    broken=ramp(.038,.328,c+.37*b+.12*a)
    brush=ramp(.59,.966,np.sin(41*fan-39*radius+.68*b+.52*c))
    hue=paint(hue,(.119,.497,.421),arc*brush*seam*(.107+.571*broken))
    cheek=ramp(.175,.226,x)*ramp(.454,.336,x)*ramp(.027,-.091,y)
    hue=paint(hue,(.021,.408,.381),cheek*(.209+.098*b))
    lip=ramp(.028,.006,abs(y+.041-.516*(x-.401)))*ramp(.392,.453,x)
    return paint(hue,(.122,.334,.329),lip*.66)


def initial(x,y,up,scale,a,b,c):
    # Darker, narrow transverse marks over two rows of green ovals.
    # A bifurcated line runs from the lower orbit towards the snout.
    base=paint((.329,.154,.095),(.242,.069,.071),ramp(-.289,.854,up))
    base=paint(base,(.336,.476,.32),ramp(-.242,-.904,up+.16*a))
    pigment=paint((.117,.386,.196),(.043,.206,.112),ramp(.121,.94,up+.162*b))
    row=up-.126*np.sin(5.21*x+.376)-.122*b-.051*c
    rib=TAU*(scale*.581+.164*a+.131*b+.104*np.sin(4.1*up))
    upper=((row-.336)/.39)**2+(.5-.5*np.cos(rib))*1.08
    lower=((row+.273)/.232)**2+(.5-.5*np.cos(rib-.596))*1.34
    patch=ramp(1.073,.42,np.minimum(upper,lower)+.276*b+.173*c)
    hue=paint(base,pigment,patch)
    hue=paint(hue,(.093,.287,.156),ramp(.617,.904,up+.217*b)*.83)
    xx=x+.009*a+.009*b+.003*c
    hue=paint(hue,paint((.096,.336,.226),(.071,.183,.117),ramp(-.062,.119,y)),ramp(.096,.206,xx))
    bar=abs(xx-.334+.327*y)
    fork=abs(xx-.352-.899*(y+.017))
    bib=abs(xx-.227-.031*np.sin(34*y))
    mark=np.minimum(np.minimum(bar+.148*np.maximum(.03-y,0),fork),bib)
    arch=ramp(.018,.006,mark+.004*c)*ramp(-.102,-.047,y)
    hue=paint(hue,(.47,.074,.074),arch)
    hue=paint(hue,(.238,.39,.281),ramp(.287,.463,x)*ramp(.014,-.073,y))
    return hue


def chromis(x,y,up,glint,a,b,c):
    blue=(.014,.153,.184)
    hue=paint((.027,.316,.253),blue,ramp(.13,.94,up))
    blush=ramp(.08,-.948,up+.084*b+.14*a)
    hue=paint(hue,(.534,.565,.451),blush**1.61)
    hue=paint(hue,(.037,.315,.314),ramp(-.021,-.297,x)*.788)
    hue=paint(hue,(.087,.669,.541),glint*ramp(-.71,.53,up))
    # A short blue streak from the limbus to the upper lip.
    cheek=ramp(.299,.38,x)
    path=y-.033-.12*(x-.44)+.0019*b+.0011*c
    hue=paint(hue,(.239,.298,.257),cheek*ramp(.032,-.041,y)*.618)
    hue=paint(hue,(.022,.463,.654),ramp(.007,.002,abs(path))*ramp(.413,.447,x))
    dot=(.5+.5*np.cos(x*435+a*5.+4*b+c))*(.5+.5*np.sin(382*y+b*5.77+2*a))
    hue=paint(hue,(.034,.289,.383),ramp(.265,.736,dot)*cheek*ramp(.016,-.013,y)*ramp(-.077,-.042,y)*.762)
    orbit=np.exp(-471*(x-.418)**2-592*(y-.029)**2)
    return paint(hue,(.032,.142,.21),.472*orbit)


def pigment(body,lod):
    n=((512,320,192) if body.small else (768,384,192) if body.initial else (1024,512,256))[lod]
    h=n*3//4 if body.small else n//2
    v,u=np.mgrid[:h,:n].astype('f')/np.array([h,n],dtype='f')[:,None,None]
    x=u*(body.nose-body.root)+body.root
    up=np.cos(TAU*v)
    # Use the authored meridian for markings that cross the gill cover.
    s=np.asarray([body.section(q) for q in x[0]],dtype='f').T
    y=s[3]+up*np.where(up>0,s[0]-s[3],s[3]-s[1])
    a,b,c,d=[field(n,k,1449+k)[:h]-.5 for k in (9,38,127,n)]
    grain=.092*a+.142*b+.353*c+.415*d
    # The main arc turns towards the upper back. Crowding and the
    # tilting of plates increase towards the tail.
    row=(38 if body.small else 36)*v+.946*np.sin(5.1*u+.02)*np.sin(TAU*v)+.318*b+.128*c+.11*a
    span=(29 if body.small else 35)*(u+.031*up**2-.016*up+.0073*a+.0061*b+.0026*c)
    ds=(span+.5*np.floor(row))%1.-.5
    dt=row%1.-.5
    line=ds-.881*dt**2
    edge=np.exp(-218*(line+.247)**2)
    roll=np.exp(-79*(line+.127)**2-1.63*dt**2)
    glint=np.exp(-23*(line+.048)**2-6.1*dt**2)*(.763+.574*b+.819*a+.394*c)
    layer=ramp(.981,.624,abs(up))*ramp(.032,.172,u)*ramp(.796,.621,u)
    if body.small:
        hue=chromis(x,y,up,glint*layer,a,b,c)
    else:
        hue=(initial if body.initial else wrasse)(x,y,up,span,a,b,c)
    contour=.249+.263*np.sin(u*5.15-.66)-.032*np.cos(11*u)+.024*b
    canal=np.exp(-2147*(up-contour)**2)*ramp(-.114,.866,np.cos(TAU*span))
    hue*=(1.+.241*grain+.182*a+.123*b+layer*(.172*glint+.112*roll-.285*edge-.275*canal))[:,:,None]
    # Limit the visible relief to the overlapping edge. On a wrasse the
    # little scales are buried beneath a continuous layer of mucus.
    if not body.small:
        head=ramp(.718,.862,u)
        feather=np.exp(-11*dt**2-69*(line+.07+.224*dt)**2)
        hue*=1.+(.47*layer*feather*(.46+.413*a+b+.43*c)+.296*head*grain)[:,:,None]
        tint=ramp(.172,.336,x)*ramp(.487,.362,x)
        pore=grain*.15+tint*(.037*b+.16*c)
        relief=.011*grain+.014*b+.017*c+.174*pore
        relief+=layer*(.026*roll+.026*glint-.026*edge-.035*canal+.013*ds)
    else:
        facet=np.exp(-4.1*dt**2-78*(line+.092+.241*dt)**2)
        hue=paint(hue,(.145,.782,.613),layer*facet*ramp(-.457,.518,up)*.734)
        relief=.041*grain+.021*b+.022*c+layer*(.072*facet+.033*glint-.059*edge-.055*canal+.023*ds)
    normal=np.round(normal_map(relief,n/479)*128)/128
    hue=np.round(np.sqrt(np.maximum(0.,hue))*127)**2/16129
    return surface('m73' if body.small else 'm72',image('t00',hue,False),
                   .246 if body.small else .104,.462,image('t01',normal),.813)
