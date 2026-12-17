"""Massive meandroid colonies. Metres, linear pigment, polar tangent bake."""
import math
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form, TAU, begin, export
from finish import field, image, normal_map, surface
from meanders import blur, flutes, mantle, polar, polyps, sample

# Growth radii in local axes and a low-frequency orientation in radians.
SHELLS=[(.393,.333,.355,.52),(.429,.237,.369,2.31),
        (.339,.37,.392,4.734),(.382,.311,.404,1.74)]
# Seed, cycles round the colony, bandwidth, saturation steps, split lip.
WALLS=[(131,98,13,21,.117),(318,78,16,12,.48),
       (711,119,19,15,.055),(421,85,10,26,.26)]
# Coenosarc over a ridge, tissue between ridges.
TINTS=[((.246,.225,.091),(.061,.057,.021)),
       ((.196,.146,.073),(.032,.084,.064)),
       ((.183,.246,.101),(.041,.066,.034)),
       ((.243,.158,.071),(.061,.098,.053))]


def living(wave,q,index):
    n=len(wave)
    seed,degree,_,_,cleft=WALLS[index]
    a,b,c,d,e=[field(n,k,i+seed) for i,k in enumerate((7,18,66,179,n))]
    gyro=flutes(wave,seed+11,degree)
    # Recover distance across a valley from wave amplitude and local
    # slope. A pressure term preserves isolated tips near a bifurcation.
    gy,gx=np.gradient(wave)
    axis=wave/np.sqrt(wave*wave+.132+(gx*gx+gy*gy)*(.169*n/degree)**2)
    wall=.5+.5*np.tanh((axis+.07)*2.27)
    rim=np.exp(-7.7*(axis-.428)**2)
    crest=np.exp(-41.*(axis-.968)**2)
    mouth=polyps(axis,.62/degree,seed)
    # The sheltered lower lip loses living cover. Older lesions expose
    # pale limestone along a narrow, ragged margin before overgrowth.
    edge=2.019-q+.397*(a-.5)+.293*(b-.5)+.16*(c-.5)+.15*(d-.5)+.072*(e-.5)
    fleck=.869-.629*b-.282*c-.093*d-.046*e
    edge=np.minimum(edge,fleck*4)
    alive=.5+.5*np.tanh(18*edge)
    exposed=np.exp(-322*(edge+.025)**2)
    lift=wall*.78+.243*rim-cleft*crest
    ripple=gyro*(.212+.138*rim-.061*crest)+.094*e+.086*d
    height=alive*(lift+ripple-.421*mouth)+(1-alive)*(.23*lift+.49*c+.59*d+.496*e)
    # Geometry carries the silhouette and part of the broad shading.
    displacement=blur(blur((alive*.77+.23)*(lift-.54),2),1)*(.383/degree)
    displacement+=.0011*(d-.5)-.0042*(1-blur(alive,2))
    return pigment(index,(a,b,c,d,e),wall,rim,crest,gyro,mouth,alive,exposed),height,displacement


def pigment(index,fields,wall,rim,crest,gyro,mouth,alive,exposed):
    a,b,c,d,e=fields
    lip,floor=TINTS[index]
    light=(.641+.34*a+.164*b+.19*c+.093*(d-.5)+.112*(e-.5))
    light*=1+.321*gyro+.191*rim-.218*crest-.656*mouth
    channels=[]
    for i in range(3):
        shift=(.37,-.101,-.301)[i]*(b-.5)+(.5-a)*(.146,-.131,-.333)[i]
        dye=(floor[i]+(lip[i]-floor[i])*wall)*(1+shift)*light
        stain=(.078,.073,.055)[i]*(.218+.28*a+.36*b+.434*d+.491*e+.202*wall)
        chalk=stain*(1+(.348,-.211,-.074)[i]*(c-.43))+(.167,.148,.108)[i]*exposed
        channels.append(alive*dye+(1-alive)*chalk)
    return np.stack(channels,axis=2).astype('f')


def reduced(a,r):
    n=len(a)//r
    return a.reshape(n,r,n,r,3).mean(axis=(1,3)) if r>1 else a


def encoded(rgb):
    # The colour image buffer takes encoded samples. Average reflectance
    # before applying the transfer curve. Leave the normal in linear space.
    rgb=np.clip(rgb,0,1)
    return np.where(rgb<=.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)



def directors(wave,seed):
    """Across-wall slope vanishes at the ridge. Average its double angle."""
    gy,gx=np.gradient(wave)
    def filter_axis(a):
        return blur(blur(blur(a,3),2),1)
    a=filter_axis(gx*gx-gy*gy)
    b=filter_axis(2*gx*gy)
    # Points are addressed by their knot on a 152 square grid. The glTF
    # origin is top left, the authoring image starts at bottom left.
    n=152
    t=np.arange(n,dtype='f')/n
    x,y=np.meshgrid(t*len(wave)-.5,(1-t)*len(wave)-.5)
    angle=.5*np.arctan2(sample(b,x,y),sample(a,x,y))
    phase=np.random.default_rng(seed+27).random(angle.shape,dtype='f')
    return np.stack([.5-.5*np.sin(angle),.5-.5*np.cos(angle),phase],axis=2)[::-1]


def tissue(paint,height,lod,knots):
    step=(1,4,8)[lod]
    normal=normal_map(height,(1.367,1.559,1.66)[lod])
    if not lod:
        # The circular UV island leaves this corner free. Keep a guard
        # strip for bilinear samples and place the foot in a different
        # corner. Lower tiers need neither these directions nor new maps.
        normal[-152:,:152]=knots
    return surface('m84' if not lod else 'm0'+str(lod),image('t1'+str(lod),encoded(reduced(paint,step)),False),0,.631,
                   image('t2'+str(lod),reduced(normal,step)),.931)

