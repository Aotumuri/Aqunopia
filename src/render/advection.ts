import { smooth, TAU, type Vec } from '../core/math.ts'
import { cell } from '../core/random.ts'
import { circulation } from '../world/ocean.ts'

const octaves=[circulation.bearing,circulation.speed]

// Only the 3×3 lattice around each nearest knot is needed within
// ±34 m of the eye. Keep the absolute addresses in double precision.
export class DriftField {
  knots=new Float32Array(18)
  origin=new Float32Array(6)
  phase=new Float32Array(4)
  transport=new Float32Array(2)
  private last=[NaN,NaN,NaN,NaN]
  private key=NaN

  sample(seed:number,eye:Vec,time:number) {
    const {x,z}=eye
    for(let k=0;k<octaves.length;k++) {
      const {pitch,key}=octaves[k]
      const i=Math.round(x/pitch)-1,j=Math.round(z/pitch)-1
      this.origin[3*k]=(x-i*pitch)/pitch
      this.origin[3*k+1]=(z-j*pitch)/pitch
      this.origin[3*k+2]=1/pitch
      if(this.key===seed && this.last[2*k]===i && this.last[2*k+1]===j) continue
      this.last[2*k]=i
      this.last[2*k+1]=j
      for(let b=0;b<3;b++) for(let a=0;a<3;a++) {
        this.knots[9*k+b*3+a]=cell(seed+key,i+a,j+b)/2147483648-1
      }
    }
    this.key=seed
    const angle=time*circulation.turn%TAU
    this.phase[0]=angle
    // Integrate the rotating horizontal flow. Mobile sand responds to
    // a small fraction of sustained drift, averaging over short surges.
    // Before local speed and bearing this is a pair of time integrals.
    const mobility=.00186/circulation.turn
    this.transport[0]=mobility*Math.sin(angle)
    this.transport[1]=mobility*(1-Math.cos(angle))
    this.phase[1]=time*.24%TAU
    this.phase[2]=(x*.23+z*.12+time*.22)%TAU
    this.phase[3]=time%65536
  }
}

// Stable IDs up to the last partial band. Never reassign the first
// points on entry to a thicker layer or abrupt change of viewpoint.
export function suspension(depth:number,silt:number,canopy:number) {
  return Math.max(4*canopy,16*smooth(19,134,depth)*(.49+1.09*silt))
}

export const lattice=`
uniform vec3 uKnots[6],uOrigin[2];
float currentAt(int k,vec2 point) {
  vec2 loc=uOrigin[k].xy+point*uOrigin[k].z;
  vec2 f=fract(loc);
  ivec2 address=ivec2(loc);
  int x=address.x,y=3*k+address.y;
  vec2 weight=f*f*f*(f*(f*6.-15.)+10.);
  vec3 row=mix(uKnots[y],uKnots[y+1],weight.y);
  return mix(row[x],row[x+1],weight.x);
}

`

export const advection=`
${lattice}
uniform vec4 uPhase;
// Integrate a short flight on the particle's own current. The horizontal
// bearing uses the midpoint of the arc. Integrate the oscillating speeds
// from the anchor time so the flow can reverse without moving the anchor.
vec3 travel(vec3 anchor,float age,float settling) {
  float a=currentAt(0,anchor.xz)*3.6+uPhase.x-${circulation.turn/2}*age;
  float surge=uPhase.y+(anchor.y+uEye.y)*.2;
  float bob=uPhase.z+dot(anchor.xz,vec2(.23,.12));
  float d=age*(.2+.13*currentAt(1,anchor.xz))+(.08/.24)*(cos(surge-.24*age)-cos(surge));
  float h=(.034/.22)*(sin(bob)-sin(bob-.22*age))-age*settling;
  return vec3(cos(a)*d,h,sin(a)*d);
}
`
