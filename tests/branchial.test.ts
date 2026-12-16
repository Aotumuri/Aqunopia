import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, meshes, swimmer, T } from '../tools/skins.mjs'

// Test the front half of the actual ventral sheet. Projecting the skin
// along its normal loses a returning edge, so probe each triangle edge
// against neighboring folds in both directions.
function sheet(m,front=false) {
  const {position:p,uv,skinIndex:joint,skinWeight:w}=m.geometry.attributes
  const index=m.geometry.index.array
  const sample=new Map(),faces=[]
  const tips=new Map(),skin=new Map()
  for(let i=0;i<p.count;i++) {
    if(front ? p.getX(i)<.469 :
      p.getX(i)<-.05 || Math.abs(p.getZ(i))>.203 || uv.getY(i)>.37) continue
    // UV and tangent seams may emit the same skinned vertex twice.
    const key=[p.getX(i),p.getY(i),p.getZ(i)]
    for(let k=0;k<4;k++) key.push(joint.getComponent(i,k),w.getComponent(i,k))
    const site=key.join('/')
    if(!skin.has(site)) skin.set(site,new T.Vector3())
    sample.set(i,skin.get(site))
    for(let k=0;k<4;k++) {
      const n=Number(m.skeleton.bones[joint.getComponent(i,k)].name.slice(1))
      const weight=w.getComponent(i,k)
      if(n>=40 && weight>(tips.get(n)?.weight??0)) tips.set(n,{weight,i})
    }
  }
  if(!front) assert.equal(tips.size,10)
  for(let i=0;i<index.length;i+=3) {
    const a=sample.get(index[i]),b=sample.get(index[i+1]),c=sample.get(index[i+2])
    if(a && b && c) faces.push({a,b,c,i,bounds:new T.Box3()})
  }
  assert(faces.length>250)
  return {sample,faces,tips}
}

function inspect(m,front=false) {
  const {sample,faces,tips}=sheet(m,front)
  const ray=new T.Ray(),hit=new T.Vector3()
  function edge(p,q,f) {
    if((p===f.a || p===f.b || p===f.c) || (q===f.a || q===f.b || q===f.c)) return false
    const len=p.distanceTo(q)
    if(len<1e-7) return false
    ray.origin.copy(p)
    ray.direction.subVectors(q,p).multiplyScalar(1/len)
    if(!ray.intersectTriangle(f.a,f.b,f.c,false,hit)) return false
    const d=hit.distanceTo(p)
    return d<len-1e-6 && d>1e-6
  }
  function cuts(f,g) {
    return edge(f.a,f.b,g) || edge(f.b,f.c,g) || edge(f.c,f.a,g)
  }
  return function measure() {
    for(const [i,v] of sample) m.getVertexPosition(i,v)
    for(const f of faces) f.bounds.makeEmpty().expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c)
    faces.sort((a,b)=>a.bounds.min.x-b.bounds.min.x)
    for(let j=0;j<faces.length;j++) {
      const f=faces[j]
      for(let k=j+1;k<faces.length;k++) {
        const g=faces[k]
        if(g.bounds.min.x>f.bounds.max.x) break
        if(f.bounds.intersectsBox(g.bounds) && (cuts(f,g)||cuts(g,f))) {
          assert.fail('Intersecting skin at '+hit.toArray()+' between indices '+f.i+' and '+g.i)
        }
      }
    }
    if(front){
      let nearest=Infinity
      for(const [i,p] of sample) {
        const side=Math.sign(m.geometry.attributes.position.getZ(i))
        nearest=Math.min(nearest,side*p.z)
      }
      assert(nearest>.0008,'Opposite head fins must remain clear')
    }
    return Array.from(tips.values(),({i})=>sample.get(i).y)
  }
}

for(const id of [110,111,112]) test('all ten gills move without crossing the belly and the free head fins clear '+id,async()=>{
  const actor=swimmer(await load(id),id,()=>{})
  const piece=(name:string)=>meshes(actor.obj).find(m=>m.material.name===name)
  const gills=inspect(piece('m78')),lobes=inspect(piece('m04'),true)
  const stops=[]
  for(let i=0;i<12;i++) {
    const angle=i*Math.PI/6
    actor.pose({x:0,y:0,z:0},0,0,1,{beat:angle,bank:Math.sin(angle)*.55,effort:1,breath:angle})
    actor.obj.updateMatrixWorld(true)
    stops.push(gills())
    lobes()
  }
  for(let k=0;k<10;k++) {
    const h=stops.map(positions=>positions[k])
    assert(Math.max(...h)-Math.min(...h)>.0015)
  }
  actor.dispose()
})

test('pigmentation belongs to each live swimmer while maps and buffers are shared',async()=>{
  const root=await load(110)
  const map=new T.Texture()
  meshes(root).find(m=>m.material.name==='m78').material.map=map
  const make=()=>swimmer(root,110,()=>{})
  const a=make(),b=make()
  const part=actor=>meshes(actor.obj).find(m=>m.material.name==='m78')
  const x=part(a),y=part(b)
  assert.equal(x.geometry,y.geometry)
  assert.notEqual(x.material,y.material)
  assert.equal(x.material.map,map)
  assert.equal(y.material.map,map)
  let disposed=0,retired=false
  map.addEventListener('dispose',()=>retired=true)
  x.material.addEventListener('dispose',()=>disposed++)
  const pose=(actor,mark:number)=>actor.pose({x:0,y:0,z:0},0,0,1,{beat:mark,mark,bank:0,effort:1,breath:1})
  pose(a,.65)
  pose(b,3.2)
  assert.equal(x.material.mark.value,.65)
  pose(a,4.1)
  assert.equal(x.material.mark.value,4.1)
  assert.equal(y.material.mark.value,3.2)
  a.dispose()
  assert.equal(disposed,1)
  b.dispose()
  assert(!retired)
  map.dispose()
})
