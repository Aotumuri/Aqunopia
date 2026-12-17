import * as T from 'three'
import { livingRim } from './rim.mjs'
import { clamp,cross,distance,madd,mix,sub,TAU,unit,UP,vec } from '../core/math.ts'
import { domes,fork,table } from '../geometry/stems.ts'

const frames={
  10:[fork,.572,.364,.062,.058],
  230:[table,.392,.211,.184,.097],
  240:[domes,.194,.158,.369,.093],
}

// Follow the same bifurcations as the sculpt while its surface is still
// arriving. The lower support is broad. A terminal has a paler growth
// edge, a slight waist at the neck and a small oral depression.
function shoot(mesh,p,q,r,tip,sides,step,angle) {
  const {pos,color,uv,index,base,pigment}=mesh
  const length=distance(p,q),d=unit(sub(q,p))
  const u=unit(cross(d,Math.abs(d.y)<.91?UP:vec(1))),v=cross(d,u)
  const bow=r*Math.sin(13.4*angle)*.32
  const shrink=base===240?.977:.987
  const [,red,g,b]=pigment
  const vScale=.414/Math.max(.116,length+.801*r)
  const v0=.173+.029*Math.sin(angle)
  let previous=mesh.next
  function cap(a,b,c) {
    index[mesh.write++]=previous+a
    index[mesh.write++]=previous+b
    index[mesh.write++]=previous+c
  }
  let side=false
  function row(t,w,k,light) {
    const origin=madd(madd(p,d,t),v,bow*k)
    const first=mesh.next
    for(let i=0;i<sides;i++) {
      const a=angle+TAU*i/sides+k*.23
      const c=Math.cos(a),s=Math.sin(a)
      const scale=w*r*(.987+.119*Math.cos(3*a-2.753*t))
      const x=origin.x+scale*(c*u.x+s*v.x)
      const y=origin.y+scale*(c*u.y+s*v.y)
      const z=origin.z+scale*(c*u.z+s*v.z)
      // Stay inside the living colony when a wide ring meets an elbow.
      const point=mesh.next++
      pos[3*point]=x*shrink
      pos[3*point+1]=.127+(y-.127)*shrink
      pos[3*point+2]=z*shrink
      if(uv){
        uv[2*point]=angle+scale*(13.7*c+5.41*s)
        uv[2*point+1]=v0+vScale*(t+.44*r)
      }
      const h=clamp(y*(base===10?1.913:3.156))
      const upper=.542+.311*h+.224*(c*u.y+s*v.y)
      const wear=Math.sin(x*126.3+y*92.7+z*179.1)
      const exposure=.978+.243*wear
      const open=base===230?.608+.399*clamp((y-.141)*3.2+Math.hypot(x,z)*1.62):1
      const gain=255*(uv?.472:.297)*upper*(.62+.39*h)*exposure*open
      const fade=clamp(light*1.087)*.746
      const crust=clamp((base===230?1.7:1.02)-2.33*h+.192*wear)
      color[point*4]=gain*mix(mix(red,.389,crust),base===240?.714:.981,fade)
      color[point*4+1]=gain*mix(mix(g,.536,crust),base===10?.916:.747,fade)
      color[point*4+2]=gain*mix(mix(b,.398,crust),base===240?.967:.753,fade)
      color[point*4+3]=255
      if(side) {
        const j=(i+1)%sides
        index[mesh.write++]=previous+i
        index[mesh.write++]=previous+j
        index[mesh.write++]=first+i
        index[mesh.write++]=first+i
        index[mesh.write++]=previous+j
        index[mesh.write++]=first+j
      } else if(i>1) cap(0,i,i-1)
    }
    previous=first
    side=true
  }
  row(-.44*r,tip?1.28:.917,0,0)
  if(step===0 || tip && step===1) row(length*.43,tip?1.047:.876,1,.173)
  if(tip && !step) row(length*.782,.817,.667,.437)
  const end=length+r*(tip?-.086:.361)
  row(end,tip?.457:.633,0,tip?.931:0)
  if(tip && !step) row(end+.051*r,.236,0,.207)
  for(let i=2;i<sides;i++) cap(0,i-1,i)
}

function retained(w,base,level) {
  return level!==2 || base!==230 || w>0 || w<=-7
}

// Allocate once. A capped sweep with v vertices needs 2v-4 triangles.
function buffers(base,level,sides,pigment) {
  let n=36,count=1
  const data=pigment[0]
  for(let i=6;i<data.length;i+=7) {
    if(!retained(data[i],base,level)) continue
    n+=sides*(data[i]<0?[5,3,2][level]:level?2:3)
    count++
  }
  return {base,pigment,pos:new Float32Array(n*3),index:new Uint16Array(6*(n-2*count)),
    color:new Uint8ClampedArray(n*4),uv:level?null:new Float32Array(n*2),next:0,write:0}
}

export function sprig(base,level) {
  const pigment=frames[base],data=pigment[0]
  const sides=level===2?3:level===1?4:base===230?6:9
  const mesh=buffers(base,level,sides,pigment)
  const at=i=>vec(.002*data[i],.002*data[i+1],.002*data[i+2])
  const skirt=base===10?.069:base===230?.139:.167
  shoot(mesh,vec(0,-.02,0),vec(0,pigment[4],0),skirt,false,12,0,0)
  for(let i=0;i<data.length;i+=7) {
    const a=data[i+6],tip=a<0
    if(!retained(a,base,level)) continue
    const scale=level===2 && tip?1.14:1
    shoot(mesh,at(i),at(i+3),Math.abs(a)*.001*scale,tip,sides,level,i*.43711)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(mesh.pos,3))
  geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(mesh.color.buffer),4,true))
  if(mesh.uv) geo.setAttribute('uv',new T.BufferAttribute(mesh.uv,2))
  geo.setIndex(new T.BufferAttribute(mesh.index,1))
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({...(mesh.uv && livingRim()),vertexColors:true,roughness:.657})
  mat.name='m02'
  return new T.Mesh(geo,mat)
}
