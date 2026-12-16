"""Folded calcifying mantle with a continuous polar map over the crown."""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

import numpy as np
from form import Form, TAU, begin, export
from finish import field, image, normal_map, surface


def folds(n):
    # A soft band-pass selects the spacing of neighbouring walls. Iterating
    # with saturation removes isolated high peaks and lengthens the folds.
    seed=np.random.default_rng(897).standard_normal((n,n))
    freq=np.fft.fftfreq(n)*n
    filt=np.exp(-.5*((np.hypot(freq[:,None],freq[None,:])-55)/8.3)**2)
    u=seed
    for _ in range(24):
        wave=np.fft.ifft2(np.fft.fft2(u)*filt).real
        u=np.tanh(1.24*wave/wave.std())
    return wave/wave.std()


def tissue(wave,lod):
    n=len(wave)
    x,y=np.meshgrid(np.arange(n),np.arange(n))
    a,b,c,d=[field(n,i,241+i) for i in (7,47,94,n)]
    gy,gx=np.gradient(wave)
    # Short transverse septa follow the local tangent to a winding ridge.
    noise=np.zeros((n,n))
    weight=np.zeros_like(noise)
    for j in range(14):
        q=j*math.pi/14
        u,v=math.cos(q),math.sin(q)
        agree=(gx*v-gy*u)**2/(.023+gx*gx+gy*gy)
        s=agree**14
        noise+=s*np.cos(TAU*161*(x*u+y*v)/n+b*1.17)
        weight+=s
    rib=noise/(weight+.3)
    crown=.5+.5*np.tanh(1.32*(wave+.23))
    lip=np.exp(-4.9*(wave-.36)**2)
    trough=np.clip(-wave-.62,0,1)
    height=.364*crown+.167*b+.106*d+.171*lip+.202*rib*lip+.089*rib
    bright=(.73+.32*c+.128*d+.18*lip+.228*rib)
    tint=np.stack([.161+.167*crown+.112*lip+.172*a,
                   .193+.206*crown+.12*lip+.202*a,
                   .069+.111*crown+.074*lip+.128*a],axis=2)*bright[:,:,None]
    tint*=1.-.445*trough[:,:,None]
    normals=normal_map(height,1.24)
    def reduce(rgb):
        r=1<<lod
        return rgb.reshape(n//r,r,n//r,r,3).mean(axis=(1,3))
    return surface('m0'+str(lod),image('t1'+str(lod),reduce(tint),False),0,.673,
                   image('t2'+str(lod),reduce(normals)),.89)


def dome(lod,wave):
    g=Form()
    sides=(184,78,36)[lod]
    rows=(94,38,16)[lod]
    uv=[]
    last=None
    def point(t,j):
        angle=-TAU*j/sides
        u,v=math.sin(angle),math.cos(angle)
        x,z=.5+u*t*.482,.5+v*t*.482
        uv.append((x,z))
        r=math.sin(2.384*t)
        h=math.cos(2.384*t)
        n=len(wave)
        detail=.0059*math.tanh(wave[int(z*n),int(x*n)]) if not lod else 0
        growth=.39+.057*math.sin(5.1*r*u-1.234)*math.cos(5.8*r*v+h*2.4)
        growth+=.029*math.sin(9.21*r*v+5*h)+.017*math.sin(15*u*r+9*v*r+9*h)
        width=(growth+detail)*r
        return u*width,.19+h*(growth*.81+detail),v*width*.937
    for j in range(rows+1):
        t=max(.002,j/rows)
        loop=g.points(point(t,i) for i in range(sides))
        if last is None:
            g.face(tuple(reversed(loop)),0,True)
        else:
            g.stitch(last,loop,0)
        last=loop
    g.face(last,0)
    return g,uv


def build(folder,wave,lod):
    begin()
    g,uv=dome(lod,wave)
    obj=g.object('g01',[tissue(wave,lod)],uv_scale=None)
    mesh=obj.data
    layer=mesh.uv_layers.new(name='uv')
    values=np.array([uv[loop.vertex_index] for loop in mesh.loops],dtype='f')
    layer.data.foreach_set('uv',values.ravel())
    obj.modifiers.new(name='tri',type='TRIANGULATE')
    mesh.update()
    if mesh.validate():
        raise RuntimeError('Broken mantle')
    export(folder/('labyrinth-'+str(lod)+'.glb'))
    print('LOD',lod,'triangles',len(mesh.loops)-2*len(mesh.polygons),flush=True)


def distant(path,wave,n):
    """Two bits per sample preserve the course of the grooves in projection."""
    import base64
    if n<=0 or n%4 or n>len(wave):
        raise ValueError('Use a positive multiple of four within the source field')
    t=(np.arange(n)+.5)*len(wave)/n
    a=wave[t.astype(int)[:,None],t.astype(int)]
    q=np.searchsorted([-.66,.07,.63],a).astype(np.uint8).ravel()
    data=q[0::4]+4*q[1::4]+16*q[2::4]+64*q[3::4]
    encoded=base64.b64encode(data.tobytes()).decode('ascii')
    lines=['// From art/labyrinth.py. Four polar field samples in each byte.',
           'export const side='+str(n), 'export const folds=']
    for i in range(0,len(encoded),96):
        lines.append("  '"+encoded[i:i+96]+"'"+('+' if i+96<len(encoded) else ''))
    path.write_text('\n'.join(lines)+'\n',encoding='ascii')


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    wave=folds(512)
    if len(args)==3 and args[1]=='distant':
        distant(Path(args[0]),wave,int(args[2]))
    else:
        for lod in range(3):
            build(Path(args[0]),wave,lod)
