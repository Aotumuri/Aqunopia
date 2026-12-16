import { clamp, lerp, mix, offset, PI, smooth, TAU, tint, vec, type Color, type Vec } from '../core/math.ts'
import { bodies, type FishKey } from '../life/species.ts'
import { Mat, Mesh } from './mesh.ts'
import { oval, pipe } from './shapes.ts'
import { idol } from './idol.ts'
import { basslet } from './basslet.ts'
import { lagoon } from './lagoon.ts'
import { jack } from './jack.ts'
import { silverfish } from './shoal.ts'
import { blend, pattern } from './scales.ts'

const ink: Color = [.012,.024,.044]
const ivory: Color = [.973,.986,.946]
type Shape = (v: number, angle: number) => Vec

function profile(key: FishKey): Shape {
  const {height,width} = bodies[key]
  const broad = key==='tang'
  const whale = key==='whale'
  const shark = key==='shark'
  return (v,a) => {
    const grown = smooth(0,.64,v)
    const head = Math.sqrt(Math.max(.00001,1-((v-.6)/.401)**2))
    let radius = v<.6 ? .16+.84*grown : head
    if (broad) radius *= .89+.11*Math.sin(PI*v)
    if (whale) radius = .09 + .93*Math.sin(v*PI*.696)**1.44 * Math.sqrt(smooth(1,.86,v))
    if (shark) radius = .112 + .932*Math.sin(v*PI*.756)**1.12 * Math.sqrt(smooth(1,.79,v))
    const dorsal = Math.cos(a)
    const depth = radius*height
    const snout = broad ? .081*smooth(.76,1,v)*(1-dorsal*.4) : 0
    const x = -.295+.765*v+snout
    const spine = .015*Math.sin(v*PI*1.6) - (broad?.035:0)*v*v
    const y = depth*dorsal*(dorsal<0?.92:1) + spine + (whale?.035*v:0)
    return vec(x,y,Math.sin(a)*radius*width)
  }
}

function eyes(mesh: Mesh, key: FishKey, at: Shape, lod: number) {
  const large = key==='whale'||key==='shark'||key==='barracuda'
  const radius = (large?.013:key==='lantern'?.049:.033)
  const v = key==='whale'?.796:key==='shark'?.86:.837
  for (const sign of [-1,1]) {
    const p = at(v,1.26*sign)
    const iris: Color = key==='shark' ? [.37,.42,.41] : [.945,.74,.302]
    const sides = lod ? 5 : 10
    if (!lod) oval(mesh,p,vec(radius*1.09,radius*1.08,radius*.37),iris,Mat.eye,sides)
    oval(mesh,offset(p,0,0,.26*radius*sign),vec(radius*.81,radius*.85,radius*.38),ink,Mat.eye,sides)
    if (!lod) oval(mesh,offset(p,radius*.33,radius*.36,radius*.59*sign),
      vec(radius*.196,radius*.17,radius*.09),ivory,Mat.eye,6)
  }
}

function fins(mesh: Mesh, key: FishKey, at: Shape, lod: number) {
  const {fin,height:h} = bodies[key]
  const shark = key==='shark'
  const fins = shark || key==='whale' ? [] : [1,-1]
  if (shark) {
    mesh.patch(9,4,(u,v) => {
      const edge = Math.sin(PI*u)**.54
      const x = -.098 + .167*u - .034*v
      return vec(x-.056*v*edge,.036+.046*u+.153*edge*v*(.32+.9*u),.003*Math.sin(PI*u))
    },(u,v)=>v>.86 && u>.39 ? ink : fin,Mat.fin)
    for (const y of [-1,1])
      mesh.patch(6,2,(u,v) => vec(-.213+.088*u-.03*v,(.024+.044*Math.sin(u*PI)*v)*y,0),fin,Mat.fin)
  }
  if (key==='whale')
    mesh.patch(6,2,(u,v)=>vec(-.112+.11*u-.049*v,.044+.043*u+.049*v*Math.sin(u*PI),0),fin,Mat.fin)
  for (const side of fins) {
    const p = at(.28,side===1?0:PI), q = at(.72,side===1?0:PI)
    const amplitude = key==='tang'?.084:side===1 ? .052 : .042
    if (key!=='whale') mesh.patch([15,7,3][lod],lod?1:3,(u,v) => {
      const stem = lerp(p,q,u)
      const bow = Math.sin(u*PI)**.72
      const delta = amplitude*bow*v
      return offset(stem,-.107*bow*v,side*(delta+.037*bow),0)
    },(_u,v)=>shark&&v>.91 ? ink : blend(key==='tang' && side<0?ivory:fin,ivory,v*.22), Mat.fin)
  }
  if (lod===2) return
  for(const side of [-1,1]){
    const root = at(.659,side*1.87)
    const span = shark ? .224 : key==='whale'?.207:.102
    mesh.patch(lod?4:8,3,(u,v) => {
      const length = ((key==='whale'?.25:.125)+.067*Math.sin(u*PI))*v
      return offset(root,.08*(u-.5)-length,-h*.23*v+.05*v*u,side*(span*v*Math.sin(.1+u*(PI-.2))**.6))
    },(_u,v)=>tint(fin,1.11-.32*v),Mat.fin,{bend:(_u,v)=>v})
  }
}

