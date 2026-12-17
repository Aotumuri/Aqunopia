import { mix, smooth } from '../core/math.ts'
import { STRIDE } from '../geometry/mesh.ts'
import { noise } from '../core/random.ts'
import { habitat, runnel } from './ocean.ts'

// Sand fills the troughs between old mineral spurs. Broken banks
// follow the same rock field and long patches as the living colonies.
// Anchor the crease to the drowned saddle through the opening.
export function hardBottom(seed:number,x:number,z:number,y:number) {
  if(y<=-44) return 0
  const {rock,reef}=habitat(seed,x,z,y)
  const warm=smooth(.254,.668,reef)*(1-smooth(31,44,-y))
  if(!warm) return 0
  const home=1-smooth(27,66,Math.hypot(x,z))
  const long=noise(seed+140,x,z,9)
  const ridge=noise(seed+742,x*.82+z*.31,z*.43-x*.113,2.34)
  const lobe=noise(seed+743,x,z,1.84)
  let field=.623*rock+.388*long+.135
  if(home>0) {
    const run=smooth(1.192,4.147,Math.abs(runnel(seed,x,z)))
    const bank=smooth(-12.49,-7.37,y)
    field=mix(field,.26*rock+.219*long+.429*run+.337*bank-.377*(1-run),home)
  }
  return smooth(.184,.946,field+.36*ridge+.23*lobe)*warm
}

// The narrowest channels are metres across. Sample at metre crossings
// on the two closest grids, sharing all edges (also with the fine sand).
export function shoals(seed:number,vertices:Float32Array,n:number,step:number,ox:number,oz:number) {
  const row=(n+1)*STRIDE
  const jump=step<1 && n%2===0?2:1
  for(let j=0;j<=n;j+=jump) for(let i=0;i<=n;i+=jump) {
    const k=j*row+i*STRIDE
    vertices[k+8]=hardBottom(seed,ox+i*step,oz+j*step,vertices[k+1])
  }
  if(jump===1) return
  for(let j=0;j<=n;j+=2) for(let i=1;i<n;i+=2) {
    const k=j*row+i*STRIDE+8
    vertices[k]=.5*(vertices[k-STRIDE]+vertices[k+STRIDE])
  }
  for(let j=1;j<n;j+=2) for(let i=0;i<=n;i++) {
    const k=j*row+i*STRIDE+8
    vertices[k]=.5*(vertices[k-row]+vertices[k+row])
  }
}
