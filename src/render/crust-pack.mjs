import { MeshoptDecoder } from 'meshopt'
import { smooth } from '../core/math.ts'
import { heightLimit, spreadLimit } from '../geometry/reefstone.ts'
import { Mat, STRIDE } from '../geometry/mesh.ts'
import { MeshPack } from './mesh-pack.mjs'

function decode(bytes,n,type,stride,mode='ATTRIBUTES') {
  const out=new type(n*stride)
  MeshoptDecoder.decodeGltfBuffer(new Uint8Array(out.buffer),n,stride*type.BYTES_PER_ELEMENT,bytes,mode)
  return out
}

// Decode only the tier about to be submitted. Its ordinary instanced
// mesh owns the result, so it can be retired with the other batches.
function coating([count,m,faces,points,normals,color],scale) {
  const index=decode(faces,m,Uint16Array,1,'TRIANGLES')
  const positions=decode(points,count,Int16Array,4)
  const axes=decode(normals,count,Int8Array,4)
  const tones=decode(color,count,Uint8Array,4)
  const vertices=new Float32Array(count*STRIDE)
  for(let i=0;i<count;i++) {
    const t=i*STRIDE
    for(let j=0;j<3;j++) {
      const k=4*i+j
      vertices[t+j]=positions[k]*scale/32767
      vertices[t+j+3]=Math.max(-1,axes[k]/127)
      vertices[t+j+6]=tones[k]/255
    }
    const h=vertices[t+1]
    if(h>heightLimit || Math.hypot(vertices[t],vertices[t+2])>spreadLimit) throw Error('Outside coating')
    vertices[t+9]=Mat.crust
    vertices[t+10]=h
    vertices[t+11]=vertices[t+4]
    vertices[t+13]=1
  }
  if(index.some(i=>i>=count)) throw Error('Invalid bank index')
  return {vertices,indices:new Uint32Array(index)}
}

export class CrustPack extends MeshPack {
  // Start a transfer on the first visible bank. Only animate arrival
  // during uninterrupted travel. A restored clock may go backwards.
  rise() {
    const {time,frame}=this.library
    if(this.seen===frame) return this.amount
    const continuous=frame===this.seen+1 && time>=this.previous
    this.seen=frame
    this.previous=time
    if(!this.shapes) {
      this.request()
      this.arrived=undefined
      this.waiting=time
      return this.amount=0
    }
    if(!continuous) this.arrived=-Infinity
    if(this.arrived===undefined) this.arrived=time>this.waiting?this.waiting:-Infinity
    return this.amount=smooth(0,.46,time-this.arrived)
  }

  geometry(id) {
    const parts=this.shapes?.[id]
    if(!parts) return
    try { return coating(parts[0],this.source.scales[id]) }
    catch { this.reject() }
  }
}
