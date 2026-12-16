import * as T from 'three'
import { clamp,cross,dot,lerp,madd,mix,scale,sub,TAU,unit,UP,vec } from '../core/math.ts'
import { tight,open } from '../geometry/recruits.ts'

// The same bent axis runs through the terminal swelling and older
// skeleton. A broken surface here is preferable to a sharp radial cap.
function stations(a,b,c,r,s,young,detail) {
  const d=unit(sub(c,b))
  const rise=k=>madd(c,d,k*s)
  if(!young) return [
    [a,.78*r],[lerp(a,b,.54),1.3*r],[b,1.12*r],[c,s],[rise(.74),.23*s],
  ]
  if(!detail) return [[a,1.23*r],[b,1.27*s],[c,1.47*s],[rise(1.32),.24*s]]
  return [[a,1.18*r],[lerp(a,b,.61),1.08*r],[b,1.05*s],
    [lerp(b,c,.46),1.197*s],[c,1.12*s],[rise(.64),.902*s],[rise(1.02),.493*s],[rise(1.13),.164*s]]
}

function section(mesh,rings,n,seed,young,detail) {
  let prior
  for(let i=0;i<rings.length;i++) {
    const [center,r]=rings[i]
    const dir=unit(sub(rings[Math.min(i+1,rings.length-1)][0],rings[Math.max(i-1,0)][0]))
    const basis=prior??(Math.abs(dir.y)<.89?UP:vec(1))
    const u=prior=unit(madd(basis,dir,-dot(dir,basis))),v=cross(dir,u)
    const first=mesh.position.length/3
    for(let j=0;j<n;j++) {
      const theta=TAU*j/n+.127*(i%2)
      const m=madd(scale(u,Math.cos(theta)),v,Math.sin(theta))
      const k=i*1.854+theta*3+seed*.705
      const swell=.52*Math.sin(k+Math.sin(theta*5))+.48*Math.cos(7*theta+seed+i*3.03)
      const bud=young && i>1
      const pt=bounded(madd(center,m,r*(1+swell*(detail && bud?.17:.107))))
      const offset=sub(pt,vec(0,.096,0))
      mesh.position.push(pt.x,pt.y,pt.z)
      const high=clamp((pt.y-.038)*6.83)
      const out=dot(m,unit(offset))
      const sky=clamp(.35+.524*high+.261*out+.063*m.y)
      const value=(.278+.962*sky**1.41)*(.898+.26*swell)*(young?1:.903)
      const flush=clamp((bud?.663:.14)+swell*.53+(i/rings.length)**3*.48)
      const tone=clamp(.39+swell)
      const old=clamp((.151-pt.y)*10+.16*swell-.234*flush)
      const pigment=(a,b)=>Math.round(clamp(mix(a,b,old)*value)*255)
      mesh.color.push(pigment(.234+.681*flush**1.35,.171+.14*tone),
        pigment(.096+.591*flush**1.8,.139+.278*tone),pigment(.067+.484*flush**2,.134+.131*tone),255)
      const p=first+j,q=first+(j+1)%n
      if(i) mesh.index.push(p-n,q-n,q,p-n,q,p)
      if(j>0 && j<n-1) {
        if(!i) mesh.index.push(first,q,p)
        if(i===rings.length-1) mesh.index.push(first,p,q)
      }
    }
  }
}

// Grow a round shoulder up to a measured terminal point. The normal
// leans toward the top on exposed faces and falls away at the neck.
function swelling(mesh,tip,axis,radial,radius,seed) {
  const neck=madd(tip,axis,-1.19*radius)
  const y=cross(axis,radial)
  const rings=[[1,-.97],[1.13,.079],[.764,.801]]
  const start=mesh.position.length/3
  const high=clamp(.28+tip.y*2.97)
  const highLight=.77+.141*Math.sin(seed*4.92)
  const lit=clamp(.421+.369*axis.y+.268*dot(axis,unit(sub(tip,vec(0,.096,0)))))
  const value=(.821+.537*lit)*high*highLight
  const add=(q,k)=>{
    const p=bounded(q)
    mesh.position.push(p.x,p.y,p.z)
    const f=255*value*k
    const channel=c=>Math.min(255,Math.round(c*f))
    mesh.color.push(channel(.97),channel(.778),channel(.693),255)
  }
  for(let i=0;i<3;i++) {
    const [r,h]=rings[i]
    const center=madd(neck,axis,h*radius)
    for(let j=0;j<5;j++) {
      const a=TAU*(j+i*.253)/5
      const m=madd(scale(radial,Math.cos(a)),y,Math.sin(a))
      add(madd(center,m,r*radius),.36+i*.239+.087*m.y)
      const p=start+i*5+j,q=start+i*5+(j+1)%5
      if(i) mesh.index.push(p-5,q-5,p,p,q-5,q)
      if(i===2) mesh.index.push(p,q,start+15)
      else if(!i && j>0 && j<4) mesh.index.push(start,q,p)
    }
  }
  add(tip,1.041)
}

function bounded(p) {
  const d=sub(p,vec(0,.096,0))
  const size=Math.hypot(d.x,d.y,d.z)
  return size>.2188?madd(vec(0,.096,0),d,.2188/size):p
}

function tipsFor(mesh,offset,tips,a,b) {
  const d=unit(sub(b,a))
  for(let j=offset;j<offset+56;j+=4) {
    const h=madd(b,vec(tips[j],tips[j+1],tips[j+2]),.001)
    const along=Math.min(0,dot(sub(h,b),d))
    const axis=unit(sub(h,madd(b,d,along)))
    const radial=unit(cross(axis,Math.abs(axis.y)<.9?UP:vec(1)))
    swelling(mesh,h,axis,radial,.00125*tips[j+3],j)
  }
}

export function recruit(base,level) {
  const detail=level===0
  const {foot,roots,leaders,tips}=base===220?tight:open
  const mesh={position:[],color:[],index:[]}
  for(const data of [foot,roots,leaders]) {
    const at=i=>vec(data[i]*.001,data[i+1]*.001,data[i+2]*.001)
    for(let i=0;i<data.length;i+=11) {
      const isTop=data===leaders
      const rings=stations(at(i),at(i+3),at(i+6),.001*data[i+9],.001*data[i+10],isTop,detail)
      section(mesh,rings,detail?(isTop?9:7):level===1?7:4,i,isTop,detail)
      if(detail && isTop) tipsFor(mesh,56*i/11,tips,at(i+3),at(i+6))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(mesh.position,3))
  geo.setAttribute('color',new T.Uint8BufferAttribute(mesh.color,4,true))
  geo.setIndex(mesh.index)
  geo.computeVertexNormals()
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.612,metalness:0})
  material.color.setRGB(.40067,.36013,.32809)
  material.name='m02'
  return new T.Mesh(geo,material)
}
