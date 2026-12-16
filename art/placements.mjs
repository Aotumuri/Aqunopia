import assert from 'node:assert/strict'

export const instancing='EXT_mesh_gpu_instancing'

// A source row in metres describes an anchor, uniform positive scale
// and a unit quaternion. The packed parent already restores the scale
// removed from template vertices. Express translations in that frame.
export function attachSites(g,sites,unit,encode) {
  assert(sites && typeof sites==='object' && !Array.isArray(sites))
  const todo=new Set(Object.keys(sites))
  assert(todo.size && Number.isFinite(unit) && unit>0)
  for(const node of g.nodes) {
    if(!todo.delete(node.name)) continue
    assert(Number.isInteger(node.mesh) && g.meshes[node.mesh]?.primitives.length===1)
    assert(!node.extensions && !node.translation && !node.rotation && !node.matrix)
    assert(node.scale?.every(x=>x===unit))
    const rows=sites[node.name]
    assert(Array.isArray(rows) && rows.length>0)
    const count=rows.length
    const offsets=new Float32Array(count*3),sizes=new Float32Array(count*3)
    const turns=new Int16Array(count*4)
    for(const [i,row] of rows.entries()) {
      assert(Array.isArray(row) && row.length===8 && row.every(Number.isFinite))
      const q=row.slice(4)
      assert(row[3]>0 && Math.abs(Math.hypot(...q)-1)<1.e-5)
      for(let j=0;j<3;j++){
        offsets[i*3+j]=row[j]/unit
        sizes[i*3+j]=row[3]
      }
      for(let j=0;j<4;j++) turns[i*4+j]=Math.round(32767*q[j])
    }
    assert(offsets.every(Number.isFinite) && sizes.every(v=>v>0 && Number.isFinite(v)))
    function add(values,width,rotation=false){
      const id=g.accessors.push({type:'VEC'+width,count,componentType:rotation?5122:5126,
        ...(rotation?{normalized:true}:{})})-1
      encode(id,values,values.BYTES_PER_ELEMENT*width,'ATTRIBUTES')
      return id
    }
    node.extensions={[instancing]:{attributes:{
      TRANSLATION:add(offsets,3),
      ROTATION:add(turns,4,true),
      SCALE:add(sizes,3),
    }}}
  }
  assert(!todo.size,'Unknown placement template')
}
