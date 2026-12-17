import { add, cross, madd, offset, scale, TAU, tint, unit, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { pipe, polar } from './shapes.ts'

// Thin amber perisarc below a pink feeding head. The lower whorl fans
// outward, the finer oral whorl curves up around the opening. Reserve the
// full radial count for the distance at which the filaments separate.
function crown(m:Mesh,p:Vec,d:Vec,r:number,seed:number,lod:number) {
  const rng=random(seed)
  const x=unit(cross(d,vec(0,0,1))),z=cross(x,d)
  const aim=(a:number)=>madd(scale(x,Math.sin(a)),z,Math.cos(a))
  const at=(h:number)=>madd(p,d,r*h)
  const flesh:Color=[.892,.164+.12*rng(),.143+.105*rng()]
  const sides=lod?5:10
  pipe(m,[at(-.23),p,at(.24),at(.47),at(.68),at(.72)],
    [.102*r,.302*r,.231*r,.113*r,.158*r,.038*r],flesh,Mat.hydroid,sides)
  if(lod===2) return
  const peach:Color=[.938,.581,.439]
  for(let i=0;i<24;i++) {
    const a=TAU*(i+.289*rng())/24
    const dir=aim(a),l=.83+.379*rng(),h=rng()*.751-.61
    if(lod && i%3) continue
    const tip=madd(at(h),dir,r*l)
    const start=madd(at(.031),dir,r*.104)
    const pigment=tint(peach,.839+.237*Math.sin(a*7))
    if(lod) pipe(m,[start,madd(at(.19),dir,.648*r),tip],
      [.077*r,.051*r,.011*r],pigment,Mat.hydroid,3)
    else pipe(m,[start,madd(at(.163),dir,.42*r),madd(at(.133+h*.32),dir,.82*l*r),tip],
      [.059*r,.043*r,.032*r,.009*r],pigment,Mat.hydroid,4)
  }
  if(lod) return
  for(let i=0;i<39;i++) {
    const a=TAU*(i+.43*rng())/39,tip=aim(a+.17*rng()),dir=aim(a)
    const width=r*(.214+.246*rng())
    pipe(m,[madd(at(.58),dir,.092*r),madd(at(.747),dir,width*.73),
      madd(at(.84+.228*rng()),tip,width)],[.029*r,.024*r,.008*r],
    [.934,.497,.37],Mat.hydroid,3)
  }
  for(let i=0;i<7;i++) {
    const a=TAU*(i+.31*rng())/7,dir=aim(a)
    const bead=madd(at(.065+.19*rng()),dir,r*.401)
    pipe(m,[at(.28),bead,madd(bead,dir,.14*r)],
      [.04*r,.127*r,.012*r],[.802,.111,.083],Mat.hydroid,5)
  }
}

export function hydroids(lod:number) {
  const m=new Mesh(),rng=random(1122)
  for(let i=0;i<13;i++) {
    const angle=i*2.4+.52*rng()
    const root=polar(angle,.008*Math.sqrt(i),-.029)
    const sweep=polar(angle+.338,.014+.023*rng())
    const height=.078+.089*rng()
    const tip=offset(add(root,sweep),.012,height,.007)
    const normal=unit(offset(sweep,.033,height,.01))
    const mid=offset(madd(root,sweep,.29),.003,height*.54,-.002)
    const shoulder=madd(tip,normal,-.008),lip=.0047+.0036*rng()
    const color:Color=[.735,.483+.122*rng(),.156+.074*rng()]
    if(lod===2 && i%2) continue
    const scale=lod===2?1.62:lod?1.23:1
    pipe(m,[root,mid,shoulder,tip],[.00127*scale,.00091*scale,.00103*scale,.00121*scale],
      color,Mat.hydroid,lod?4:7)
    crown(m,tip,normal,lip,3107+i,lod)
  }
  return m.finish()
}
