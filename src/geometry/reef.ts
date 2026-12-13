import { add, lerp, mix, offset, PI, scale, TAU, tint, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { scrolls } from './scrolls.ts'
import { thickets } from './thicket.ts'
import { Mat, Mesh } from './mesh.ts'
import { oval, pipe, polar } from './shapes.ts'

function distantBranches(fan: boolean, color: Color, seed: number) {
  const mesh = new Mesh(), rnd = random(seed)
  for(let j=0;j<(fan?5:7);j++) {
    const angle = fan ? (j-2)*.4 : rnd()*.74
    const bearing = fan ? PI/2 : j*2.4
    const end = polar(bearing,Math.sin(angle)*.86,(.6+.27*rnd())*Math.cos(angle))
    const width = fan ? .024 : .059
    const side = fan ? PI/2 : bearing+PI/2
    mesh.patch(1,2,(u,v)=>add(scale(end,v),polar(side,(u-.5)*width*(2.8-v*2.6))),
      (_u,v)=>tint(color,.8+.37*v),Mat.coral)
    for(const k of [-1,1]) {
      const root = scale(end,.34+.22*rnd())
      const tip = add(scale(end,.88),polar(side,k*(.1+.15*rnd()),.082))
      mesh.patch(1,1,(u,v)=>add(lerp(root,tip,v),polar(side,(u-.5)*width*(1.7-1.48*v))),
        color,Mat.coral)
    }
  }
  return mesh.finish()
}

// Growth axes fork upward. Tips are paler and nodes thicken where branches join.
function staghorn(lod: number, fan: boolean, color: Color, seed: number) {
  // At less than a finger's width on screen, preserve branching silhouettes
  // with two-sided tapered ribbons instead of tiny subpixel cylinders.
  if(lod===2) return distantBranches(fan,color,seed)
  const mesh = new Mesh(), rnd = random(seed)
  const tip: Color = fan ? [1,.47,.36] : [1,.82,.63]
  const sides = [5,4,3][lod]
  function grow(at: Vec, a: number, len: number, r: number, k: number, theta: number) {
    const lean = fan ? Math.sin(a) : .73*Math.sin(a)
    const dir = fan ? vec(lean,Math.max(.05,Math.cos(a)),(rnd()-.5)*.32)
      : polar(theta,lean,Math.cos(a))
    const end = add(at,scale(dir,len))
    const mid = offset(lerp(at,end,.57),(rnd()-.5)*len*.2,0,(rnd()-.5)*len*.18)
    const fade = Math.min(1,Math.max(0,at.y)*1.02)
    const bark: Color = [mix(color[0],tip[0],fade),mix(color[1],tip[1],fade),mix(color[2],tip[2],fade)]
    if (k <= (fan ? 5 : 3)-lod) {
      const last = k === (fan ? 5 : 3)-lod
      const top = last ? lerp(at,end,1+lod*.58) : end
      if (!lod && last) pipe(mesh,[at,mid,lerp(mid,top,.87),top],[r*1.1,r*.82,r*.63,r*.15],
        bark,Mat.coral,sides,{light:(_u,v)=>.84+.28*v})
      else if (!lod) pipe(mesh,[at,mid,top],[r*1.19,r,r*.71],bark,Mat.coral,sides)
      else pipe(mesh,[at,top],[r*1.32,last?.003:r*.8],bark,Mat.coral,sides)
    }
    if (k === (fan?5:3)) return
    const branches = fan || k > 1 ? 2 : 3
    for(let j=0;j<branches;j++) {
      const spread = (j ? 1 : -1)*(.2+rnd()*.51)
      const next = fan ? a*.78+spread : .13+rnd()*.94
      grow(lerp(at,end,.72+rnd()*.28),next,len*(.64+rnd()*.27),r*.69,k+1,theta+TAU*j/branches+rnd()*.61)
    }
  }
  if(fan) {
    for(const a of [-.92,-.23,.54,1.2]) grow(vec(),a,.29,.024,0,0)
  } else {
    for(let i=0; i<6; i++) grow(polar(i*2.4,.07,-.06),rnd()*.95,.31,.048,0,i*2.4)
  }
  return mesh.finish()
}

// Overlapping scalloped plates grow outward, with a thin white lip and a shaded underside.
function plates(lod: number, color: Color, seed: number) {
  const mesh = new Mesh(), rnd = random(seed)
  for(let i=0; i<7; i+=lod+1) {
    const a = i*2.399, size = .29+rnd()*.27
    const center = polar(a,.3*(1-i/8),i*.076)
    const phase = rnd()*TAU
    const base = tint(color,.79+rnd()*.28)
    mesh.patch([32,14,7][lod],[8,4,2][lod],(u,v) => {
      const angle = u*TAU
      const k = v < .5 ? v*2 : 2-v*2
      const r = (.035+.965*k)*size*(1+.096*Math.sin(angle*5+phase)+.037*Math.cos(angle*13))
      const ridge = .042*Math.sin(angle*6+phase)*k*k
      const h = k*k*.096 + Math.sin(angle+a)*k*.073 + ridge + (v>.5 ? -.053 : 0)
      return add(center,polar(angle,r,h))
    },(_u,v) => v===.5 ? [1,.88,.68] : tint(base,v>.5?.56:1),Mat.coral,
    {wrap:true,light:(_u,v)=>.67+.31*Math.sin(PI*v)})
  }
  return mesh.finish()
}

function sponge(lod: number) {
  const mesh = new Mesh(), rnd = random(92)
  for(let i=0; i<(lod===2?3:6); i++) {
    const c = polar(i*2.4,.051+rnd()*.082), r = .035+rnd()*.033
    const h = .213+rnd()*.299
    const p: [number,number][] = [[r*.68,-.09],[r,.08],[r*1.02,h*.54],[r*.88,h*.9],
      [r,h*.964],[r*.86,h],[r*.67,h*.97],[r*.61,h*.85],[.001,h*.38]]
    const rings=lod===2 ? [p[0],p[2],p[5],p[7],p[8]] : p
    mesh.patch([18,10,6][lod],rings.length-1,(u,v)=>{
      const [width,y]=rings[Math.round(v*(rings.length-1))]
      const a=u*TAU
      const d=1+.112*Math.sin(a*3+y*7)+.051*Math.cos(a*7+i)
      const lean=scale(c,y*1.73)
      const lift=y+.032*Math.sin(a*2+i)*y+.096*Math.cos(a-i)*y
      return add(add(c,lean),polar(a,width*d,lift))
    },(u,v)=>v>.49 && v<.73 ? [1,.719,.356] : tint([.791,.413,.154],.73+.21*Math.sin(11*u+i)+.37*v),
      Mat.coral,{wrap:true,light:(_u,v)=>v>.77 ? .25 : .66+.53*v})
  }
  return mesh.finish()
}

function lobe(lod: number) {
  const mesh = new Mesh()
  const rnd = random(74)
  for (let i=0;i<9;i+=lod+1) {
    const r = .13+rnd()*.22
    const p = polar(i*2.4,i*.044,.31-i*.032)
    oval(mesh,p,vec(r,r*1.16,r),tint([.64,.73,.42],.8+rnd()*.32),Mat.shell,[13,7,4][lod])
  }
  return mesh.finish()
}

export const reefs = {
  ...thickets,
  ...scrolls,
  antler: (lod: number) => staghorn(lod,false,[.92,.32,.21],790),
  ember: (lod: number) => staghorn(lod,false,[1,.145,.063],1552),
  violet: (lod: number) => staghorn(lod,false,[.49,.28,.79],601),
  fan: (lod: number) => staghorn(lod,true,[.86,.046,.19],304),
  gold: (lod: number) => plates(lod,[.97,.55,.146],19),
  indigo: (lod: number) => plates(lod,[.46,.37,.73],897),
  peony: (lod: number) => plates(lod,[.855,.19,.32],38),
  sponge, lobe,
}
