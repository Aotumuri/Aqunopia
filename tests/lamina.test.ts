import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load,T } from '../tools/skins.mjs'
import { vec,smooth } from '../src/core/math.ts'
import { bladeTurn,branchingWake,shootRadius,solitaryWake } from '../src/geometry/wake.ts'
import { frondVisible } from '../src/world/kelp.ts'

const whole=vec(0,.5,0)
const drift=y=>Math.max(0,y)*Math.hypot(.035+.047+.0036,.024+.006)
const joints=['_hinge','_flex1','_flex2','_tip']
const counts={70:73,80:30,90:74,300:32}

// Maximum distance from target as the arm turns by at most angle in
// either direction about the local vertical. The worst orientation
// lies at a limit or directly opposite the target.
function sweptDistance(v:InstanceType<typeof T.Vector3>,pin:InstanceType<typeof T.Vector3>,target:ReturnType<typeof vec>,angle:number) {
  const x=v.x-pin.x,z=v.z-pin.z,a=target.x-pin.x,b=target.z-pin.z
  const start=Math.atan2(Math.abs(x*b-z*a),x*a+z*b)
  const limit=Math.min(Math.PI,start+angle)
  const d=x*x+z*z+a*a+b*b-2*Math.hypot(x,z)*Math.hypot(a,b)*Math.cos(limit)
  return Math.sqrt(Math.max(0,d)+(v.y-target.y)**2)
}

// A sweep is only active when the viewer is close to the supporting
// stipe or the moving three-segment centre line. Check one sphere can
// enclose all four knots at once, hence also any interpolated contact.
function checkSpan([pin,a,b,tip],scale,envelopes) {
  const knots=[pin,a,b,tip]
  const supplements=knots.map((v,j)=>scale*(
    (j>=1?.127*v.distanceTo(pin):0)+(j>=2?.205*v.distanceTo(a):0)+(j>=3?.26*v.distanceTo(b):0)))
  const far=p=>Math.max(...knots.map((q,i)=>q.distanceTo(p)+supplements[i]))
  assert(far(pin)<bladeTurn.extent)
  assert(far(whole)+drift(pin.y)<shootRadius)
  assert(envelopes.some(({p,r})=>far(p)+drift(pin.y)<=r))
}

function blades(part,id,envelopes) {
  const a=part.geometry.attributes
  const strap=id>=300,scale=strap?.782:1
  const leaves=new Map()
  for(let i=0;i<a.position.count;i++) {
    const read=k=>new T.Vector3().fromBufferAttribute(a[k],i).applyMatrix4(part.matrixWorld)
    const v=read('position'),rig=joints.map(read)
    const [pin,first,second]=rig
    const from=a._flex1.getW(i),to=a._flex2.getW(i)
    const t=(from-a.uv.getY(i))/(from-to)
    assert(t>=0 && t<=1 && from>to)
    const key=pin.toArray().join(',')
    const controls=rig.flatMap((v,k)=>[...v.toArray(),a[joints[k]].getW(i)]).join(',')
    if(!leaves.has(key)) {
      checkSpan(rig,scale,envelopes)
      leaves.set(key,{controls,start:false,end:false})
    }
    const leaf=leaves.get(key)
    assert.equal(controls,leaf.controls)
    leaf.start||=t===0
    leaf.end||=t===1

    // The angle of each rotation bounds its chord. A longitudinal
    // wave rotates the distal part first, then carries it downstream.
    const arm=v.distanceTo(pin),u=v.distanceTo(first),w=v.distanceTo(second)
    const turn=scale*(.127*smooth(0,.156,t)*arm+.205*smooth(.202,.509,t)*u+.26*smooth(.534,.853,t)*w)
    const pull=smooth(.826,.947,pin.y)
    const rise=turn*(1-pull)/Math.hypot(1-pull,(strap?.58:.12)+pull)
    const length=arm+.205*u+.26*w
    const pitch=a._tip.getW(i)
    assert(pitch>=0 && length<bladeTurn.lever)
    assert(v.y+rise+pitch*length<1)
    const distance=p=>sweptDistance(v,pin,p,bladeTurn.angle)+turn+drift(pin.y)
    assert(envelopes.some(({p,r})=>distance(p)<=r))
    assert(distance(whole)<shootRadius)
  }
  assert.equal(leaves.size,counts[id-id%10])
  for(const {start,end} of leaves.values()) assert(start && end)
}

test('articulated fronds preserve their span, surface limit and visibility at every tier',async()=>{
  for(const wake of [branchingWake,solitaryWake]) assert(bladeTurn.radius2<=wake.radius2)
  for(const id of [70,71,72,80,81,82,90,91,92,300,301,302]) {
    const root=await load(id)
    root.updateMatrixWorld(true)
    const envelopes=[]
    const view={eye:vec(20,10,1),visible:(p,r)=>{ envelopes.push({p,r});return false }}
    frondVisible(view,vec(),1,0,id-id%10 as 70|80|90|300)
    assert.equal(envelopes.length,id<80 || (id>=90 && id<300)?5:4)
    root.traverse(part=>{
      if(!part.isMesh) return
      const a=part.geometry.attributes
      assert.equal(!!a._hinge,['m06','m61'].includes(part.material.name))
      if(a._hinge) return blades(part,id,envelopes)
      for(let i=0;i<a.position.count;i++) {
        const v=new T.Vector3().fromBufferAttribute(a.position,i).applyMatrix4(part.matrixWorld)
        assert(v.y<=1 && v.distanceTo(whole)+drift(v.y)<shootRadius)
        assert(envelopes.some(({p,r})=>v.distanceTo(p)+drift(v.y)<=r))
      }
    })
  }
})
