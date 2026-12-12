"""Tileable PBR inputs baked in Blender. All channels come from original fields."""
import bpy
import numpy as np


def field(n, side, seed):
    values = np.random.default_rng(seed).random((side, side), dtype=np.float32)
    t = np.arange(n)*side/n
    a = t.astype(np.int32)
    b = (a+1)%side
    f = t-a
    u = (f*f*(3.-2.*f)).astype(np.float32)
    horiz = values[:, a]*(1-u)+values[:, b]*u
    return horiz[a]*(1-u[:, None])+horiz[b]*u[:, None]


def normal_map(height, gain):
    def diff(ax):
        return (np.roll(height, 1, axis=ax)-np.roll(height, -1, axis=ax))*gain
    n = np.stack([diff(1), diff(0), np.ones_like(height)], axis=2)
    return .5 + .5*n/np.maximum(np.linalg.norm(n, axis=2, keepdims=True), .0001)


def image(name, rgb, linear=True):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if linear else 'sRGB'
    channels = np.ones((h,w,4), dtype='f')
    channels[:, :, :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(channels.ravel())
    img.update()
    img.pack()
    return img


def texture(tree, img, x=-600, y=0):
    node=tree.nodes.new('ShaderNodeTexImage')
    node.image=img
    node.location=(x,y)
    return node.outputs['Color']


def surface(name, color, metal, rough, normals=None, strength=.7, packed=None, glow=None):
    m = bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    p=tree.nodes.get('Principled BSDF')
    if isinstance(color,bpy.types.Image):
        tree.links.new(texture(tree,color,-730,375), p.inputs['Base Color'])
    else:
        p.inputs['Base Color'].default_value=(*color, 1.)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if normals:
        bump=tree.nodes.new('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value=strength
        tree.links.new(texture(tree,normals,-730,-220), bump.inputs['Color'])
        tree.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    if packed:
        split=tree.nodes.new('ShaderNodeSeparateColor')
        tree.links.new(texture(tree,packed),split.inputs['Color'])
        tree.links.new(split.outputs['Green'],p.inputs['Roughness'])
        tree.links.new(split.outputs['Blue'],p.inputs['Metallic'])
    if glow:
        p.inputs['Emission Color'].default_value=(*glow, 1.)
        p.inputs['Emission Strength'].default_value=1.
    return m


def weather(n, seed=41):
    low=field(n, 6, seed)
    mid=field(n, 17, seed+1)
    fine=field(n, 58, seed+2)
    grain=field(n, n//2, seed+3)
    pits=np.clip((.44*mid+.26*fine+.3*grain-.64)*7.,0.,1.)
    crust=np.clip((.59*low+.22*mid+.15*fine+.12*grain-.671)*8.2,0.,1.)
    x=np.arange(n,dtype='f')[None,:]
    y=np.arange(n,dtype='f')[:,None]
    score=np.zeros_like(low)
    for i in range(4):
        coord=(x*(13+i*5)+y*(5+i*2))/n + mid*.026
        score+=np.clip((np.cos(coord*6.283185)-.978)*30.,0.,1.)*np.clip(fine+mid-1.11,0.,1.)
    height=.033*grain+.061*fine+.17*mid+.27*crust-.22*pits-.14*score
    normal=image('t00',normal_map(height,1.4))
    rough=.255+.23*fine+.051*grain+.36*crust-.14*score
    metal=.89-.69*crust-.21*pits
    packed=image('t01',np.stack([np.ones_like(rough),rough,metal],axis=2))
    return normal,packed,crust,grain,pits
