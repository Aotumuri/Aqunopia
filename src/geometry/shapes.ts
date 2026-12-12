import { add, cross, dist2, dot, lerp, madd, offset, PI, sub, TAU, unit, UP, vec, type Vec, type Color } from '../core/math.ts'
import { Mesh, type PatchOptions } from './mesh.ts'

export function oval(mesh: Mesh, center: Vec, r: Vec, color: Color, mat: number, sides = 12,
  opts: PatchOptions = {}) {
  mesh.patch(sides,Math.ceil(sides * .6),(u,v) => {
    const a = u*TAU, b = (v-.5)*(PI-.004), d = Math.cos(b)
    return offset(center, r.x*Math.cos(a)*d, r.y*Math.sin(b), -r.z*Math.sin(a)*d)
  }, color, mat, { wrap:true, ...opts })
}

export function pipe(mesh: Mesh, points: Vec[], widths: number[], color: Color, mat: number,
  sides = 8, opts: PatchOptions = {}) {
  const frames: [Vec,Vec][] = []
  let last = UP
  for (let i = 0; i < points.length; i++) {
    // A cap and its rim share a centre. Skip coincident stations so a
    // zero tangent cannot collapse the entire sweep onto its axis.
    let left = Math.max(i-1,0), right = Math.min(i+1,points.length-1)
    while (left > 0 && !dist2(points[left],points[i])) left--
    while (right+1 < points.length && !dist2(points[right],points[i])) right++
    const origin = dist2(points[right],points[left]) ? points[left] : points[i]
    const tangent = unit(sub(points[right],origin))
    if (!dot(tangent,tangent)) return
    if (Math.abs(dot(tangent,last)) > (i ? .9999 : .93))
      last = Math.abs(tangent.y) > .93 ? vec(1,0,0) : UP
    const b = unit(cross(tangent,last))
    last = unit(cross(b,tangent))
    frames.push([last,b])
  }
  mesh.patch(sides,points.length-1,(u,v) => {
    const k = Math.round(v * (points.length-1))
    const [a,b] = frames[k]
    const r = widths[k], t = u*TAU
    return madd(madd(points[k],a,r*Math.cos(t)),b,r*Math.sin(t))
  },color,mat,{wrap:true,...opts})
}

export function bevel(mesh: Mesh, a: Vec, b: Vec, r: number, color: Color, mat: number,
  sides = 8, end = r) {
  pipe(mesh, [a,a,lerp(a,b,.07),lerp(a,b,.93),b,b],
    [.0001,r*.86,r,end,end*.86,.0001],color,mat,sides)
}

export const polar = (a: number, r: number, y = 0) => vec(Math.sin(a)*r,y,Math.cos(a)*r)

export function lathe(mesh: Mesh, center: Vec, profile: [number,number][], color: Color, mat: number,
  sides = 24, start = 0, sweep = TAU, opts: PatchOptions = {}) {
  mesh.patch(sides, profile.length-1,(u,v) => {
    const [radius,height] = profile[Math.round(v*(profile.length-1))]
    return add(center,polar(start+u*sweep,radius,height))
  },color,mat,{ wrap: sweep === TAU,...opts })
}

export function band(mesh: Mesh, center: Vec, r: number, width: number, height: number,
  color: Color, mat: number, sides = 48, start = 0, sweep = TAU) {
  const b = Math.min(width,height)*.19
  lathe(mesh,center,[[r-width,0],[r-b,0],[r,b],[r,height-b],[r-b,height],[r-width,height],
    [r-width,b],[r-width,0]], color,mat,sides,start,sweep)
}
