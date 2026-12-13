import { clamp, mix, smooth, type Vec, vec } from '../core/math.ts'
import { cell, noise, random } from '../core/random.ts'
import { Mat, Mesh } from '../geometry/mesh.ts'
import { surfaceCold, TILE } from './ocean.ts'

type Point={x:number,z:number,width?:number,bond?:number}
const side=3,step=TILE/side
// Work in cell-local coordinates even when a saved position is billions
// of metres from the first reef. Adjacent tiles see identical neighbours.
function point(seed:number,i:number,j:number) {
  const rng=random(cell(seed,i,j,964))
  return {x:(.135+.73*rng())*step,z:(.135+.73*rng())*step}
}

function clip(polygon:Point[],x:number,z:number) {
  const result:Point[]=[]
  const plane=(x*x+z*z)*.5
  let a=polygon[polygon.length-1],d=a.x*x+a.z*z-plane
  for(const b of polygon) {
    const h=b.x*x+b.z*z-plane
    if((h<0)!==(d<0)) {
      const k=d/(d-h)
      result.push({x:mix(a.x,b.x,k),z:mix(a.z,b.z,k)})
    }
    if(h<0) result.push(b)
    a=b
    d=h
  }
  return result
}

function perimeter(seed:number,i:number,j:number,p:Point,center:Point,pressure:number) {
  let loop=[{x:-23,z:-23},{x:23,z:-23},{x:23,z:23},{x:-23,z:23}]
  for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++) {
    if(a===0 && b===0) continue
    const q=point(seed,i+a,j+b)
    loop=clip(loop,q.x-p.x+a*step,q.z-p.z+b*step)
  }
  const rng=random(cell(seed,i,j,917))
  const rim=[]
  let a=loop[loop.length-1]
  for(const b of loop) {
    const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.561)
    for(let k=0;k<n;k++) {
      const t=k/n
      const cut=1.-(.031+.124*(1.-pressure))*rng()**3-.141*rng()**19
      const dx=mix(a.x,b.x,t),dz=mix(a.z,b.z,t)
      const x=center.x+dx,z=center.z+dz
      // A continuous displacement across the pack breaks up long straight
      // cracks while keeping the complementary cut on the adjacent floe.
      const wx=.86*noise(seed+863,x,z,8)+.123*noise(seed+865,x,z,2.8)
      const wz=.79*noise(seed+864,x,z,7)+.104*noise(seed+866,x,z,2.7)
      const bond=smooth(.648,.927,surfaceCold(seed,x,z))*
        smooth(-.292,.024,noise(seed+819,x,z,19)+.355*noise(seed+820,x,z,6))
      const radius=mix(cut,1,bond)
      rim.push({x:(dx+wx)*radius,z:(dz+wz)*radius,bond})
    }
    a=b
  }
  return rim
}

// Preserve every large break when the near rim appears. Crumbling facets
// are confined to the narrow strip at the very edge.
function fracture(hull:Point[],seed:number) {
  const rim:Point[]=[]
  const pick=random(seed+141)
  for(let i=0;i<hull.length;i++) {
    const a=hull[i],b=hull[(i+1)%hull.length]
    const n=Math.min(5,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.211))
    for(let j=0;j<n;j++) {
      const t=j?(j+pick()*.471-.236)/n:0
      const bond=mix(a.bond??0,b.bond??0,t)
      const width=j ? -(.012*pick()+.018*pick()**6)*(1.-bond) : 0
      rim.push({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),width,bond})
    }
  }
  return rim
}

// Short splinters grow from the actual polygon vertices. Even the tips
// remain above the upper limit already reserved for the moving surface.
function chips(g:Mesh,root:Vec,rng:()=>number,tint:number) {
  for(let i=0;i<3;i++) {
    const a=rng()*6.283185,c=Math.cos(a),s=Math.sin(a)
    const width=.018+rng()*.057,length=.042+rng()*.17
    const h=Math.min(.283+root.y,.024+rng()*.107)
    const n=vec(-s*.8,-.6,c*.8)
    const points=[[0,0,0],[.24,.92,-.48],[.91,.74,-.89],
      [1,0,-1],[.71,-.63,-.83],[.31,-.82,-.32]]
    const start=g.count
    for(const [u,v,w] of points) {
      const p=vec(root.x+c*u*length-s*v*width,root.y+h*w,root.z+s*u*length+c*v*width)
      g.vertex(p,n,[tint,.28+.5*u,.37],Mat.pack,-root.y,1.24+u)
    }
    for(let k=1;k<5;k++) g.tri(start,start+k,start+k+1)
  }
}

