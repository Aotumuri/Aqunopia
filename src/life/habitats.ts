import { clamp, dist2, offset, smooth, TAU, vec, type Vec } from '../core/math.ts'
import { cell, random } from '../core/random.ts'
import { habitat } from '../world/ocean.ts'
import { free, type WaterSpace } from '../world/solids.ts'
import { deepEnough } from './clearance.ts'
import { species, type SpeciesKey } from './species.ts'

export interface Nest {
  key: string
  p: Vec
  kind: SpeciesKey
  count: number
  heading: number
  spread: number
  phase: number
}
export interface Stock { [id:string]: number }

export const RANGE = 52
export const MAX_LIFE = 350
const choose = (n: number, ...keys: SpeciesKey[]) => keys[Math.floor(keys.length*n)]

// The first channel shelters several overlapping ranges, not a moving camera entourage.
function nursery(seed: number): Nest[] {
  const rng = random(cell(seed,0,0,881))
  const out: Nest[] = []
  function group(kind: SpeciesKey,x:number,y:number,z:number,heading:number,count:number,spread:number) {
    out.push({kind,p:vec(x,y,z),heading,count,spread,key:'r'+out.length,phase:rng()*TAU})
  }
  group('anthias',-1.48,-5.41,-4.73,1.32,21,1.31)
  group('butterfly',1.71,-6.17,-4.2,-1.58,4,.84)
  group('tang',2.8,-4.91,-7.1,-1.73,6,1.5)
  group('chromis',-2.7,-3.41,-13,1.18,37,3.1)
  group('wrasse',-.13,-7.59,-7.16,-1.38,4,1.3)
  group('turtle',3.3,-4.2,-10.6,-1.61,1,.1)
  group('ray',-3.74,-3.1,-23.1,1.29,1,.2)
  group('jack',9,-3.87,-29.6,-1.57,18,4.8)
  return out
}

// Preserve the placement draws of the generation-one food webs, including
// the extra elevation draw for animals searching along the bottom.
function niche(seed: number,p: Vec,floor: number,choice: number): SpeciesKey {
  const h = habitat(seed,p.x,p.z,p.y)
  if (p.y < -110) {
    if (choice<.078 && p.y < -280 && p.y-floor>44) return 'veil'
    return choose(choice,'shark','lantern','jelly','lantern','jelly')
  }
  if (p.y-floor>37) {
    if (choice<.085) return 'whale'
    return choose(choice,'ray','shark','barracuda','jack','jack','chromis','jelly')
  }
  if (h.cold>.62 || h.forest>.4) return choose(choice,'jelly','jack','wrasse','shark','ray','chromis')
  return choose(choice,'anthias','tang','wrasse','chromis','turtle','butterfly','clown',
    'jack','butterfly','tang','ray','anthias','clown','barracuda')
}

// Select on the actual depth after vertical placement. Coastal dispersal
// allows some overlap at the warmer edge of the shelf.
function acclimate(seed:number,p:Vec,draft:SpeciesKey,choice:number,abundance:number,floor:number):SpeciesKey {
  if(draft==='veil' || draft==='whale' || draft==='jelly' || draft==='lantern') return draft
  const h=habitat(seed,p.x,p.z,p.y)
  if(draft==='shark' && h.temperature<7 && p.y< -6.4 && abundance>.95-.117*h.food) return 'sleeper'
  if(p.y < -110) return choice<.14?'lantern':'jelly'
  // The reef stock slots may also be drawn above a deep drop-off.
  // Only nearby, lit coastal ground supports the two site-faithful
  // swimmers. Preserve the draw order and stock address of every cell.
  if(draft==='chromis'||draft==='wrasse') {
    const shallow=draft==='chromis'?20:12
    if(p.y< -shallow || h.temperature<18 || p.y-floor>10 || p.y-floor<1 || h.reef<.39) {
      if(h.temperature<14) return h.stress<.13 && p.y< -76?'lantern':'silver'
      const gradient=(abundance-.56)/.44
      if(gradient<.318) return 'jelly'
      if(p.y-floor>18 && gradient<.419) return 'ray'
      return gradient>.798?'silver':'jack'
    }
  }
  if(h.temperature>9.5+3*choice) return draft
  if(p.y < -82 && h.stress<.13) return 'lantern'
  return choice>.86?'jelly':'silver'
}

