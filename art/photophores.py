"""Diffuse pigment, skin relief and a subcutaneous light field for a deep swimmer."""
import numpy as np
from finish import field, image, normal_map, surface, texture
from livery import paint, ramp


def islands(n,layer):
    """Jitter the centers of the paired light organs and give each a dark rim."""
    rng=np.random.default_rng(31633)
    soft=np.zeros((n,n),dtype='f')
    hard=np.zeros_like(soft)
    ring=np.zeros_like(soft)
    for side in [-1,1]:
        for row in range(5):
            for i in range([91,49,54,31,39][row]):
                f=(i+rng.random()*.76+.12)/[91,49,54,31,39][row]
                z=[.096+.814*f,.19+.619*f,.109+.623*f,.04+.307*f,.11+.798*f][row]
                q=[.15+.11*np.cos(z*8.3)+.273*z,.179+.32*f,.81-.124*np.sin(6.*f),
                   .33+.49*f,.388+.293*f][row]
                q+=rng.normal(0,.012 if row==0 else .035)
                q=min(.96,max(.036,q))
                scale=rng.uniform(.46,1.62)
                radius=(.0078-.0046*f)*scale
                y=(q*.5 if row in [0,2,3] else 1.-q*.5)*n
                x=.5*n*(1.+side*z)
                rx=max(.57,radius*n*.5)
                ry=max(.61,radius*n*.51/(1.14-.89*z))
                a=slice(max(0,int(y-ry*4)),min(n,int(y+ry*4)+1))
                b=slice(max(0,int(x-rx*4)),min(n,int(x+rx*4)+1))
                u,v=np.mgrid[a,b].astype('f')
                d=np.hypot((v-x)/rx,(u-y)/ry)+.22*layer[a,b]
                k=rng.uniform(.16,.97)*(1. if row<2 else .56)
                soft[a,b]+=k*np.exp(-d*d*.276)
                hard[a,b]+=k*ramp(1.27,.21,d)
                ring[a,b]=np.maximum(ring[a,b],np.exp(-((d-1.33)/.47)**2))
    return soft,hard,ring


def pigment(z,q,ventral,grain,cloud,wrinkle):
    d=np.abs(z)
    cap=.129+.116*np.cos(8.3*d)+.291*d+.021*grain
    lead=ramp(.084,.018,np.abs(q-cap))*ramp(.076,.269,d)
    fold=.224+.577*q+.023*grain-.088*np.cos(5.64*q)
    marking=ramp(.057,.018,np.abs(fold-d))*ramp(.075,.291,q)*ramp(.811,.513,q)
    edge=ramp(.78,.97,q+grain*.048)*ramp(.16,.49,d)
    pleat=ramp(.696,.967,wrinkle*.81+.34*grain)*ramp(.177,.427,d)
    col=paint((.009,.015,.037),(.052,.174,.203),.5+.38*grain)
    col=paint(col,(.203,.317,.311),lead*(.47+.3*grain))
    col=paint(col,(.339,.36,.42),marking*(.39+.54*cloud))
    underside=ramp(.128,.461,q)*ramp(.833,.636,d+.087*grain)
    belly=paint((.029,.078,.135),(.451,.538,.513),underside*(.833+.24*grain))
    col=np.where(ventral[:,:,None],belly,col)
    col=paint(col,(.257,.194,.243),edge*(.17+.47*cloud))
    col=paint(col,(.497,.486,.399),pleat*.189)
    return col,lead,edge


def skin(lod):
    n=(1152,576,288)[lod]
    v,u=np.mgrid[0:n,0:n].astype('f')/n
    z=2*u-1
    d=np.abs(z)
    q=2*np.minimum(v,1-v)
    a,b,c,f=[field(n,h,1693+h) for h in (13,51,211,n)]
    layer=.656*(a-.5)+.431*(b-.5)+.322*(c-.5)+.174*(f-.5)
    soft,hard,ring=islands(n,layer)
    # Fine grooves converge on a cartilage ridge behind the intake.
    ray=2*np.pi*(d*57.-q*(.45+5.77*d)+.156*layer+.11*np.sin(6*d+q*6))
    channels=ramp(.14,.431,d)*ramp(.13,.61,q)*ramp(.99,.893,d)
    crease=np.cos(ray)*channels
    relief=.067*crease+.037*np.cos(ray*2.04)*channels+.054*layer
    relief+=.049*f+.081*c+.061*b+.19*a+.301*hard-.151*ring
    # Average height before differentiation so skin pores smaller than
    # the footprint do not turn into high-contrast edge noise.
    if lod<2:
        relief=relief.reshape(n//2,2,n//2,2).mean(axis=(1,3))
    normal=normal_map(relief,len(relief)/413)
    col,track,edge=pigment(z,q,v>.5,layer,b,.5+.5*np.sin(ray*1.89))
    col*=(1.+.18*layer+.18*crease+.13*(f-.5)-.71*ring)[:,:,None]
    # Broken lateral markings along the struts. Small isolated spots
    # continue beyond the luminous field onto the nape and belly.
    tide=(q-.413+.198*np.sin(7.33*d+q*1.86)+.057*a+.096*layer)
    branch=np.sin(198.*tide+26.*d+4.*np.sin(29.*d))
    dash=ramp(.43,.087,np.abs(tide))*ramp(.041,.333,d)*ramp(.41,.73,b)
    col=paint(col,(.316,.403,.377),dash*ramp(.28,.973,branch)*.61)
    dot=ramp(.384,.234,b*.57+c*.43+.139*layer)
    pale=ramp(.71,.88,c*.536+b*.464-.163*layer)
    col=paint(col,(.003,.011,.031),dot*.833)
    col=paint(col,(.298,.337,.301),pale*.733)
    col=paint(col,(.461,.694,.633),ramp(.01,1.31,hard+.37*soft))
    # Old chafing crosses the otherwise ordered muscle field.
    for x,y,slope,w in [(-.316,.376,.73,.064),(-.334,.392,.86,.048),
                        (.628,.367,-.614,.071),(.224,.672,.293,.023)]:
        scrape=ramp(.008,.001,np.abs(q-y-slope*(z-x)+.013*layer))*ramp(w,.29*w,np.abs(z-x))
        col=paint(col,(.424,.389,.311),scrape*.67)
    glow=(.66*hard+.12*soft+.012*track+.031*dash*dot)[:,:,None]*np.array([.12,.87,.891])
    scattered=(.0014+.005*a+.011*track+.007*edge)*(.744+.478*c)
    glow+=scattered[:,:,None]*np.array([.394,.581,1.])
    glow+=ramp(.54,1.2,hard)[:,:,None]*np.array([.54,.23,.073])
    normal=np.round(normal*65)/65
    col=(np.round(np.sqrt(np.clip(col,0,1))*78)/78)**2
    coat=surface('m35',image('t35',col,False),.014,.493,image('t36',normal),.759)
    tree=coat.node_tree
    node=tree.nodes.get('Principled BSDF')
    node.inputs['Emission Strength'].default_value=1.
    tree.links.new(texture(tree,image('t37',glow,False)),node.inputs['Emission Color'])
    return coat
