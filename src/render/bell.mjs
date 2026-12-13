import { squeeze } from '../life/pulse.ts'

// Each spoke has two hinge lines. Beyond the lip, the suspended
// filaments counter-rotate and drift behind the body in the water.
export function undulate(turn,{beat,breath,effort}) {
  const flow=Math.min(1.5,effort)
  const strength=.84+.23*flow
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,s=Math.sin(a),c=Math.cos(a)
    const t=beat+.094*s+.067*Math.cos(3*a+breath)
    const inner=(squeeze(t)-.26)*.203*strength
    const outer=(squeeze(t-.442)-.18)*.374*strength
    const bend=(id,k,drag=0)=>turn(id+j,s*k,0,-c*k-drag)
    bend(1,inner)
    bend(17,outer)
    const sink=inner+outer
    bend(33,-sink*.814+.057*Math.sin(t-.77),.064*flow)
    bend(49,-sink*.214+.164*Math.cos(t-1.64+a),.073*flow+.147*Math.sin(breath+a))
    bend(65,.233*Math.sin(t-2.78+a)+.116*Math.cos(breath*.773-2*a),.173*Math.cos(t-.417*a))
  }
  for(let j=0;j<4;j++){
    const a=(j+.5)*Math.PI*.5
    for(let i=0;i<3;i++){
      const bend=.092*Math.sin(beat-.792*i+.347*j)+.047*Math.cos(a+breath)
      turn(81+3*j+i,Math.sin(a)*bend,.091*Math.sin(.77*breath+i+a),-Math.cos(a)*bend-.057*flow)
    }
  }
}

// Materials normally belong to the library. A swimmer entering the
// transition band needs its own opacity without mutating a neighbour.
export function fadeBell(root) {
  const parts=[]
  root.traverse(mesh=>{
    if(mesh.isMesh) parts.push({mesh,solid:mesh.material})
  })
  function translucent(m) {
    const copy=m.clone()
    copy.onBeforeRender=m.onBeforeRender
    copy.onBeforeCompile=m.onBeforeCompile
    copy.customProgramCacheKey=m.customProgramCacheKey
    copy.transparent=true
    copy.depthWrite=false
    return copy
  }
  return {
    set(detail=1){
      for(const p of parts) {
        if(detail===1) p.mesh.material=p.solid
        else {
          const m=p.fading??=translucent(p.solid)
          m.opacity=detail
          p.mesh.material=m
        }
      }
    },
    dispose(){ for(const part of parts) part.fading?.dispose() },
  }
}
