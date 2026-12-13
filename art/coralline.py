"""Tufts of jointed coralline algae growing from a weathered ledge."""
import math
import random
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from anatomy import blend
from abrade import ledge
from form import TAU, Y, Vector, basis, begin
from finish import surface
from holdfast import Base
from strata import rind


def segment(g,p,direction,side,w,c,tip):
    # Each limestone unit swells above its flexible, dark neck. Flatten
    # the long axis of the segment in the plane in which it branches.
    axis,normal=basis(direction,side)
    rings=[]
    if g.lod==0:
        levels=[(-.043,.472),(.35,1.),(.84,.846),(.983,.59),(1.,.11)] if tip else [
                (-.086,.41),(.24,.872),(.72,1.),(1.041,.53)]
    else:
        levels=[(-.078,.68),(.79,1.),(1.,.39)] if tip else [(-.081,.87),(1.05,.77)]
    for v,radius in levels:
        tint=blend(c,(.714,.641,.573),max(0.,v-.805)*3.91) if tip else c
        if v<0:
            tint=tuple(t*.651 for t in tint)
        g.layer(0,tint)
        ring=g.section(p+direction*v,axis,normal*.587,w*radius,5 if not g.lod else 4)
        if rings:
            g.stitch(rings[-1],ring,1)
        rings.append(ring)
    if tip:
        g.face(rings[-1],1)


def sprig(g,p,up,side,chord,w,pigment,seed):
    rng=random.Random(seed)
    splits=(.21,.29,.27,.23)
    fork=rng.choice([-1,1])
    outward=side.cross(up)
    lean=rng.uniform(-.17,.17)
    for i,f in enumerate(splits):
        axis=(up+side*rng.uniform(-.176,.176)+outward*lean).normalized()
        end=axis*f*chord
        c=blend((.104,.016,.033),pigment,i*.33)
        segment(g,p,end,side,w,c,i==3)
        p=p+end
        if i==3:
            break
        if i>0 or rng.random()>.614:
            amount=rng.uniform(.179,.482)
            arm=(axis+side*(fork*amount)+outward*lean).normalized()
            elbow=p+arm*(chord*.192)
            segment(g,p,elbow-p,side,.746*w,c,False)
            final=(arm+axis*.37).normalized()*rng.uniform(.147,.253)*chord
            segment(g,elbow,final,side,.729*w,pigment,True)
            if not g.lod and i==0 and seed%2:
                twig=(arm+axis*1.57).normalized()*chord*.154
                segment(g,elbow+final*.84,twig+side*fork*chord*.037,side,.525*w,pigment,True)
            if i!=0 and not g.lod and seed%4!=2:
                segment(g,elbow,final+side*fork*chord*.115,side,.689*w,c,True)
        fork=-fork
        up=axis


def carpet(g,master,bearing,x,z,seed):
    rng=random.Random(seed)
    for i in range(27):
        a=i*2.4+seed
        radius=.059*math.sqrt((i*7%27)/27.)
        out=Vector((math.cos(a),0.,-math.sin(a)))
        site=Vector((x,0,z))+out*radius
        p,normal=master.contact(site)
        if g.lod:
            p,_=bearing.contact(site)
        side=Vector((math.sin(a),0.,math.cos(a)))
        height=rng.uniform(.057,.156)*(.974-5.36*radius)
        up=(Y+normal*.563+out*(radius*13.)+side*rng.uniform(-.34,.42)).normalized()
        color=blend((.057,.004,.019),(.336,.061,.124),rng.random())
        root=p-Y*.004
        width=rng.uniform(.00169,.00323)
        if g.lod==2 or g.lod==1 and i%3:
            if g.lod==1 or not i%3:
                # The tuft's split silhouette survives at a few pixels.
                g.layer(0,tuple(.711*t for t in color))
                tip=root+up*height
                r=width*(1.034 if g.lod==1 else 2.58)
                g.face(g.points([root-side*r,root+side*r,tip+side*r*.69,tip-side*r*.71]),1)
                g.face(g.points([root-out*r,root+out*r,tip+side*.013]),1)
        else:
            sprig(g,root,up,side,height,width*(1.+.193*g.lod),color,seed+43*i)


def build(folder,lod):
    begin()
    g=Base(lod)
    stone=rind(lod)
    master,bearing=ledge(g,stone)
    for x,z,seed in [(.183,-.053,906),(.293,-.097,116),(-.23,.138,411),
                     (-.337,.053,117),(.147,.147,748)]:
        carpet(g,master,bearing,x,z,seed)
    g.publish([stone,surface('m64',(1.,1.,1.),.026,.478)],
              folder/('coralline-'+str(lod)+'.glb'),.091)


if __name__=='__main__':
    for level in range(3):
        build(Path(sys.argv[sys.argv.index('--')+1]),level)
