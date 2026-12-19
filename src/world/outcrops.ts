import { PI, TAU, vec, type Vec } from '../core/math.ts'
import { noise, random } from '../core/random.ts'
import { shell } from './shell.ts'
import { envelope } from './envelope.ts'
import { profiles } from './profiles.ts'

export function outcrop(tall:boolean) {
  const phase=random(tall?512:392)()*TAU
  const height=tall?1.13:.69
  return (u:number,v:number)=>{
    if(v===0 || v===1) return vec(.1*v,(2*v-1)*height,0)
    const a=u*TAU,b=(v-.5)*(PI-.01)
    const d=Math.cos(b),y=Math.sin(b),x=Math.cos(a)*d,z=-Math.sin(a)*d
    // Stacked beds share a broad lobe. Cut narrow grooves in the older
    // partings and round the exposed edges above the last raised rim.
    const strata=noise(402,x-.369*y,z+.516*y,.337)
    const chips=noise(814,x+.412*y,z-.548*y,.132)
    const tooth=noise(742,z+.883*y,x+.617*y,.064)
    const shelf=.049*Math.tanh(1.63*Math.sin(17*b+phase+.4*Math.sin(3*a)+.411*strata))
    const block=.14*Math.cos(3*a+phase)+.08*Math.sin(5*a+6*b)+.043*Math.sin(a*9-b*8)
    const joint=Math.sin(14*(x-.547*z+.279*y)+.672*strata+.441*chips+phase)
    const cavity=.044*Math.exp(-21*joint*joint)*(.68+.47*chips)
    const relief=(.042*strata+.031*chips+.017*tooth-cavity)*d
    const r=Math.pow(d,.81)*(1+block+shelf+relief)
    return vec(Math.cos(a)*r+.1*v,y*height+d*block*.33+relief*y*.81,
      -Math.sin(a)*r*(tall?.91:.84))
  }
}

export const bands=[[80,50],[32,21],[14,10]] as const
export const nearFace=148

function prepare(tall:boolean) {
  const point=outcrop(tall)
  const cuts=bands.map(([n,m])=>shell(n,m,point))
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
