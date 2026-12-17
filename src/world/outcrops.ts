import { PI, TAU, vec, type Vec } from '../core/math.ts'
import { random } from '../core/random.ts'
import { shell } from './shell.ts'
import { envelope } from './envelope.ts'
import { profiles } from './profiles.ts'

export function outcrop(tall:boolean) {
  const phase=random(tall?512:392)()*TAU
  const height=tall?1.13:.69
  return (u:number,v:number)=>{
    if(v===0 || v===1) return vec(.1*v,(2*v-1)*height,0)
    const a=u*TAU,b=(v-.5)*(PI-.01)
    const shelf=.06*Math.sin(17*b+phase+.4*Math.sin(3*a))
    const noise=.14*Math.cos(3*a+phase)+.08*Math.sin(5*a+6*b)+.043*Math.sin(a*9-b*8)
    const r=Math.pow(Math.cos(b),.81)*(1+noise+shelf)
    return vec(Math.cos(a)*r+.1*v,Math.sin(b)*height+Math.cos(b)*noise*.33,
      -Math.sin(a)*r*(tall?.91:.84))
  }
}

export const bands=[24,13,8]

function prepare(tall:boolean) {
  const point=outcrop(tall)
  const cuts=bands.map(n=>shell(n,n-2,point))
  return (x:number,y:number,z:number,size:number,d:number,limit:number)=>{
    const p=vec(x/size,y/size,z/size)
    const cap=(limit+.00001)/size
    let best=cap
    for(const cut of cuts) {
      best=cut(p,best,d<=0)
      if(!best) return d
    }
    return best===cap?limit:Math.max(d,best*size-.00001)
  }
}

const forms=new Map<boolean,ReturnType<typeof prepare>>()
export function cliff(p:Vec,size:number,yaw:number,tall:boolean) {
  const shape=envelope(p,tall?profiles.pillar:profiles.boulder,size,yaw)
  if(!forms.has(tall)) forms.set(tall,prepare(tall))
  shape.surface=forms.get(tall)
  return shape
}