def shape(index,t,a,relief):
    """Keep the lower part below the crest of the attachment."""
    rx,ry,rz,f=SHELLS[index]
    r,h=math.sin(2.384*t),math.cos(2.384*t)
    x,z=r*math.sin(a),r*math.cos(a)
    bump=.079*math.sin(4.7*x+f)*math.cos(5.3*z+2.28*h-f)
    bump+=.051*math.sin(6.27*z+4.86*h+f)+.021*math.sin(10.24*x-6.12*z+7.1*h+f)
    tilt=.065*math.sin(3.22*x-f)*math.cos(2.6*z+f)
    growth=1+bump+.011*math.sin(17.8*x+14.3*z-13.66*h+2*f)
    return (x*(rx*growth+relief),.157+h*(ry*(growth+tilt)+relief),z*(rz*growth+relief))


def connect(g,a,b):
    if len(a)==1:
        for j in range(len(b)):
            g.face((a[0],b[j],b[j-1]),0,True)
    elif len(a)==len(b):
        g.stitch(a,b,0)
    else:
        assert len(a)*2==len(b)
        for j in range(len(a)):
            lo,hi=a[j-1],a[j]
            x,y,z=b[2*j-2],b[2*j-1],b[2*j]
            for tri in [(lo,hi,y),(lo,y,x),(hi,z,y)]:
                g.face(tri,0,True)


def dome(index,lod,geometry):
    g=Form()
    sides=(336,88,40)[lod]
    rows=(124,34,15)[lod]
    uv=[(.5,.5)]
    last=g.points([shape(index,0,0,0)])
    n=len(geometry)
    for j in range(1,rows+1):
        t=j/rows
        count=sides
        while count%2==0 and count>=16 and count>4*math.pi*j:
            count//=2
        angle=-TAU*np.arange(count)/count
        x,z=.5+.482*t*np.sin(angle),.5+.482*t*np.cos(angle)
        d=sample(geometry,n*x-.5,n*z-.5) if not lod else np.zeros(count)
        uv.extend(zip(x,z))
        loop=g.points(shape(index,t,a,delta) for a,delta in zip(angle,d))
        connect(g,last,loop)
        last=loop
    # Close beneath the grown edge. A convex fan keeps nonplanar bases
    # from sprouting long slivers on a glancing ray from below.
    uv.append((.5,.5))
    center=g.points([(0,-.051,0)])[0]
    for j in range(len(last)):
        g.face((last[j-1],last[j],center),0)
    return g,uv,len(last)


def build(folder,index,lod,paint,height,geometry,knots):
    begin()
    g,uv,count=dome(index,lod,geometry)
    obj=g.object('g01',[tissue(paint,height,lod,knots)],uv_scale=None)
    mesh=obj.data
    layer=mesh.uv_layers.new(name='uv')
    values=np.array([uv[loop.vertex_index] for loop in mesh.loops],dtype='f')
    # Place buried faces in a corner of the polar map beyond the living
    # edge. Nothing on the underside should repeat the exposed crown.
    back=values[-3*count:]
    back[:]=.076+.127*(back-.5)
    layer.data.foreach_set('uv',values.ravel())
    obj.modifiers.new(name='tri',type='TRIANGULATE')
    mesh.update()
    if mesh.validate():
        raise RuntimeError('Broken mantle')
    export(folder/f'labyrinth{index}-{lod}.glb')
    print('LOD',index,lod,'triangles',len(mesh.loops)-2*len(mesh.polygons),flush=True)


def make(folder,index):
    wave=mantle(*WALLS[index][:4])
    polar_wave,q=polar(wave,1024)
    channels=living(polar_wave,q,index)
    knots=directors(polar_wave,WALLS[index][0])
    for lod in range(3):
        build(folder,index,lod,*channels,knots)



def distant(path,n=160):
    """Quantize four low-pass previews into one guarded single-channel atlas."""
    import base64
    import json
    side=2*n
    sheet=np.zeros((side,side),dtype=np.uint8)
    for index,(seed,degree,width,steps,_) in enumerate(WALLS):
        wave=mantle(seed,degree,width,steps)
        full,q=polar(wave,4*n)
        filtered=np.tanh(1.28*full).reshape(n,4,n,4).mean(axis=(1,3))
        a=np.searchsorted([-.39,.03,.417],filtered)
        i,j=divmod(index,2)
        sheet[i*n:i*n+n,j*n:j*n+n]=a
    p=sheet.ravel()
    data=p[0::4]+4*p[1::4]+16*p[2::4]+64*p[3::4]
    encoded=base64.b64encode(data.tobytes()).decode('ascii')
    lines=['// From art/labyrinth.py. Four polar field samples in each byte.',
           'export const side='+str(side),
           'export const shells='+json.dumps(SHELLS,separators=(',',':')),
           'export const folds=']
    for i in range(0,len(encoded),96):
        lines.append("  '"+encoded[i:i+96]+"'"+('+' if i+96<len(encoded) else ''))
    path.write_text('\n'.join(lines)+'\n',encoding='ascii')


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    if args[1:]==['distant']:
        distant(Path(args[0]))
    else:
        for key in args[1:] or range(len(SHELLS)):
            make(Path(args[0]),int(key))
