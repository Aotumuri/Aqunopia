import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js'
import { sculpture } from '../art/bounds.mjs'
import { vec, cross, distance, dot, madd, sub, unit } from '../src/core/math.ts'
import { garden } from '../src/geometry/garden.ts'
import { STRIDE } from '../src/geometry/mesh.ts'
import { core, hidden, screens, upright } from '../src/world/umbra.ts'
import { crown, faceAt, outermost, rings, sectors, stoneSeeds } from '../src/world/limestone.ts'
import { bushes, footholds } from '../src/world/pocillopora.ts'
import { facet, separation } from '../src/world/solids.ts'
import type { Renderer } from '../src/render/renderer.ts'
import type { Plant } from '../src/world/garden.ts'

const ledge=(phase:number):Plant=>({
  p:vec(0,-7,0),model:'boulder',size:1,fixed:true,priority:0,tone:1,phase,yaw:.5,pitch:0,
})
const family=[['crest',1],['lip',3],['knoll',5]] as const

test('each occluder fits inside every rendered layer of the continuous rock',()=>{
  for(const [name,phase] of family) {
    const {radius}=core(ledge(phase))!
    for(let lod=0;lod<3;lod++) {
      const {vertices:v,indices:t}=garden[name](lod)
      function point(i:number) {
        const k=t[i]*STRIDE
        return vec(v[k],v[k+1]/upright,v[k+2])
      }
      for(let i=0;i<rings[lod]*sectors[lod]*6;i+=3) {
        const a=point(i),b=point(i+1),c=point(i+2)
        const axis=cross(sub(b,a),sub(c,a))
        // The continuous face is radial. A reversed triangle here
        // folds the relief back onto itself at a fracture.
        if(dot(axis,axis)>1e-18) assert(dot(axis,a)>0,name+' overturned at '+i)
        const triangle=facet(a,b,c)
        assert(separation(triangle,vec())>radius,name+' core escaped its surface')
      }
    }
  }
})

test('oblique settlement rays agree with vertical coverage of the same geometry',()=>{
  for(const seed of Object.values(stoneSeeds)) {
    for(let i=-8;i<=8;i++)for(let j=-7;j<=7;j++) {
      const x=i*.134+.017,z=j*.142+.021,y=crown(seed,x,z)
      const height=outermost(seed,vec(x,-1,z),vec(0,1,0),2)
      if(!isFinite(y)) assert.equal(height,0)
      else assert(Math.abs((height-1)-y)<1e-7)
    }
  }
})

test('short grazing and reversed attachment rays retain a known hit at the segment end',()=>{
  for(const seed of Object.values(stoneSeeds)) {
    for(let i=0;i<120;i++) {
      const {p,n}=faceAt(seed,.02137+i*.3173,.143+(i*.17231)%.747)
      for(const sign of [-1,1]) {
        const d=unit(vec(sign,.487*Math.sin(i*2.3),.711*Math.cos(i)))
        if(Math.abs(dot(d,n))<.06) continue
        const reach=.000053+i*.0029
        const from=madd(p,d,-reach)
        // Another face may be just past this one. Stop within a micron.
        const hit=outermost(seed,from,d,reach+1e-6)
        assert(hit>=reach-1e-9 && hit<=reach+1e-6)
      }
    }
  }
})

test('a tilted colony sits on its axis and every detail fits the same sphere',async()=>{
  await MeshoptDecoder.ready
  for(const id of [220,221,222,4120,4121,4122]) {
    let count=0
    sculpture(id,(x:number,y:number,z:number)=>{
      assert(Math.hypot(x,y-.096,z)<.219)
      count++
    })
    assert(count>500)
  }
  for(const [,phase] of family) {
    const list=footholds(ledge(phase),()=>-7)
    assert(list.length>1)
    for(const b of list) {
      const c=Math.sin(b.pitch)
      const axis=vec(c*Math.sin(b.yaw),Math.cos(b.pitch),c*Math.cos(b.yaw))
      assert(distance(b.center,madd(b.p,axis,.096*b.size))<1e-8)
    }
  }
})

test('a hidden bush still casts but does not enter the observer list',()=>{
  const eye=vec(0,0,4),records:boolean[]=[]
  const r={eye,canvas:{height:810},sy:.77,visible:()=>true,casts:()=>true,
    assets:{
      instance:(...args:unknown[])=>{records.push(Boolean(args.at(-1)));return true},
      budding:()=>{records.push(false);return true},
    }} as unknown as Renderer
  const cones=screens([{p:vec(),radius:1}],r)
  assert(hidden(cones,vec(0,0,-1),.17))
  assert(!hidden(cones,vec(0,0,.5),.07))
  assert(!hidden(cones,vec(1.2,0,-1),.2))
  const list=[-1,1].map(z=>({support:{...ledge(1),seed:946},p:vec(0,0,z),center:vec(0,.096,z),size:1,yaw:0,pitch:0,color:[1,1,1] as const}))
  const seen:typeof list=[]
  bushes(r,list,1,cones,seen)
  assert.deepEqual(records,[true,false])
  assert.deepEqual(seen,[list[1]])
  r.assets.budding=()=>false
  seen.length=0
  bushes(r,list,1,cones,seen)
  assert.equal(seen.length,0,'no observation of a pending asset')
})

test('both coral growth forms keep their anchor and pose across tier transitions',()=>{
  const trace:{id:number,cut:number}[]=[]
  for(const open of [true,false]) {
    const base=open?4120:220
    const host=ledge(1),support={...host,seed:946}
    const b={support,p:vec(0,-.096,0),center:vec(),yaw:1.39,pitch:.56,size:1,open,color:[1,.93,.84] as const}
    const eye=vec(0,0,1)
    const r={eye,canvas:{height:810},sy:.77,visible:()=>true,
      assets:{budding:(id:number,cut:number,p:ReturnType<typeof vec>,yaw:number,
        size:number,tint:number[],flow:boolean,pitch:number)=>{
        assert.equal(p.y,b.p.y)
        assert.equal(yaw,b.yaw)
        assert.equal(pitch,b.pitch)
        assert.equal(size,1)
        assert.equal(tint,b.color)
        assert.equal(flow,false)
        assert(cut>=0 && cut<1)
        trace.push({id,cut})
        return true
      }},
    } as unknown as Renderer
    for(const width of [35,88,149,211,260]) {
      eye.z=.219*810/(.77*width)
      const seen:typeof b[]=[]
      bushes(r,[b],1,[],seen)
      assert.equal(seen[0],b)
    }
    assert.deepEqual(trace.map(a=>a.id),[base+2,base+1,base+1,base,base])
    for(const [i,t] of trace.entries()) assert(Math.abs(t.cut-(i%2?.5:0))<1e-7)
    trace.length=0
  }
})
