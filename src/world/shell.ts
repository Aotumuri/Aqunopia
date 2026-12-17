import { dot, sub, vec, type Vec } from '../core/math.ts'
import { type Face, faceGap, facet } from './faces.ts'

type Branch={lo:Vec,hi:Vec} & ({faces:Face[]}|{left:Branch,right:Branch})

// A regular shell already gives a spatial ordering. Bisect its longer
// parameter interval. The bounding box of two children needs no rescan.
function tree(p:Vec[][],x:number,y:number,w:number,h:number):Branch {
  if(w*h<=4) {
    const faces:Face[]=[]
    const lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity)
    for(let j=y;j<=y+h;j++) for(let i=x;i<=x+w;i++) {
      const a=p[j][i]
      lo.x=Math.min(lo.x,a.x); lo.y=Math.min(lo.y,a.y); lo.z=Math.min(lo.z,a.z)
      hi.x=Math.max(hi.x,a.x); hi.y=Math.max(hi.y,a.y); hi.z=Math.max(hi.z,a.z)
      // Same diagonal as Mesh.patch, with collapsed pole faces omitted.
      if(i===x+w || j===y+h) continue
      if(j) faces.push(facet(a,p[j][i+1],p[j+1][i+1]))
      if(j<p.length-2) faces.push(facet(a,p[j+1][i+1],p[j+1][i]))
    }
    return {lo,hi,faces}
  }
  const i=w>>1,j=h>>1
  const left=w>h?tree(p,x,y,i,h):tree(p,x,y,w,j)
  const right=w>h?tree(p,x+i,y,w-i,h):tree(p,x,y+j,w,h-j)
  const a=left.lo,b=right.lo,c=left.hi,d=right.hi
  const lo=vec(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.min(a.z,b.z))
  const hi=vec(Math.max(c.x,d.x),Math.max(c.y,d.y),Math.max(c.z,d.z))
  return {lo,hi,left,right}
}

function bound(node:Branch,p:Vec) {
  const {lo,hi}=node
  const x=Math.max(0,lo.x-p.x,p.x-hi.x),y=Math.max(0,lo.y-p.y,p.y-hi.y),z=Math.max(0,lo.z-p.z,p.z-hi.z)
  return Math.sqrt(x*x+y*y+z*z)
}

function nearest(node:Branch,p:Vec,best:number):number {
  if('faces' in node) {
    for(const t of node.faces) {
      const d=faceGap(t,p,best)
      if(d<best) best=d
    }
    return best
  }
  const left=node.left,right=node.right
  const a=bound(left,p),b=bound(right,p)
  if(a<b) {
    if(a<best) best=nearest(left,p,best)
    if(b<best) best=nearest(right,p,best)
  } else {
    if(b<best) best=nearest(right,p,best)
    if(a<best) best=nearest(left,p,best)
  }
  return best
}

// Parity on the projected triangle using a half-open edge convention.
function crosses(a:Vec,b:Vec,p:Vec) {
  if(a.y>b.y) return crosses(b,a,p)
  return a.y<=p.y && b.y>p.y && p.z<(b.z-a.z)*(p.y-a.y)/(b.y-a.y)+a.z
}

function inside(node:Branch,p:Vec):boolean {
  const {lo,hi}=node
  if(p.x>=hi.x || p.y<lo.y || p.y>=hi.y || p.z<lo.z || p.z>=hi.z) return false
  if('left' in node) return inside(node.left,p)!==inside(node.right,p)
  let flag=false
  for(const f of node.faces) {
    const across=crosses(f.p,f.r,p)!==crosses(f.r,f.q,p)
    if(across!==crosses(f.q,f.p,p)) {
      if(dot(f.normal,sub(f.p,p))*f.normal.x>0) flag=!flag
    }
  }
  return flag
}

export function shell(cols:number,rows:number,point:(u:number,v:number)=>Vec) {
  const positions=Array.from({length:rows+1},(_,j)=>{
    const row=Array.from({length:cols},(_,i)=>point(i/cols,j/rows))
    row.push(row[0])
    return row
  })
  const root=tree(positions,0,0,cols,rows)
  return (p:Vec,best:number,interior:boolean)=>{
    if(interior && inside(root,p)) return 0
    return nearest(root,p,best)
  }
}
