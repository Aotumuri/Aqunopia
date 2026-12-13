import { add, clamp, offset, PI, TAU, tint, vec, type Color, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mat, Mesh } from './mesh.ts'
import { karst } from './karst.ts'
import { encrust } from './encrusting.ts'
import { oval, pipe, polar } from './shapes.ts'

function crag(lod: number, seed: number, tall: boolean, live=false) {
  const mesh = new Mesh(), rnd = random(seed)
  const phase = rnd()*TAU
  const steps = [24,13,8][lod]
  const height = tall ? 1.13 : .69
  const rock=(u: number,v: number)=>{
    const a = u*TAU, b = (v-.5)*(PI-.01)
    const shelf = .06*Math.sin(17*b+phase+.4*Math.sin(3*a))
    const noise = .14*Math.cos(3*a+phase) + .08*Math.sin(5*a+6*b) + .043*Math.sin(a*9-b*8)
    const r = Math.pow(Math.cos(b),.81)*(1 + noise + shelf)
    return vec(Math.cos(a)*r+.1*v, Math.sin(b)*height + Math.cos(b)*noise*.33,
      -Math.sin(a)*r*(tall?.91:.84))
  }
  mesh.patch(steps,steps-2,rock,(u,v) => tint(tall ? [.42,.43,.47] : [.51,.49,.457],
    .79+.24*v+.11*Math.sin(8*TAU*u+v*13)),Mat.stone,
  {wrap:true,light:(_u,v)=>.51+.55*v})
  if(live) encrust(mesh,rock,lod)
  return mesh.finish()
}

function blades(lod: number, color: Color, count: number, seed: number) {
  const mesh = new Mesh(), rnd = random(seed)
  for (let i=0;i<count;i++) {
    const a = rnd()*TAU, root = polar(a,Math.sqrt(rnd())*.29,-.07)
    const h = .36+rnd()*.65, lean = .05 + rnd()*.41
    const width = (.017+.035*rnd())*(count>12?1:2.4)
    const c = tint(color,.72+rnd()*.48)
    if (i >= count/[1,1.8,4][lod]) continue
    mesh.patch(lod?1:2,[8,5,2][lod],(u,v) => {
      const d = width*(2*u-1)*Math.pow(1.002-v,.57)
      const center = add(root,polar(a,lean*v*v,h*v))
      return add(center,polar(a+PI/2+.46*Math.sin(5*v),d,.034*Math.sin(PI*v)))
    },(_u,v) => tint(c,.57+v*.58),Mat.leaf,{bend:(_u,v)=>v*v,light:(_u,v)=>.49+.57*v})
  }
  return mesh.finish()
}

function kelp(lod: number, seed: number) {
  const mesh = new Mesh(), rnd = random(seed)
  const stalk = (v: number) => vec(Math.sin(v*7+seed)*.026,v,Math.sin(v*11)*.015)
  const axis = Array.from({length:13},(_,i)=>stalk(i/12))
  const flex = (_u: number,v: number) => v*v
  pipe(mesh,axis,axis.map((_,i)=>.008-.00034*i),[.46,.47,.086],Mat.reed,lod?4:7,{bend:flex})
  for (let j=1;j<=26;j++) {
    const i = (j+1)/28, a = j*2.4+rnd()*.85
    const length = .15+rnd()*.19, width = .011+rnd()*.022
    const color: Color = [.31+rnd()*.18,.49+rnd()*.21,.098+rnd()*.09]
    if (lod===2 && j%2===0) continue
    const root = stalk(i)
    const leaf = (v: number) => add(root,polar(a,length*(v-.24*v*v),.11*Math.sin(v*2.4)+i*.071*v))
    mesh.patch(lod===0 ? 4 : 2, [14,8,5][lod],(u,v) => {
      const edge = 2*u-1
      const w = width*Math.pow(.001+Math.sin(v*PI),.62)*(1+.21*Math.sin(v*23+seed))
      const h = w*(.41*Math.sin(v*15+seed)*edge+.31*edge*edge)
      return add(leaf(v),polar(a+PI*.5,edge*w,h))
    },(u,v)=>tint(color,.75 + .31*v + .16*(u===.5?1:0)),Mat.reed,
    {bend:(_u,v)=>i*i+v*.27,light:(_u,v)=>.6+i*.24+v*.2})
    if (!lod) {
      oval(mesh,leaf(.16),vec(.008,.012,.008),[.75,.66,.215],Mat.reed,6,{bend:()=>i*i})
    }
  }
  return mesh.finish()
}

