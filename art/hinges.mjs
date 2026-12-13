import assert from 'node:assert/strict'

// Recover each continuous sheet before meshopt reorders the vertices.
// The V coordinate decreases from its attachment to its ragged end.
// Store one local rotation centre and the azimuth of the leaf per island.
// The repeated words compress well, with no topology walk at load time.
export function hinges(source,primitive,faces,remap,scale) {
  const {attributes,material}=primitive
  const names=source.g.materials.map(m=>m.name)
  if(names.length!==2 || !['m06','m61','m65'].includes(names[material])) return
  const pos=source.array(attributes.POSITION,Float32Array)
  const uv=source.array(attributes.TEXCOORD_0,Float32Array)
  const ids=Uint32Array.from(remap,(_,i)=>i)
  const root=i=>ids[i]===i?i:ids[i]=root(ids[i])
  for(let k=0;k<faces.length;k+=3) {
    const a=root(faces[k])
    for(let m=1;m<=2;m++) ids[root(faces[k+m])]=a
  }
  const leaves=Map.groupBy(remap.keys(),root)
  const hinges=new Int16Array(remap.length*4)
  for(const leaf of leaves.values()) {
    let min=Infinity,max=-Infinity
    for(const i of leaf) {
      min=Math.min(min,uv[2*i+1])
      max=Math.max(max,uv[2*i+1])
    }
    assert(max-min>.99,'Unattached sheet fragment of '+leaf.length)
    const centre=v=>{
      const edge=leaf.filter(i=>uv[2*i+1]===v)
      return [0,1,2].map(d=>edge.reduce((s,i)=>s+pos[3*i+d],0)/(scale*edge.length))
    }
    const [x,y,z]=centre(max),[tx,,tz]=centre(min)
    const a=Math.atan2(tz-z,tx-x)/Math.PI
    const pin=[x,y,z,a].map(n=>Math.round(32767*n))
    for(const i of leaf) hinges.set(pin,remap[i]*4)
  }
  return hinges
}
