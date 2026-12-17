"""Sample the original growth axes for small and pending shelf colonies."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from acropora import thicket
from corymb import table
from digits import mound


def sample(axes,number):
    # Use farthest-point insertion to keep both peripheral and tall shoots.
    # The list remains representative at every prefix.
    left=list(axes.shoots)
    points=[]
    for _ in range(number):
        if not points:
            score=lambda item: item[1].y
        else:
            score=lambda item: min((p[1]-item[1]).length_squared for p in points)
        top=max(left,key=score)
        points.append(top)
        left.remove(top)
    return [[round(v*100) for v in (*p,*q)]+[round(r*1000)] for p,q,r in points]



def lattice(axes):
    # Recover every support and terminal tip. Width carries the distinction
    # between an old connection and a renewing branch at the growing edge.
    tips={tuple(q) for _,q,_ in axes.shoots}
    counts=0
    rows=[]
    for p,d,_,_,h,w,_ in axes.axes:
        q=p+d*h
        tip=any((q-end).length_squared<1e-11 for end in axes.tips)
        counts+=tip
        r=max(1,round(w*1000))
        rows.append([round(v*500) for v in (*p,*q)]+[-r if tip else r])
    assert counts==len(tips)
    return rows


def branching(groups,path):
    lines=['// From art/shoots.py. Coordinates in 2 mm units, radii in mm.',
           '// A negative radius marks a terminal shoot.']
    for key,axes,_ in groups:
        lines.append('export const '+key+'=[')
        rows=lattice(axes)
        for i in range(0,len(rows),4):
            lines.append('  '+','.join(str(x) for row in rows[i:i+4] for x in row)+',')
        lines.append(']')
    path.write_text('\n'.join(lines)+'\n',encoding='utf8')

def write(file):
    lines=['// Generated from Blender skeletons by art/shoots.py.',
           '// Hinge and tip are in centimetres, branch radius in millimetres.']
    groups=[('fork',thicket(4982),36),('table',table(2608),56),('domes',mound(3218),36)]
    branching(groups,Path(file).with_name('stems.ts'))
    for key,axes,n in groups:
        lines.append('export const '+key+'=[')
        rows=sample(axes,n)
        for i in range(0,len(rows),4):
            lines.append('  '+','.join(str(x) for row in rows[i:i+4] for x in row)+',')
        lines.append(']')
    Path(file).write_text('\n'.join(lines)+'\n', encoding='utf8')


if __name__=='__main__':
    write(Path(__file__).resolve().parents[1]/'src/geometry/shoots.ts')
