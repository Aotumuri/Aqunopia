import { TAU } from '../core/math.ts'

// One periodic spectrum in metres. Each integer pair is a horizontal
// wavevector on a 16 m square. Rates follow the deep-water dispersion
// relation. Longer waves carry the smaller cross swells.
const bands=[
  [1,-2,.058],[2,-1,.043],[3,1,.032],[-1,-4,.019],[4,-3,.025],
  [-2,5,.018],[6,-2,.011],[4,-7,.010],[7,5,.009],[8,6,.007],
  [3,11,.005],[-10,-5,.006],[12,-5,.0058],[10,-12,.0051],
  [-7,15,.004],[17,6,.0034],[21,-8,.0031],[12,-23,.002],
  [-17,22,.0021],[29,-13,.0018],[8,34,.0013],[37,16,.0014],
  [31,-29,.00093],[-27,33,.00081],[41,19,.00084],[14,41,.00091],
  [-47,-4,.00069],[46,-23,.00059],[36,38,.00071],[-6,-54,.00054],
]

function harmonic(x:number,y:number,height:number,k:number,phase:number,capillary=false) {
  const rate=Math.sqrt(9.81*k+(capillary ? .000073*k*k*k : 0))
  return {x,y,height,phase,rate}
}

export const swell=bands.map(([x,y,h],i)=>
  harmonic(x,y,h,Math.hypot(x,y)*Math.PI/8,(i*2.51437+i*i*.3)%6.28))

// Sample a second spectrum on a 2 m tile. Surface tension matters
// on its shortest wavelengths. Orient the crests across the wind.
export const ripple=Array.from({length:32},(_,i)=>{
  const theta=-.356+.763*Math.sin(i*2.615)
  const freq=9+i*.86+.043*i*i
  const x=Math.round(freq*Math.cos(theta))
  const y=Math.round(freq*Math.sin(theta))
  return harmonic(x,y,.0392/(1+.025*i),Math.hypot(x,y)*Math.PI,(i*2.414+i*i*.5)%6.28,true)
})

const spectrum=[...swell,...ripple]
export const phaseCount=spectrum.length

// The age of an existing ocean can span millions of seconds. Preserve
// sub-frame differences before conversion to the shader's float clock.
export function wavePhases(target:Float32Array,seconds:number) {
  for(let i=0;i<spectrum.length;i++) {
    const band=spectrum[i]
    target[i]=(band.phase-seconds*band.rate)%TAU
  }
}
