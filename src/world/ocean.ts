import { clamp, mix, smooth, TAU, vec } from '../core/math.ts'
import { hashSeed, noise } from '../core/random.ts'

export const GENERATION = 1
export const OFFICIAL = 'Aqunopia'
export const TILE = 32
export const DAY = 36 * 60
export const MAX_COORD = 2 ** 38
// A sighting can be beyond the travel limit by the length of a look ray.
export const SIGHT_RANGE = 52
export type Bed = (x: number, z: number) => number
export type Contour = (x: number, z: number, y: number) => number
export const climates = ['lagoon','garden','forest','sands','ridge','blue','shelf','trench','ice','vents','bloom'] as const
export type Climate = typeof climates[number]

export function seedKey(seed: string) { return hashSeed('aq/' + GENERATION + '/' + seed) }
export function seaLevel(time: number) { return .75 * (1 - Math.exp(-time / 2.8e6)) }
export function sky(time: number) {
  const phase = TAU * (time / DAY + .145)
  const sun = Math.sin(phase)
  return {
    phase, sun,
    daylight: .065 + smooth(-.23, .36, sun) * .935,
    warm: 1 - smooth(.02,.43, Math.abs(sun)),
  }
}

const hump = (x: number, z: number, w: number, d: number) => Math.exp(-((x/w) ** 2 + (z/d) ** 2))

export function runnel(s:number,x:number,z:number) {
  return x-(Math.sin(z*.16+.5)*2.4+noise(s+45,x,z,19)*1.8)
}

// A drowned saddle. The winding pale runnel is framed by two irregular shoulders.
function nursery(s: number, x: number, z: number) {
  const run = runnel(s,x,z)
  let y = -9.6 + 1.45 * noise(s + 1,x,z,13) + 2 * noise(s + 3,x,z,28)
  y -= (1 - smooth(1, 6, Math.abs(run))) * (1.9 + smooth(4,32,-z) * 4)
  y += 4.8 * hump(x + 7.6,z + 7.8,5.3,6.5) + 4.3 * hump(x - 9,z + 11,5.5,8.4)
  y += 5.1 * hump(x + 15,z + 27,7.8,11) + 3 * hump(x - 18,z + 34,7,8)
  return y + noise(s + 5,x,z,4.3) * 1.22 + noise(s + 6,x,z,1.7) * .34
}

// Independent layers have different wavelengths. Soft reefs reappear on offshore
// banks, while broad deep basins have few features for hundreds of metres.
function relief(s: number, x: number, z: number) {
  const wx = x + 122 * noise(s + 10,x,z,510)
  const wz = z + 89 * noise(s + 11,x,z,385)
  const shelf = noise(s + 12,wx,wz,1050) * .72 + noise(s + 13,x,z,391) * .28
  const rift = 1 - smooth(.013, .16, Math.abs(noise(s + 14,wx,wz,480)))
  const line = smooth(-.45,.45,noise(s + 15,x,z,930))
  const water = smooth(-.48,.38,shelf)
  const channel = smooth(.2,.85,noise(s + 16,x,z,180))
  const slope = smooth(.16,.64,water) * (1-smooth(.65,.995,water))
  const rock = Math.abs(noise(s + 17,wx,wz,103)) + .25 * noise(s + 18,x,z,34)
  const h = -14 - 575 * water ** 2 - 560 * rift ** 2 * line - 42 * channel
    + 114 * slope * (.7 - rock) + noise(s + 20,x,z,61) * (10 + 24 * slope)
  return h + noise(s + 27,x,z,18) * 5.6 + noise(s + 29,x,z,5.6) * 1.6
    + noise(s + 31,x,z,1.7) * .28
}

