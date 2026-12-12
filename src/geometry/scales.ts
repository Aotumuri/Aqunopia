import { clamp, mix, smooth, TAU, type Color } from '../core/math.ts'
import { bodies, type FishKey } from '../life/species.ts'

const ink: Color = [.026,.046,.068]

export function blend(a: Color,b: Color,f: number): Color {
  const k = clamp(f)
  return [mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k)]
}

// v runs from the caudal peduncle to the mouth, y from belly to back.
export function pattern(key: FishKey,u: number,v: number): Color {
  const y = Math.cos(u*TAU)
  const {back,flank,belly} = bodies[key]
  let c = y>0 ? blend(flank,back,y*y) : blend(flank,belly,-y)
  switch(key) {
    case 'tang':
      c=blend([.135,.342,.672],[.285,.633,.937],smooth(1,-.52,y))
      c=blend(c,[.681,.895,.957],smooth(-.43,-.99,y))
      return blend(c,[1,.72,.115],smooth(.153,.061,v+.116*y))
    case 'jack':
      if (Math.abs(y-.11)<.114) return [.955,.852,.431]
      break
    case 'barracuda':
      if (Math.sin(v*79+y*2)>.51 && y>-.14) return blend(c,ink,.42)
      break
    case 'shark':
      return blend(belly,blend(flank,back,y+.1),smooth(-.45,-.12,y+Math.cos(7*v)*.14))
    case 'whale':
      if (y<-.33 && v>.46) return blend(c,belly,.31+.26*Math.sin(u*TAU*42))
      break
    case 'anthias':
      if (v>.72 && y<.28 && y>-.06) return [1,.419,.255]
      break
  }
  return c
}
