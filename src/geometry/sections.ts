import { mix } from '../core/math.ts'

export function profile(stations:number[][]) {
  const start=stations[0][0],end=stations[stations.length-1][0]
  return (t:number)=>{
    const x=mix(start,end,t)
    let i=1
    while(i+1<stations.length && stations[i][0]<x) i++
    const a=stations[i-1], b=stations[i]
    return a.map((v,j)=>mix(v,b[j],(x-a[0])/(b[0]-a[0])))
  }
}
