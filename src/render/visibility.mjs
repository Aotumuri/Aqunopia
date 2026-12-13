// Materials normally belong to the library. A swimmer entering the
// transition band needs its own opacity without mutating a neighbour.
export function visibility(root,blend) {
  const parts=[]
  root.traverse(mesh=>{
    if(mesh.isMesh) parts.push({mesh,solid:mesh.material})
  })
  function local(m) {
    const copy=m.clone()
    copy.onBeforeRender=m.onBeforeRender
    copy.onBeforeCompile=m.onBeforeCompile
    copy.customProgramCacheKey=m.customProgramCacheKey
    // Opaque skin uses opacity as optical contrast, retaining its own
    // depth and occlusion. Thin bells use ordinary alpha blending.
    if(blend){copy.transparent=true;copy.depthWrite=false}
    return copy
  }
  return {
    set(detail=1){
      for(const p of parts) {
        if(detail===1) p.mesh.material=p.solid
        else {
          const m=p.fading??=local(p.solid)
          m.opacity=detail
          p.mesh.material=m
        }
      }
    },
    dispose(){ for(const part of parts) part.fading?.dispose() },
  }
}
