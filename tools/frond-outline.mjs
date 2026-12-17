import assert from 'node:assert/strict'

// Strip images, tangent space and unused texture coordinates. Retain
// the exact compressed position, index and articulation streams, so the
// first crown follows the same current even during a slow transfer.
const materials={62:['m06','m07','m08'],72:['m06','m07'],82:['m06','m07'],
  92:['m06','m07'],302:['m61','m62']}

export function frondOutline(id,bytes) {
  const expected=materials[id]
  if(!expected) return
  return streams(bytes,expected,id===62?.5:1)
}

export function bedOutline(bytes) {
  const end=20+bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,end))
  const scale=g.nodes[0].scale[0]
  assert(scale===.5 || scale===.75)
  const parts=streams(bytes,['m77'],scale)
  assert.equal(parts[0].length,6)
  return {scale,parts}
}

function streams(bytes,expected,scale) {
  const end=20+bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,end))
  assert.deepEqual(g.nodes,[{mesh:0,name:'g01',scale:[scale,scale,scale]}])
  const parts=g.meshes[0].primitives
  assert.deepEqual(parts.map(p=>g.materials[p.material].name),expected)
  return parts.map(part=>{
    const a=part.attributes,n=g.accessors[a.POSITION].count
    const m=g.accessors[part.indices].count
    const stream=(key,type,componentType,byteStride)=>{
      const index=key==='index'
      const acc=g.accessors[index?part.indices:a[key]]
      assert(acc.type===type && acc.componentType===componentType && !acc.byteOffset &&
        !!acc.normalized!==index && acc.count===(index?m:n) && acc.count<65536)
      const view=g.bufferViews[acc.bufferView].extensions.EXT_meshopt_compression
      assert(view.buffer===0 && view.count===acc.count && view.byteStride===byteStride &&
        !view.filter && view.mode===(index?'TRIANGLES':'ATTRIBUTES'))
      const start=end+8+(view.byteOffset??0)
      assert(start+view.byteLength<=bytes.length)
      return bytes.subarray(start,start+view.byteLength)
    }
    const shape=[n,m,stream('index','SCALAR',5123,2),stream('POSITION','VEC3',5122,8),
      stream('NORMAL','VEC3',5120,4),stream('COLOR_0','VEC4',5121,4)]
    if(a._HINGE!==undefined) {
      shape.push(stream('TEXCOORD_0','VEC2',5122,4))
      for(const joint of ['_HINGE','_FLEX1','_FLEX2','_TIP']) shape.push(stream(joint,'VEC4',5122,8))
    }
    return shape
  })
}

export function bundleOutlines(outlines) {
  const layout={},slices=[]
  for(const [id,parts] of Object.entries(outlines)) {
    layout[id]=parts.map(([n,m,...streams])=>{
      slices.push(...streams)
      return [n,m,...streams.map(t=>t.byteLength)]
    })
  }
  return {layout,content:Buffer.concat(slices)}
}
