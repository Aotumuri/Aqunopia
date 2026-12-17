import * as T from 'three'
import { deposits } from '../geometry/deposits.ts'
import { chimneys } from '../geometry/chimneys.ts'
import { vents } from '../world/vents.ts'
import { foundation } from '../geometry/carbonate.ts'
import { STRIDE } from '../geometry/mesh.ts'

const sources=new Map(Object.values(deposits).map(f=>[f.id,f]))

// Keep close views on the same physical shader while waiting for the
// first stream. The measured contours ship with the distant shadow.
function standIn(base) {
  const spring=vents.find(f=>f.id===base)
  const {vertices,indices}=spring?chimneys(spring.rows):foundation(sources.get(base).seed)
  const geo=new T.BufferGeometry()
  const count=vertices.length/STRIDE
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
  const color=new Uint8Array(count*4)
  for(let i=0;i<count;i++) {
    const at=i*STRIDE,j=3*i
    pos.set(vertices.subarray(at,at+3),j)
    normal.set(vertices.subarray(at+3,at+6),j)
    if(spring) {
      for(let k=0;k<3;k++) color[i*4+k]=vertices[at+6+k]*255
      color[i*4+3]=255
      continue
    }
    const up=.5+.5*normal[j+1]
    const chalk=Math.min(1,Math.max(0,up*1.14-.151))
    const k=(.484+.381*up)*255
    color[i*4]=k*(.411+.315*chalk)
    color[i*4+1]=k*(.242+.431*chalk)
    color[i*4+2]=k*(.211+.306*chalk)
    color[i*4+3]=255
  }
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3))
  geo.setAttribute('color',new T.BufferAttribute(color,4,true))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(indices),1))
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.746,metalness:.021})
  mat.name=spring?'m83':'m77'
  return new T.Mesh(geo,mat)
}

// Start the clock only if the viewer saw this substitute immediately
// before the stream arrived. Paused and revisited views are settled.
export function arrival(library,waiting,ready) {
  if(!ready) {
    waiting.used=library.frame
    waiting.shown=library.time
    waiting.arrived=undefined
    return 0
  }
  if(!waiting || waiting.shown===undefined) return 1
  if(waiting.arrived===undefined) {
    const delta=library.time-waiting.shown
    waiting.arrived=waiting.used===library.frame-1 && delta>0 && delta<=.27 ? library.time:-Infinity
  }
  const phase=(library.time-waiting.arrived)/.27
  if(phase>=0 && phase<1 && library.frame-waiting.used<=1) {
    waiting.used=library.frame
    return phase*phase*(3-2*phase)
  }
  waiting.shown=undefined
  return 1
}

// The fourth slot holds only local geometry. It expires with the usual
// records and never participates in the choice of a resident GLB.
export function expose(library,id,ready,offset,yaw,size,tint,pitch) {
  const base=id-id%10
  let waiting=library.records.get(base+3)
  if(!ready) waiting??=library.local(base+3,standIn(base))
  const weight=arrival(library,waiting,ready)
  if(weight===1) return false
  if(weight===0) return library.submit(waiting,offset,yaw,size,tint,pitch,false)
  library.submit(waiting,offset,yaw,size,tint,pitch,false,-weight,'arrival')
  return library.submit(ready,offset,yaw,size,tint,pitch,false,weight,'arrival')
}
