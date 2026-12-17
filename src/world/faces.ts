import { clamp, cross, dist2, dot, madd, sub, unit, type Vec } from '../core/math.ts'

export interface Face {
  form:'face'
  p: Vec
  r: Vec
  q: Vec
  normal: Vec
  c: number
  s: number
}

export function facet(p:Vec,r:Vec,q:Vec): Face {
  return {form:'face',p,r,q,c:0,s:0,normal:unit(cross(sub(r,p),sub(q,p)))}
}

function edgeGap(a:Vec,b:Vec,p:Vec) {
  const ab=sub(b,a)
  const k=clamp(dot(sub(p,a),ab)/Math.max(1e-14,dot(ab,ab)))
  return dist2(madd(a,ab,k),p)
}

export function faceGap(face: Face,p:Vec,limit=2) {
  const {p:a,r:b,q:c,normal:n}=face
  const ap=sub(p,a)
  const gap=Math.abs(dot(n,ap))
  if(gap>limit) return gap
  if(dot(n,n)>.99 && dot(cross(sub(b,a),ap),n)>=0 &&
    dot(cross(sub(c,b),sub(p,b)),n)>=0 && dot(cross(sub(a,c),sub(p,c)),n)>=0) return gap
  return Math.sqrt(Math.min(edgeGap(a,b,p),edgeGap(b,c,p),edgeGap(c,a,p)))
}