// Short-lived silhouette while a textured ledge loads. Keep a rock at the
// point of contact and overlapping thin shelves in the same height band.
function frost(lod: number) {
  const mesh=new Mesh(),rnd=random(5583)
  oval(mesh,vec(0,-.051,0),vec(.427,.324,.391),[.317,.304,.283],Mat.stone,lod?7:13)
  for(let i=0;i<6;i++) {
    const a=i*2.4,p=polar(a,.184*rnd(),.187+.115*rnd())
    oval(mesh,p,vec(.16,.193,.173),[.347,.471,.533],Mat.shell,lod?6:9)
    for(let j=0;j<3;j++) {
      const q=add(p,polar(a,.097,.116+j*.041))
      const r=(1.-.18*j)*(.137+rnd()*.064)
      pipe(mesh,[q,q,add(q,polar(a,.007,.019)),add(q,polar(a,.008,.021))],
        [.001,r,r,.001],[.572,.671,.701],Mat.shell,6)
    }
  }
  return mesh.finish()
}

function vent(lod: number) {
  const mesh = new Mesh(), rnd = random(656)
  for (let i=0;i<6;i++) {
    const p = polar(i*2.4,i*.061,-.1)
    const height = .37+rnd()*.71
    const r = .087+rnd()*.084
    const path: Vec[] = [], radii: number[] = []
    for(let j=0;j<10;j++){
      const h = height*j/9
      path.push(offset(p,Math.sin(h*9)*.03,h,Math.cos(h*5+i)*.043))
      radii.push(r*(1.3+.28*rnd()-.084*j))
    }
    pipe(mesh,path,radii,[.39,.31,.245],Mat.stone,[13,8,5][lod])
    pipe(mesh,path.slice(-2),[r*.5,.003],[1,.26,.064],Mat.pearl,7)
  }
  return mesh.finish()
}

function star(lod: number) {
  const mesh = new Mesh()
  for (let i=0;i<5;i++) {
    const a = i*TAU/5
    pipe(mesh,[vec(),polar(a,.28,.05),polar(a+.11,.52,.012)],[.118,.073,.005],
      [.96,.305,.105],Mat.shell,lod ? 5 : 10)
  }
  return mesh.finish()
}

// A coarse cup group for very small views and the first streamed frames.
function basket(lod:number) {
  const mesh=new Mesh()
  for(const [x,y,z,h,r,dx,dz] of [
    [-.054,-.087,.021,1.05,.133,-.209,.087],
    [.112,-.037,-.142,.723,.097,.208,-.095],
    [.091,-.029,.149,.391,.068,.067,.1],
  ]) {
    const axis=(t:number)=>vec(x+t*dx,y+h*t,z+t*dz)
    const sides=[12,8,5][lod]
    pipe(mesh,[axis(0),axis(.21),axis(.71),axis(.95),axis(1)],
      [.48*r,.876*r,1.118*r,1.15*r,1.031*r],[.727,.627,.481],Mat.shell,sides)
    pipe(mesh,[axis(.984),axis(1.008)],[.924*r,.878*r],[.31,.219,.159],Mat.shell,sides)
  }
  return mesh.finish()
}

function bells(lod: number) {
  const mesh = new Mesh(), rnd = random(43)
  for(let i=0;i<12;i++) {
    const a = rnd()*TAU, h = .23+rnd()*.62
    const tip = polar(a,.36,h)
    const bend = (_u: number,v: number) => clamp(v*h)
    pipe(mesh,[vec(),polar(a,.31,h*.5),tip],[.02,.023,.013],[.14,.48,.68],Mat.reed,4,{bend})
    oval(mesh,tip,vec(.031,.068,.031),[.16,.92,1],Mat.pearl,lod?5:9)
  }
  return mesh.finish()
}

export const garden = {
  crest: (lod: number)=>karst(lod,946),
  lip: (lod: number)=>karst(lod,226),
  knoll: (lod: number)=>karst(lod,708),
  boulder: (lod: number)=>crag(lod,392,false),
  limestone: (lod: number)=>crag(lod,392,false,true),
  pillar: (lod: number)=>crag(lod,512,true),
  eelgrass: (lod: number)=>blades(lod,[.26,.55,.237],25,399),
  ribbon: (lod: number)=>blades(lod,[.57,.71,.14],12,521),
  kelp: (lod: number)=>kelp(lod,37),
  canopy: (lod: number)=>kelp(lod,15),
  star, frost, vent, bells, basket,
}