// An offshore school hunts above a productive, broken canopy. Choose
// a margin on the bottom, then check temperature at swimming depth.
// This uses a separate stream and an unused shallow-water stock slot.
// Select the site before any visibility or obstacle query.
function forestEdge(seed:number,i:number,k:number,space:WaterSpace,eye:Vec):Nest|undefined {
  const rng=random(cell(seed,i,k,1127))
  let best=0,home:Vec|undefined,food=0
  for(let j=0;j<6;j++){
    const x=(i+.1+.8*rng())*RANGE,z=(k+.1+.8*rng())*RANGE
    const floor=space.floor(x,z)
    if(floor> -14 || floor< -43) continue
    const h=habitat(seed,x,z,floor)
    if(h.forest<=.31) continue
    const margin=1-smooth(.48,.913,h.forest)
    const light=1-smooth(24,43,-floor)
    const score=margin*light*(.47+.53*h.rock)*h.food
    if(score<=best) continue
    best=score
    home=vec(x,floor,z)
    food=h.food
  }
  if(!home || best<.066) return
  const {x,z}=home
  const y=home.y*(.233+.19*rng())
  const p=vec(x,y,z)
  if(dist2(p,eye)>95**2 || (x-eye.x)**2+(z-eye.z)**2>92**2) return
  if(habitat(seed,x,z,y).temperature<13 || !free(space,p,1.2)) return
  const count=6+Math.round(food*6)+Math.floor(4*rng())
  return {kind:'jack',key:[i,-1,k,4].join('.'),p,count,heading:rng()*TAU,
    phase:rng()*TAU,spread:2.16+.143*count}
}

// Sample solid, sunlit shelves independently of the old volume draws.
// A cell may hold one group in this slot. Keep the central channel free.
function fringing(seed:number,i:number,k:number,space:WaterSpace,eye:Vec):Nest|undefined {
  const rng=random(cell(seed,i,k,1279))
  let best=.273,home:Vec|undefined
  for(let j=0;j<5;j++) {
    const x=(i+.082+.836*rng())*RANGE,z=(k+.082+.836*rng())*RANGE
    if(x*x+z*z<25*25) continue
    const floor=space.floor(x,z)
    if(floor< -21 || floor> -3.72) continue
    const h=habitat(seed,x,z,floor)
    const score=h.reef*(.18+.82*h.rock)*(.56+.44*h.food)
    if(score>best && h.temperature>=18 && h.reef>.43) {
      best=score
      home=vec(x,floor,z)
    }
  }
  if(!home) return
  const {x,z}=home
  const wrasse=home.y>=-12.8 && rng()<.541
  const p=vec(x,home.y+(wrasse?1.05:1.67),z)
  if(dist2(p,eye)>95**2 || (x-eye.x)**2+(z-eye.z)**2>92**2) return
  return {kind:wrasse?'wrasse':'chromis',key:[i,-1,k,5].join('.'),p,
    count:wrasse?3+Math.floor(rng()*4):12+Math.floor(22*best),heading:rng()*TAU,
    phase:rng()*TAU,spread:wrasse?1.62:.883}
}

