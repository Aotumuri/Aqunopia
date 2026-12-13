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


def write(file):
    lines=['// Generated from Blender skeletons by art/shoots.py.',
           '// Hinge and tip are in centimetres, branch radius in millimetres.']
    for key,axes,n in [('fork',thicket(4982),36),('table',table(2608),56),('domes',mound(3218),36)]:
        lines.append('export const '+key+'=[')
        rows=sample(axes,n)
        for i in range(0,len(rows),4):
            lines.append('  '+','.join(str(x) for row in rows[i:i+4] for x in row)+',')
        lines.append(']')
    Path(file).write_text('\n'.join(lines)+'\n', encoding='utf8')


if __name__=='__main__':
    write(Path(__file__).resolve().parents[1]/'src/geometry/shoots.ts')
