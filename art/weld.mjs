// Merge only identical packed vertex records. Blender can split a corner
// for a UV seam or hard edge that no longer differs after quantization.
// Include every stream sharing an index, even across mirrored primitives.
import assert from 'node:assert/strict'

function rows(streams,n) {
  const width=streams.reduce((sum,a)=>sum+a.stride,0)
  const bytes=Buffer.alloc(n*width)
  let start=0
  for(const {values,stride} of streams) {
    assert.equal(values.byteLength,n*stride)
    const src=Buffer.from(values.buffer,values.byteOffset,values.byteLength)
    for(let i=0;i<n;i++) src.copy(bytes,i*width+start,i*stride,(i+1)*stride)
    start+=stride
  }
  return i=>bytes.toString('latin1',i*width,(i+1)*width)
}

function weld(group,accessors,streams) {
  const id=group[0].indices
  const attrs=group.flatMap(p=>Object.values(p.attributes))
  const n=accessors[attrs[0]].count
  const key=rows(attrs.map(i=>streams.get(i)),n)
  const table=new Map(),index=new Uint32Array(n)
  for(let i=0;i<n;i++) {
    const k=key(i)
    if(!table.has(k)) table.set(k,table.size)
    index[i]=table.get(k)
  }
  const count=table.size
  if(count===n) return index
  for(const a of attrs) {
    const v=streams.get(a),src=v.values
    const step=v.stride/src.BYTES_PER_ELEMENT
    for(let i=0;i<n;i++) if(index[i]!==i)
      src.copyWithin(index[i]*step,i*step,(i+1)*step)
    v.values=src.subarray(0,count*step)
    accessors[a].count=count
  }
  const v=streams.get(id),a=accessors[id]
  const Type=count<=65535?Uint16Array:Uint32Array
  v.values=Type.from(v.values,i=>index[i])
  v.stride=Type.BYTES_PER_ELEMENT
  a.componentType=v.stride===2?5123:5125
  if(a.min) a.min=[0]
  if(a.max) a.max=[count-1]
  return index
}

export function weldRigid(primitives,accessors,streams,write) {
  const remaps=new Map()
  for(const [id,group] of Map.groupBy(primitives,p=>p.indices))
    remaps.set(id,weld(group,accessors,streams))
  for(const [id,{values,stride,mode}] of streams) write(id,values,stride,mode)
  return primitives.map(p=>remaps.get(p.indices))
}