export function naturalBed(s: number): Bed {
  return (x, z) => {
    const radius = Math.hypot(x,z)
    let y: number
    if (radius < 275) {
      const home = nursery(s,x,z)
      if (radius < 47) y = home
      else {
        // The eastern lee retains a shelf. West of the crest the plate drops away.
        const shelf = -26 + noise(s + 46,x,z,38) * 17 + noise(s + 47,x,z,12) * 4
        const shelfY = mix(shelf,relief(s,x,z),smooth(68,235, radius - .13 * x))
        y = mix(home,shelfY,smooth(47,96,radius))
      }
    } else y = relief(s,x,z)
    return y < -33 ? y : -3.1 - Math.log1p(Math.exp(-3.1 - y))
  }
}

export function oceanBed(s: number, contour?: Contour): Bed {
  const base = naturalBed(s)
  return contour ? (x,z) => contour(x,z,base(x,z)) : base
}

export function surfaceCold(s:number,x:number,z:number) {
  return smooth(.17,.8,noise(s+41,x,z,350))*smooth(28,130,Math.hypot(x,z))
}

export function thermalField(s:number,x:number,z:number,depth:number) {
  return smooth(.23,.8,noise(s+42,x,z,165))*smooth(80,310,depth)
}

export function hardGround(s:number,x:number,z:number) {
  return smooth(-.6,.45,noise(s+43,x,z,23)-noise(s+44,x,z,8)*.21)
}

export function habitat(s: number, x: number, z: number, y: number) {
  const depth = Math.max(0,-y)
  const home = 1 - smooth(28,130, Math.hypot(x,z))
  const cold = surfaceCold(s,x,z)
  const heat = thermalField(s,x,z,depth)
  const rock = hardGround(s,x,z)
  const food = smooth(-.5,.52,noise(s + 48,x,z,119))
  const light = Math.exp(-depth * .015)
  const canopyPotential = smooth(.035,.6,food) * smooth(9,26,depth) * (1-smooth(58,91,depth)) *
    (1 - cold * .6) * (1-home)
  const reef = light * (1 - .9 * cold) * (1 - canopyPotential) * (1 - heat)
  // A chilled lens spreads over the upper shelf. It loses strength
  // below the sill and never overrides a hot discharge.
  const shelf=smooth(.293,.66,cold)*(1-smooth(49,89,depth))*(1-smooth(0,.28,heat))
  const ambient=mix(3.1,26.4 - 20 * cold,Math.exp(-depth * .009)) + heat * 13
  const temperature = mix(ambient,-1.915-.00071*depth,shelf)
  const stress=smooth(7,-1.69,temperature)
  const forest=canopyPotential*(1-stress)
  const silt = clamp(.16 + food * .36 + heat * .34 + cold * .08 - home * .17)
  return { cold, heat, rock, food, light, forest, canopyPotential, stress, reef, temperature, silt }
}

export type Habitat = ReturnType<typeof habitat>

export function climate(h: Habitat, y: number, floor: number): Climate {
  if (y - floor > 64 && y > -235) return 'blue'
  if (h.heat > .46 && y - floor < 48) return 'vents'
  if (h.cold > .65 && h.temperature<-.87) return 'ice'
  if (y < -140 && h.food > .7 && y - floor < 48) return 'bloom'
  if (y < -480) return 'trench'
  if (y < -100) return 'shelf'
  if (h.forest > .36) return 'forest'
  if (floor > -17 && y > -9) return 'lagoon'
  if (h.reef > .56 && h.rock > .16) return 'garden'
  if (h.rock > .52) return 'ridge'
  return 'sands'
}

// Octaves shared by the drift and the suspended matter.
export const circulation = {
  bearing: { key:72, pitch:140 },
  speed: { key:77, pitch:80 },
  turn:.008,
}

export function current(s: number, x: number, z: number, y: number, time: number) {
  const { bearing, speed: rate } = circulation
  const theta = noise(s + bearing.key,x,z,bearing.pitch) * 3.6 + time * circulation.turn
  const speed = .07 + .13 * (1 + noise(s + rate.key,x,z,rate.pitch)) + .08 * Math.sin(time * .24 + y * .2)
  return vec(Math.cos(theta) * speed, .034 * Math.cos(x * .23 + z * .12 + time * .22), Math.sin(theta) * speed)
}
