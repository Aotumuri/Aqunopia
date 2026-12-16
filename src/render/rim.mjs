import * as T from 'three'
import { clamp,TAU } from '../core/math.ts'

// A repeat across the margin. The first portion carries pits on the
// bright surface. Below it the calices fade into older skeleton.
const w=128,h=256
let pigment,relief

function generate() {
  pigment=new Uint8Array(w*h*4)
  relief=new Uint8Array(w*h*4)
  const height=new Float32Array(w*h)
  const {sin,cos,round,exp}=Math
  let state=83765
  function grit() {
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296-.5
  }
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const x=i/w,y=j/h,k=i+j*w
    const salt=grit()
    const cell=sin(TAU*(x*4+y*13)+1.54*cos(TAU*(y*5-x*3)))
    const bloom=sin(TAU*(x*7-y*6)+.44*cell)
    const face=clamp((.649-y)*21)*clamp(y*7-1)
    const a=20*x+.208*cell+.127*bloom+.109*salt
    const b=31*y+.17*bloom+.124*cell+.5*a+.083*salt
    const mouth=exp(-42*((a-round(a))**2+(b-round(b))**2))
    const ribs=(.5-.5*cos(TAU*a))**3
    const k0=.675+.217*salt+.061*cell+.046*bloom+(.124*ribs-.541*mouth)*face
    pigment[k*4]=255*clamp(k0)
    pigment[k*4+1]=255*clamp(.962*k0)
    pigment[k*4+2]=255*clamp(.921*k0)
    pigment[k*4+3]=255
    height[k]=.111*salt+.065*cell+.043*bloom+(.104*ribs-.267*mouth)*face
  }
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const k=i+j*w
    const x=1.27*(height[k+(i?-1:w-1)]-height[k+(i<w-1?1:1-w)])
    const y=1.27*(height[(k+w*h-w)%(w*h)]-height[(k+w)%(w*h)])
    const f=127/Math.sqrt(x*x+y*y+1)
    relief[k*4]=128+f*x
    relief[k*4+1]=128+f*y
    relief[k*4+2]=128+f
    relief[k*4+3]=255
  }
}

function repeat(data) {
  const t=new T.DataTexture(data,w,h)
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.wrapS=T.RepeatWrapping
  t.needsUpdate=true
  return t
}

export function livingRim() {
  if(!pigment) generate()
  return {map:repeat(pigment),normalMap:repeat(relief)}
}
