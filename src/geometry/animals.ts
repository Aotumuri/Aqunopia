import { add, clamp, offset, PI, TAU, tint, vec, type Color } from '../core/math.ts'
import { random } from '../core/random.ts'
import { Mesh, Mat } from './mesh.ts'
import { oval, pipe, polar } from './shapes.ts'
import { sleeper } from './predator.ts'
import { blend } from './scales.ts'

const charcoal: Color = [.047,.091,.127]
const white: Color = [.915,.94,.847]

function ray(lod: number, large = false) {
  const mesh = new Mesh()
  const n = [40,22,10][lod]
  const top: Color = large ? [.104,.15,.304] : [.119,.18,.23]
  // Span along Z. Two continuous lifting surfaces fold into the central body.
  for (const side of [1,-1]) {
    mesh.patch(n,[19,11,5][lod],(u,v) => {
      const z = u*2-1, span = Math.abs(z)
      const chord = .79*(1-.977*span**.87)
      const x = .414-.54*span**1.48-v*chord
      const y = (.015+.081*Math.exp(-span*span*13))*Math.sin(PI*v)**.64*side
      return vec(x,y+.032*Math.sin(PI*v),z)
    },(u,v)=>{
      const bar = Math.abs(u-.5)
      if (side===-1) return blend(white,top,clamp((bar-.36)*6))
      const marking = .57*Math.exp(-(((v-.23-bar*.79)*12)**2))
      return blend(top,large ? [.23,.84,.96] : [.67,.75,.78],marking)
    },Mat.wing,{bend:u=>.34*(2*u-1)**2,flip:side===1})
  }
  pipe(mesh,[vec(-.26,0,0),vec(-.55,.015,0),vec(-1,.08,.051),vec(-1.23,.04,.1)],
    [.042,.015,.008,.001],top,Mat.wing,6)
  for (const sign of [-1,1]) {
    const p = vec(.365,0,sign*.12)
    pipe(mesh,[p,offset(p,.084,.021,0),offset(p,.17,.054,.02*sign),offset(p,.21,.03,.06*sign)],
      [.065,.052,.034,.007],top,Mat.wing,lod ? 6 : 11)
    if (lod!==2) {
      oval(mesh,offset(p,.034,.035,.031*sign),vec(.022,.019,.017),charcoal,Mat.eye,8)
      for(let i=0;i<5;i++) pipe(mesh,[vec(.23-i*.047,-.066,sign*.021),
        vec(.204-i*.047,-.06,sign*.099),vec(.195-i*.047,-.028,sign*.18)],
      [.003,.007,.001],charcoal,Mat.wing,4)
    }
  }
  if(large) for(let i=0;i<10;i++) {
    const z = (i-4.5)*.024
    const p = vec(.328,-.024,z)
    pipe(mesh,[p,offset(p,.038,-.141,0),offset(p,-.244,-.259+z*z*3,z*.52)],
      [.012,.006,.001],[.053,.194,.236],Mat.wing,5)
  }
  return mesh.finish()
}

function turtle(lod: number) {
  const mesh = new Mesh(), n = [30,16,9][lod]
  const olive: Color = [.282,.417,.18], skin: Color = [.467,.528,.244]
  const shell: Color = [.296,.224,.113]
  const plate = (u:number,v:number) => {
    const a = u*TAU
    const r = .002+.998*Math.cos(v*PI*.5)
    return vec(-.074+Math.cos(a)*.403*r,.163*Math.sin(v*PI*.5),Math.sin(a)*.31*r)
  }
  mesh.patch(n,Math.round(n*.45),plate,(u,v)=>tint(shell,.9+.31*Math.sin(u*TAU*10+v*10)),
    Mat.shell,{wrap:true,flip:true})
  oval(mesh,vec(-.072,-.025,0),vec(.393,.071,.294),[.811,.742,.457],Mat.shell,n)
  if (lod<2) {
    for(let i=0;i<12;i++) {
      const points = Array.from({length:6},(_,j)=>plate((i/12+j*.004),j*.118))
      pipe(mesh,points,points.map(()=>.006),olive,Mat.shell,4)
    }
    for(const band of [.04,.31,.57]) {
      const path = Array.from({length:49},(_,i)=>plate(i/48,band+.026*Math.sin(i*PI/2)))
      pipe(mesh,path,path.map(()=>.006),olive,Mat.shell,4)
    }
  }
  oval(mesh,vec(.298,.02,0),vec(.12,.067,.072),olive,Mat.shell,10)
  oval(mesh,vec(.419,.049,0),vec(.13,.091,.095),skin,Mat.shell,n)
  for(const sign of [-1,1]) {
    oval(mesh,vec(.467,.082,.079*sign),vec(.021,.019,.01),charcoal,Mat.eye,lod?5:9)
    for (const front of [true,false]) {
      const length = front?.46:.215
      const base = front?.229:-.314
      mesh.patch(lod?4:10,lod?6:13,(u,v)=>{
        const w = .093*(.002+Math.sin(v*PI))**.68
        return vec(base+w*(u*2-1)-v*(front?.13:.155),-.028-.125*v-.014*Math.sin(PI*u),sign*(.12+length*v))
      },(u,v)=>blend(olive,skin,.5+.49*Math.sin(13*u+23*v)),Mat.wing,
      {bend:(_u,v)=>v**1.5*(front?.24:.056)})
    }
  }
  return mesh.finish()
}

function jelly(lod: number) {
  const mesh = new Mesh(), rnd = random(112)
  const sides = [32,16,9][lod]
  const opal: Color = [.153,.094,.116]
  mesh.patch(sides,[12,8,5][lod],(u,v)=>{
    const a = u*TAU, b = v*1.72
    return polar(a,(.002+.36*Math.sin(b))*(1+.045*Math.cos(a*8)),.038+.197*Math.cos(b)+.009*Math.sin(a*16))
  },(u,v)=>blend(opal,[.126,.231,.312],.41+.23*Math.cos(8*u*TAU)+v*.23),Mat.mantle,{wrap:true})
  const n = lod===2?6:13
  for(let i=0;i<n;i++) {
    const a = i*TAU/n
    const length = .44+rnd()*.73
    const k = lod?7:14
    const path = Array.from({length:k},(_,j)=>add(polar(a,.098+.12*Math.sin(3*i)**2,-j*length/(k-1)),
      vec(.038*Math.sin(.94*j+i),0,.051*Math.cos(.72*j+i))))
    pipe(mesh,path,path.map((_,j)=>.017*(1-j/k)),[.261,.129,.113],Mat.mantle,4,{bend:(_u,v)=>.14*v})
  }
  return mesh.finish()
}
export const animals = { sleeper,ray:(lod:number)=>ray(lod),veil:(lod:number)=>ray(lod,true),turtle,jelly }