function caudal(mesh: Mesh, key: FishKey, at: Shape, lod: number) {
  const {fin,height,fork} = bodies[key]
  const whale = key==='whale', shark = key==='shark'
  const radius = whale ? .18 : clamp(height*1.23,.097,.18)
  const base = at(.035,0)
  mesh.patch([18,9,5][lod],lod===0?4:2,(u,v)=>{
    const s = (u-.5)*2
    const upper = s>0&&shark ? 1.28 : 1
    const spread = s*radius*upper
    const reach = (.205-fork*.117*(1-Math.abs(s))+.022*Math.cos(s*3))*upper
    const x = base.x-v*reach+(shark?-.043:.012)*v*s**8
    const y = spread*mix(.1,1,v)+.015*v
    const z = .023*Math.sin(4*v)*s*v
    return whale ? vec(x,z,y) : vec(x,y,z)
  },(u,v) => {
    if (key==='tang') return v<.18 ? fin : v>.65 || Math.abs(u-.5)>.44 ? ink : ivory
    if (shark && (u<.05 || u>.94) && v>.77) return ink
    return blend(fin,ivory,.068*v+.052*Math.cos(77*u))
  },whale?Mat.fluke:Mat.fin)
}

function accents(mesh: Mesh, key: FishKey, at: Shape) {
  const mouth = at(.947,1.92)
  const tip = at(.999,PI)
  for (const sign of [-1,1]) {
    const lip = vec(mouth.x,mouth.y,sign*mouth.z)
    pipe(mesh,[lip,offset(lerp(lip,tip,.56),0,-.002,.003*sign),tip],
      [.001,.0027,.0008],ink,Mat.skin,4)
    const slits = key==='shark' ? 5 : 1
    for (let i=0;i<slits;i++) {
      const path = []
      for (let j=0;j<6;j++) {
        const u = j/5
        const p = at(.75-i*.021-.036*Math.sin(PI*u),(.88+1.47*u)*sign)
        path.push(offset(p,0,0,.001*sign))
      }
      pipe(mesh,path,[.0003,.0016,.0024,.0024,.0016,.0004],tint(bodies[key].back,.75),Mat.skin,4)
    }
    if (key==='lantern') for(let i=0;i<10;i++)
      oval(mesh,at(.2+i*.055,sign*2),vec(.009,.007,.005),[.23,.99,1],Mat.pearl,6)
  }
}

export function fish(key: FishKey, lod: number) {
  if(key==='anthias') return basslet(lod)
  if(key==='jack') return jack(lod)
  if(key==='wrasse'||key==='chromis') return lagoon(lod,key)
  if(key==='silver') return silverfish(lod)
  if(key==='butterfly') return idol(lod)
  const mesh = new Mesh(), at = profile(key)
  const skin = key==='tang'?3:key==='clown'?5:1
  // Light values above one select pigment profiles independent of geometric detail.
  mesh.patch([20,11,6][lod],[26,12,7][lod],(u,v)=>at(v,u*TAU),
    (u,v)=>pattern(key,u,v),key==='whale'?Mat.fluke:Mat.skin,{wrap:true,light:()=>skin})
  fins(mesh,key,at,lod)
  caudal(mesh,key,at,lod)
  if (lod<2) eyes(mesh,key,at,lod)
  if (!lod) accents(mesh,key,at)
  return mesh.finish()
}

export const swimmers = Object.fromEntries((Object.keys(bodies) as FishKey[]).map(key =>
  [key,(lod: number) => fish(key,lod)]))
