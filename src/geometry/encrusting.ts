import { cross, madd, offset, scale, sub, TAU, tint, unit, vec, type Color, type Vec } from '../core/math.ts'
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
  const flesh:Color=[.742+.066*rng(),.164+.183*rng(),.131+.253*rng()]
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
      [.04*r,.127*r,.012*r],[.612,.102,.089],Mat.hydroid,5)
  }
}

function stalk(m:Mesh,root:Vec,reach:Vec,height:number,angle:number,lod:number,hue:number) {
  const bow=polar(angle+1.34,.0089*Math.sin(4.62*angle))
  const point=(t:number)=>{
    const bend=t*t*(1.98-.98*t)
    const p=madd(madd(root,reach,bend),bow,Math.sin(t*4.48)*t)
    return offset(p,.014*t*t,height*t,.009*t)
  }
  const tip=point(1),normal=unit(sub(tip,point(.97)))
  const tube:Color=[.506+.218*hue,.243+.194*hue,.091+.131*hue]
  const length=lod===2?3:lod?6:13
  const points=[],widths=[]
  const width=(.000741+.000378*hue)*(lod===2?1.62:lod?1.23:1)
  for(let j=0;j<=length;j++) {
    const t=j/length
    points.push(point(t))
    const ring=.079*Math.cos(2.913*j+angle)
    widths.push(width*(.925+ring+.973*(1-t)**6+.331*t**9))
  }
  pipe(m,points,widths,tube,Mat.hydroid,lod?4:7,{
    light:(_,v)=>.524+.444*v+.117*Math.sin(v*12.88+angle),
  })
  return {tip,normal}
}

export function hydroids(lod:number) {
  const m=new Mesh(),rng=random(1122)
  for(let i=0;i<13;i++) {
    const angle=i*2.4+.52*rng()
    const root=polar(angle,.0042*Math.sqrt(i),-.029)
    const sweep=polar(angle+.338+.72*Math.cos(i*4.22),.009+.028*rng())
    const height=.078+.089*rng(),lip=.00496+.0034*rng()
    const color=rng()*.715+.285*rng()
    if(lod===2 && i%2) continue
    const {tip,normal}=stalk(m,root,sweep,height,angle,lod,color)
    crown(m,tip,normal,lip,3107+i,lod)
  }
  return m.finish()
}
