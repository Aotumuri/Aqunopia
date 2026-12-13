"""Bronze lateral stripe, guanine plates, flushed cheeks and sensory pits."""
import numpy as np
from finish import field, image, normal_map, surface
from livery import paint, ramp, TAU


def iridescence(x,y,noise):
    broad,middle,fine,sand=noise
    # The yellow line through the orbit and the pore-bearing lateral line
    # are different features. Follow the pectoral base with the latter.
    arch=.263*np.exp(-((x-.623)*9)**2)
    line=y-arch-.033+.039*middle+.018*fine
    crown=ramp(.81,.98,x)
    snout=ramp(.94,1.,x)
    grade=y-.051+.168*crown+.138*middle+.064*fine+.041*broad
    mantle=paint((.119,.213,.149),(.014,.072,.099),ramp(.09,.86,grade))
    mantle=paint(mantle,(.026,.125,.154),ramp(.5,.91,grade)*(.56+.51*middle))
    pale=paint((.421,.488,.471),(.696,.734,.689),ramp(-.06,-.81,y))
    skin=paint(pale,mantle,ramp(-.17,.272,grade))
    bronze=y-.053-.153*ramp(.433,.843,x)+.039*middle+.018*fine+.022*broad
    spread=.096+.093*ramp(.51,.016,x)
    band=np.exp(-1.27*(bronze/spread)**2)
    ore=paint((.799,.527,.046),(.455,.322,.047),ramp(.041,.599,x))
    skin=paint(skin,ore,band*(1.-.147*ramp(.18,.6,x)-.22*crown+.41*middle))
    skin=paint(skin,(.574,.441,.156),ramp(.191,.004,x)*ramp(.96,.39,abs(y))*.59)
    cover=ramp(.67,.742,x)*ramp(.97,.78,x)
    blush=ramp(.047,-.689,y+.21*middle)*(.64-.56*middle+.27*fine)
    skin=paint(skin,(.491,.416,.392),.71*cover*blush)
    skin=paint(skin,(.293,.504,.512),cover*ramp(.49,.16,abs(y))*
               ramp(-.26,.401,fine+.71*middle)*.62)
    skin=paint(skin,(.447,.389,.289),snout*.52)
    pit=np.exp(-((x-.659)*23)**2-((y+.085)*4.8)**2)
    skin*=1.-.631*pit[:,:,None]
    # The dorsal chromatophores break up the otherwise uniform blue.
    pepper=ramp(.168,.418,fine+.54*sand)*ramp(-.22,.41,grade)
    skin=paint(skin,(.008,.013,.022),.783*pepper)
    return skin,line


def plates(lod):
    n=(1024,512,256)[lod]
    h=n*3//4
    v,x=np.mgrid[0:h,0:n].astype('f')/np.array([h,n],dtype='f')[:,None,None]
    y=np.cos(TAU*v)
    noise=[field(n,i,736+i)[:h,:]-.5 for i in (8,38,161,n)]
    broad,middle,fine,sand=noise
    grain=.53*sand+.3*fine+.17*middle
    skin,line=iridescence(x,y,noise)
    # Alternating short scale rows lose relief as they approach the
    # operculum. Low relief chevrons underneath follow the muscle blocks.
    radius=np.sqrt(.00163+line*line)
    strain=x+.0029*middle+.0017*fine
    segment=TAU*(strain-.029*radius+.027*radius**3+.021*x*x)*43.
    fibers=(np.sin(segment)-.37*np.cos(2*segment))*(.88+.73*broad+.39*middle)
    rows=84*v+.644*np.sin(10*x)*np.sin(TAU*v)+.304*middle+.112*fine
    along=136*strain+.5*np.floor(rows)+2.1*y*y-.25*np.cos(segment)
    dx,dy=along%1-.5,rows%1-.5
    curve=dx+.91*dy**2
    lip=np.exp(-125*(curve-.271)**2)
    rim=np.exp(-63*(curve-.145)**2)
    body=ramp(.023,.162,x)*ramp(.74,.613,x)*ramp(.986,.61,abs(y))
    pores=np.exp(-1337*line**2)*ramp(.29,.738,np.cos(576*x))*body
    path=np.exp(-566*line**2)*body
    sheen=.296*grain+.127*middle+.056*broad-.327*pores-.219*path
    skin*=(1.+sheen+body*(.022*fibers+.066*rim-.089*lip))[:,:,None]
    relief=.029*grain+.027*middle+.026*broad-.049*pores-.024*path
    relief+=body*(.083*(.48*dx+.61*rim-.57*lip)+.0064*fibers)
    normal=np.round(normal_map(relief,n/514)*128.)/128.
    pigment=np.round(np.sqrt(np.maximum(0,skin))*127)**2/16129
    return surface('m43',image('t00',pigment,False),.391,.324,image('t01',normal),.724)
