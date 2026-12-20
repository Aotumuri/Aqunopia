import { PI } from '../core/math.ts'

// Maximize the smallest square touch area between neighbours. An equal
// angular pitch crowds the diagonal on a circle and the ends on an ellipse.
// Advancing until either axis clears the square gives the earliest next
// angle. The last angle is monotone in size, so bisect once per resize.
export function stations(width:number,height:number,count:number) {
  const start=PI/40,end=PI/2-start
  const points=new Array<number>(count)
  if(count<2) return count?[PI/4]:[]
  const fit=(pitch:number)=>{
    let a=points[0]=start
    for(let i=1;i<count;i++) {
      const x=Math.cos(a)-pitch/width,y=Math.sin(a)+pitch/height
      a=Math.min(x>0?Math.acos(x):PI,y<1?Math.asin(y):PI)
      if(a>end) return false
      points[i]=a
    }
    return true
  }
  let low=0,high=(width+height)/(count-1)
  for(let step=0;step<16;step++) {
    const mid=(low+high)/2
    if(fit(mid)) low=mid
    else high=mid
  }
  fit(low)
  return points
}