function slab(g:Mesh,hull:Point[],center:Point,r:number,tint:number,seed:number,lod:number) {
  const rng=random(seed)
  const thickness=.083+.102*tint+.031*rng()
  const phase=rng()*11
  const pigment=.123+.52*rng()
  const foot=g.vertex(vec(center.x,-thickness,center.z),vec(0,-1,0),
    [tint,pigment,0],Mat.pack,thickness,0)
  let previous=foot
  const chipsAt:Vec[]=[]
  for(const fraction of lod===0?[.37,.66,.865,.969,1,1.001]:[.66,.963,1,1.001]) {
    const ring=g.count
    for(let k=0;k<hull.length;k++) {
      const {x,z,width=0,bond=0}=hull[k]
      const length=(fraction+width*smooth(.864,.977,fraction))*mix(r,1,bond)
      const a=x*length,b=z*length
      const lip=smooth(.787,1.,fraction)
      const trough=Math.sin(a*1.96+b*.71+phase)
      const peak=.024*trough+.019*Math.sin(.87*a-b*1.73+.64*phase)+.012*Math.sin(5.7*b-3.8*a)
      const edge=.012*Math.sin(4*a+5*b+phase)+.013*Math.cos(7*a-5*b)
      const draft=mix(clamp(thickness+peak+edge-.054*lip,.041,.258),.191,bond*lip)
      const bottom=fraction>1?-.016:draft
      const p=vec(center.x+a,-bottom,center.z+b)
      const slope=(fraction<.99?.08:.87*(1.-bond))/Math.max(.01,Math.hypot(x,z))
      const normal=vec(x*slope+.07*trough,fraction<.99?-1:-.31,z*slope)
      g.vertex(p,normal,[mix(tint,.794,lip*bond),pigment,bond],Mat.pack,draft,fraction)
      const l=(k+1)%hull.length
      if(previous===foot) g.tri(foot,ring+k,ring+l)
      else g.quad(previous+k,ring+k,ring+l,previous+l)
      if(!lod && (fraction===.865 || fraction===.969) && rng()<(fraction===.865?.037:.146)) chipsAt.push(p)
    }
    previous=ring
  }
  for(const p of chipsAt) chips(g,p,rng,tint)
}

export function floes(seed:number,tx:number,tz:number,lod:number) {
  const g=new Mesh()
  for(let a=0;a<side;a++) for(let b=0;b<side;b++) {
    const i=tx*side+a,j=tz*side+b
    const p=point(seed,i,j)
    const center={x:a*step+p.x,z:b*step+p.z}
    const x=tx*TILE+center.x,z=tz*TILE+center.z
    const cold=surfaceCold(seed,x,z)
    if(cold<.655) continue
    const field=noise(seed+803,x,z,51)
    const shear=Math.abs(noise(seed+801,x,z,84))
    const lead=smooth(.009,.126,shear)
    const pressure=smooth(.669,.973,cold)*(.16+.84*lead)
    const mass=smooth(.628,.881,cold)*(.961-field*.091)*(.63+.37*lead)
    const key=cell(seed,i,j,983),rng=random(key)
    if(rng()>mass+.129) continue
    const r=clamp((.441+.532*mass)*(.627+.467*rng())+.37*pressure,.276,.996)
    const density=clamp(.514*mass+.51*rng()+.063,0,1)
    const loop=perimeter(seed,i,j,p,{x,z},pressure)
    slab(g,lod?loop:fracture(loop,key),center,r,density,key,lod)
  }
  return g.count?g.finish():undefined
}