export function ranges(seed: number,space: WaterSpace, eye: Vec): Nest[] {
  const a = Math.floor(eye.x/RANGE), b = Math.floor(eye.y/RANGE), c = Math.floor(eye.z/RANGE)
  const groups = dist2(eye,vec())<130**2 ? nursery(seed) : []
  for(let i=a-2;i<=a+2;i++) for(let k=c-2;k<=c+2;k++) {
    for(let j=b-2;j<=Math.min(0,b+2);j++) {
      if(j===-1) {
        const shoal=forestEdge(seed,i,k,space,eye)
        if(shoal) groups.push(shoal)
        const reef=fringing(seed,i,k,space,eye)
        if(reef) groups.push(reef)
      }
      const rng = random(cell(seed,i,k,527+j))
      const num = j===-1 ? 4 : 2
      for(let m=0;m<num;m++){
        const x = (i+rng())*RANGE, z = (k+rng())*RANGE
        if (j===-1 && Math.hypot(x,z)<22) continue
        const floor = space.floor(x,z)
        const lo = Math.max(floor+1.3,j*RANGE), hi = Math.min(-1.3,(j+1)*RANGE)
        if (lo>=hi) continue
        const p = vec(x,lo+(hi-lo)*rng(),z)
        if (p.y-floor>68 && rng()<.58) continue
        const choice=rng(),draft=niche(seed,p,floor,choice)
        if (species[draft].manner==='graze') p.y = clamp(floor+1.43+rng()*4,lo,hi)
        // Visibility and local obstacles must not change the random draws
        // of the following cohort. Saved losses address a fixed cell slot.
        const heading=rng()*TAU,phase=rng()*TAU,abundance=.56+rng()*.44
        if ((x-eye.x)**2+(z-eye.z)**2>92**2 || dist2(p,eye)>95**2) continue
        const kind=acclimate(seed,p,draft,choice,abundance,floor),typ=species[kind]
        const count=Math.ceil(typ.group*abundance)
        if (typ.size>4 && !free(space,p,2)) continue
        groups.push({kind,p,key:[i,j,k,m].join('.'),heading,phase,count,
          spread:1.2+typ.size*1.4+typ.group*.049})
      }
    }
  }
  return groups.sort((a,b)=>dist2(a.p,eye)-dist2(b.p,eye) || a.key.localeCompare(b.key))
}

export function radius(kind: SpeciesKey,size: number) {
  if(kind==='anthias' || kind==='chromis') return size*.537
  if(kind==='wrasse') return size*.441
  return Math.min(1.92, Math.max(.082,size*(kind==='ray'?.52:kind==='jelly'?.408:kind==='turtle'?.397:.28)))
}

// An extended snout or tail needs extra room during a bank. Keep the
// spacing used for shoaling and observing independent of hard contact.
export function turningRadius(kind: SpeciesKey,size: number) {
  if(kind==='anthias' || kind==='chromis' || kind==='wrasse') return .609*size
  if(kind==='sleeper') return .539*size
  if(kind==='jelly') return 1.013*size
  if(kind==='butterfly') return 1.03*size
  if(kind==='turtle') return .684*size
  if(kind==='tang' || kind==='silver' || kind==='jack') return .59*size
  return radius(kind,size)
}

// Suspended filaments extend far below the bell. Keep survey and camera
// positions on the animal itself, and sweep the lower center of the whole.
export function envelope(p:Vec,kind:SpeciesKey,size:number) {
  return kind==='jelly'?offset(p,0,-.394*size,0):p
}

export function initialPoint(n: Nest, id: number, space: WaterSpace, size: number,
  reserved?:readonly {p:Vec,size:number}[]) {
  const rng = random(id)
  for(let tries=0;tries<6;tries++) {
    const scale = n.spread*Math.sqrt(rng()), a = rng()*TAU
    const p = offset(n.p,Math.cos(a)*scale,(rng()-.5)*scale*.94,Math.sin(a)*scale)
    if(reserved?.some(a=>dist2(a.p,p)<(.44*(size+a.size))**2)) continue
    if(n.kind==='veil' && !deepEnough(space,p,size)) continue
    if(free(space,envelope(p,n.kind,size),turningRadius(n.kind,size)+.045)) return p
  }
  return undefined
}
