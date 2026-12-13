import assert from 'node:assert/strict'

// Recover each continuous sheet before meshopt reorders the vertices.
// The V coordinate decreases from its attachment to its ragged end.
// Store a common rest curve and the azimuth of each leaf per island.
// The repeated words compress well, with no topology walk at load time.
export function hinges(source,primitive,faces,remap,scale,uvScale) {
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
  const rig={_HINGE:hinges,_FLEX1:new Int16Array(hinges.length),_FLEX2:new Int16Array(hinges.length)}
  const palm=names[material]==='m65'
  if(!palm) rig._TIP=new Int16Array(hinges.length)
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
    // Ignore extra teeth added to a margin between the regular rows.
    // Interpolate the same arc stations before and after reduction.
    const groups=Map.groupBy(leaf,i=>uv[2*i+1])
    const width=Math.max(...Array.from(groups.values(),g=>g.length))
    const rows=Array.from(groups.keys()).filter(v=>
      v===min || v===max || groups.get(v).length>=Math.min(3,width)).sort((a,b)=>a-b)
    const low=palm && y<.39?.2:0.
    function station(out,f,endpoint) {
      const v=max-(low+f*(1-low))*(max-min)
      const k=rows.findIndex(u=>u>=v)
      assert(k>0)
      const l=rows[k-1],r=rows[k]
      const a=centre(l),b=centre(r)
      const xyz=a.map((x,i)=>x+(b[i]-x)*(v-l)/(r-l))
      // Long blades can wrap their map five times with an offset.
      // Carry both packed endpoints so the shader only sees age.
      const value=[...xyz,palm?f:endpoint/uvScale].map(x=>Math.round(x*32767))
      assert(value.every(x=>Math.abs(x)<=32767))
      for(const i of leaf) out.set(value,remap[i]*4)
      return value
    }
    const first=station(rig._FLEX1,.353,max)
    const second=station(rig._FLEX2,.693,min)
    if(!palm) {
      assert(scale===1)
      const lift=verticalLimit(leaf,pos,pin,first,second,names[material]==='m61')
      const edge=[...centre(min),lift].map(x=>Math.round(x*32767))
      for(const i of leaf) rig._TIP.set(edge,remap[i]*4)
    }
  }
  return rig
}

// The wave can already raise a submerged blade before contact. Reserve
// this much height, using the packed coordinates and maximum angles.
// A unit of additional tilt can lift any point by at most that radius.
// Apply one common limit to the whole sheet to avoid stretching its tip.
function verticalLimit(leaf,positions,pin,first,second,strap) {
  const height=pin[1]/32767
  const t=Math.min(1,Math.max(0,(height-.826)/.121)),surf=t*t*(3-2*t)
  const ascent=(1-surf)/Math.hypot(1-surf,(strap?.58:.12)+surf)
  let angle=1.
  for(const i of leaf) {
    const [x,y,z]=[0,1,2].map(k=>Math.round(32767*positions[3*i+k]))
    const span=p=>Math.hypot(p[0]-x,p[1]-y,p[2]-z)
    const arms=(.205*span(first)+.26*span(second))/32767
    const r=span(pin)/32767+arms
    const rise=ascent*(.127*span(pin)/32767+arms)
    assert(r<.22)
    angle=Math.min(angle,(.99984-y/32767-rise)/Math.max(.00001,r))
  }
  assert(angle>=0)
  return angle
}
