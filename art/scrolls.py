"""Growth axes shared by the fused foliose coral and its distant proxy."""
from math import tau
from pathlib import Path
from random import Random


def layout(seed=611):
    rng=Random(seed)
    for i in range(10):
        angle=2.39996*i+rng.uniform(-.22,.22)
        width=rng.uniform(.277,.395)*(1.-i*.039)
        height=i*.038+rng.uniform(-.009,.021)
        wrinkles=[rng.random()*tau for _ in range(5)]
        yield (angle,width,height,*wrinkles,rng.uniform(.06,.42),rng.uniform(.19,.46),
               rng.uniform(.32,.59),rng.uniform(.57,.86))


if __name__=='__main__':
    path=Path(__file__).resolve().parents[1]/'src/geometry/scroll-stations.ts'
    rows=['  ['+','.join(str(round(v*1000)) for v in row)+'],' for row in layout()]
    path.write_text('// Growth parameters in thousandths, from art/scrolls.py.\n'
                    'export const stations=[\n'+'\n'.join(rows)+'\n]\n')
