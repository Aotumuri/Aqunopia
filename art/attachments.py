"""Retain only material carried by a connected group of intersecting shells."""
from mathutils.bvhtree import BVHTree


def shells(g):
    roots=list(range(len(g.verts)))
    def root(v):
        while v!=roots[v]:
            roots[v]=roots[roots[v]]
            v=roots[v]
        return v
    for face in g.polys:
        a=root(face[0])
        for i in face[1:]:
            roots[root(i)]=a
    groups={}
    for j,f in enumerate(g.polys):
        groups.setdefault(root(f[0]),[]).append(j)
    return list(groups.values())


class Shell:
    def __init__(self,g,indices):
        self.indices=indices
        mapping={}
        faces=[tuple(mapping.setdefault(i,len(mapping)) for i in g.polys[j]) for j in indices]
        verts=[g.verts[i] for i in mapping]
        self.span=[(min(k),max(k)) for k in zip(*verts)]
        self.tree=BVHTree.FromPolygons(verts,faces)

    def contacts(self,other):
        for (lo,hi),(a,b) in zip(self.span,other.span):
            if lo>b or hi<a: return False
        return bool(self.tree.overlap(other.tree))


def attached(g):
    """The first shell is the load-bearing root. Drop hidden interiors too."""
    root,*others=[Shell(g,f) for f in shells(g)]
    count=len(others)+1
    active=[root]
    keep=set()
    while active and others:
        current=active.pop()
        keep.update(current.indices)
        separate=[]
        for shell in others:
            if current.contacts(shell):
                active.append(shell)
            else:
                separate.append(shell)
        others=separate
    if not others: return
    print('Detached',len(others),'of',count,'components,',len(g.polys)-len(keep),'faces')
    indices=sorted(keep)
    mapping={}
    g.polys=[tuple(mapping.setdefault(i,len(mapping)) for i in g.polys[j]) for j in indices]
    for key in ['slots','smooth']:
        setattr(g,key,[getattr(g,key)[j] for j in indices])
    for key in ['verts','weights','tint','uv']:
        setattr(g,key,[getattr(g,key)[i] for i in mapping])
