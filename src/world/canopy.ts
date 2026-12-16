// A broad hull spans neighbouring cups and can leave an invisible
// ledge beside a low leaf. Keep vertical intervals on a regular grid
// and visit only the subtrees that could shorten the clearance.
export function canopy(radius:number,rows:number[][]) {
  const n=rows.length
  if(!n || (n&(n-1)) || rows.some(row=>row.length!==n*2))
    throw Error('Invalid canopy grid')
  const data:number[]=[]
  const step=radius*2/rows.length
  // Until the far fade, animated growth lies in [0.915,1.085].
  // Include every size relative to the largest collision envelope.
  const lo=(x:number)=>Math.min(x,x*.84)-.00001
  const hi=(x:number)=>Math.max(x,x*.84)+.00001
  // Store a node before its children. The first value skips the
  // entire branch, or moves to the next cell for a single leaf.
  function block(x:number,z:number,n:number) {
    const k=data.length
    data.push(0,lo(x*step-radius),hi((x+n)*step-radius),Infinity,-Infinity,
      lo(z*step-radius),hi((z+n)*step-radius))
    if(n===1) {
      const floor=rows[z][2*x],top=rows[z][2*x+1]
      if(floor!==top) {
        data[k+3]=lo(floor*.001)
        data[k+4]=hi(top*.001)
      }
    } else {
      const s=n/2
      for(const i of [x,x+s]) for(const j of [z,z+s]) {
        const child=data.length
        block(i,j,s)
        if(child<data.length) {
          data[k+3]=Math.min(data[k+3],data[child+3])
          data[k+4]=Math.max(data[k+4],data[child+4])
        }
      }
    }
    if(data[k+3]>data[k+4]) data.length=k
    else data[k]=data.length
  }
  block(0,0,rows.length)
  return new Float32Array(data)
}

export function clearance(field:Float32Array,x:number,y:number,z:number,size:number,outer:number) {
  x/=size
  y/=size
  z/=size
  let best=Infinity
  for(let i=0;i<field.length;){
    const end=field[i]
    const dx=Math.max(0,field[i+1]-x,x-field[i+2])
    const dy=Math.max(0,field[i+3]-y,y-field[i+4])
    const dz=Math.max(0,field[i+5]-z,z-field[i+6])
    const d=dx*dx+dy*dy+dz*dz
    if(d>=best) i=end
    else {
      i+=7
      if(i===end) {
        if(d===0) return outer
        best=d
      }
    }
  }
  return Math.max(outer,Math.sqrt(best)*size)
}
