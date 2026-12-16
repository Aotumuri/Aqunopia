"""Shared stations of the two foliose growth habits, in metres."""
from math import tau
from pathlib import Path
from random import Random


def layout(wide=False):
    rng=Random(1997 if wide else 611)
    u=rng.uniform
    # Angle, spread, height, tilt, curl, displacement and aspect ratio.
    # Overlapping folds share their origin with an older encrusting base.
    tiers=[
        (.11,.381,.036,.091,.167,.376,.884),
        (2.59,.367,.066,.112,.172,.361,.919),
        (4.24,.313,.098,.109,.211,.382,.774),
        (5.73,.248,.134,.107,.286,.595,.803),
        (1.55,.247,.168,.221,.249,.598,.682),
        (3.08,.285,.217,.112,.331,.432,.831),
        (4.88,.231,.229,.172,.368,.564,.813),
        (1.01,.255,.251,.149,.353,.568,.897),
        (2.51,.172,.289,.226,.364,.414,.693),
        (5.32,.241,.328,.171,.287,.335,.853),
        (.43,.182,.353,.149,.302,.449,.862),
        (3.37,.143,.372,.162,.413,.423,.817),
    ]
    if wide:
        tiers=[
            (.33,.421,.029,.074,.148,.261,.921),
            (3.62,.369,.068,.053,.141,.359,1.067),
            (5.54,.272,.046,.143,.178,.591,.783),
            (2.48,.269,.124,.112,.115,.709,.725),
            (5.02,.321,.169,.046,.109,.451,1.071),
            (1.39,.358,.206,.11,.162,.398,.924),
            (3.08,.178,.198,.137,.136,.392,1.025),
            (4.11,.244,.257,.103,.159,.572,.851),
            (.127,.229,.339,.074,.186,.281,1.011),
            (1.47,.152,.305,.164,.231,.751,.714),
            (5.34,.117,.328,.194,.229,.761,1.017),
        ]
    for angle,width,height,tilt,curl,reach,sweep in tiers:
        wrinkles=[u(0,tau) for _ in range(5)]
        yield angle,width,height,*wrinkles,tilt,curl,reach,sweep


if __name__=='__main__':
    path=Path(__file__).resolve().parents[1]/'src/geometry/scroll-stations.ts'
    lines=['// Growth parameters in thousandths, from art/scrolls.py.']
    for name in ['stations','shelves']:
        lines.append('export const '+name+'=[')
        for row in layout(name=='shelves'):
            lines.append('  ['+','.join(str(round(v*1000)) for v in row)+'],')
        lines.append(']')
    path.write_text('\n'.join(lines)+'\n')
