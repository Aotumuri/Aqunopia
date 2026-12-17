import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distance, madd, scale, vec } from '../src/core/math.ts'
import { boundary } from '../src/world/colonies.ts'
import { facet, free, Obstacles, separation, sweep } from '../src/world/solids.ts'
import { garden } from '../src/geometry/garden.ts'
import { STRIDE } from '../src/geometry/mesh.ts'

function trial(model:'boulder'|'pillar',size:number) {
  const p=vec(-2.451,-124,6.813),yaw=1.274
  const a={p,yaw,size,model,fixed:true,phase:1,pitch:0,tone:1,priority:0}
  const solid=boundary(a)!
  assert(solid.surface)
  const obstacles=new Obstacles(),space={floor:()=>-180,obstacles,surface:0}
  obstacles.include([solid],true)
  const c=size*Math.cos(yaw),s=size*Math.sin(yaw)
  function mesh(lod:number) {
    const {vertices:v,indices}=garden[model](lod)
    const points=[]
    for(let i=0;i<v.length;i+=STRIDE) {
      const q=vec(p.x+c*v[i]+s*v[i+2],p.y+size*v[i+1],p.z+c*v[i+2]-s*v[i])
      assert(separation(solid,q)<=0)
      points.push(q)
    }
    const faces=[]
    for(let i=0;i<indices.length;i+=3) {
      faces.push(facet(points[indices[i]],points[indices[i+1]],points[indices[i+2]]))
    }
    return faces
  }
  const faces=[0,1,2].map(mesh)
  assert(separation(solid,p)<0)
  const distances=[]
  for(let i=0;i<120;i++) {
    const y=(i+.5)/60-1,h=Math.sqrt(1-y*y)
    const dir=vec(Math.cos(2.399963*i)*h,y,Math.sin(2.399963*i)*h)
    assert(separation(solid,madd(p,dir,size*.29))<0)
    let eye=madd(p,dir,size*1.58+.54)
    for(let step=0;step<200;step++){
      const q=sweep(space,eye,scale(dir,-.064))
      const hit=separation(solid,q)<.2905 || distance(q,eye)<.02
      eye=q
      if(hit) break
    }
    assert(free(space,eye,.29))
    const gaps=faces.map(group=>group.reduce((d,t)=>Math.min(d,separation(t,eye)),Infinity))
    const closest=Math.min(...gaps)
    assert(closest>=.29 && closest<.32)
    assert(Math.abs(separation(solid,eye)-closest)<.00002)
    distances.push(gaps[0])
  }
  // The near drawing also has to be reachable. Earlier broad bounds
  // covered more than a metre of open water beside some recesses.
  distances.sort((a,b)=>a-b)
  assert(distances[60]<.32 && distances[108]<.49)
}

for(const model of ['boulder','pillar'] as const) test(model+' has closed, approachable faces at all three cuts',()=>{
  for(const size of [1.945,5.274]) trial(model,size)
})
