import * as T from 'three'

// Clone the bone tree exactly once per swimmer. Material groups share this
// pose and a single bone texture, but geometry and maps stay in the library.
function cloneSkin(root,account) {
  const obj=root.clone(true)
  const sources=[],pairs=new Map(),skins=new Map()
  root.traverse(o=>sources.push(o))
  let i=0
  obj.traverse(o=>pairs.set(sources[i++],o))
  let bytes=0
  for(const [src,dst] of pairs) {
    if(!src.isSkinnedMesh) continue
    const source=src.skeleton
    let skin=skins.get(source)
    if(!skin) {
      skin=new T.Skeleton(source.bones.map(b=>pairs.get(b)),source.boneInverses.map(m=>m.clone()))
      skin.computeBoneTexture()
      skins.set(source,skin)
      bytes+=skin.boneTexture.image.data.byteLength
    }
    dst.bind(skin,src.bindMatrix)
    dst.frustumCulled=false
    if(dst.material.transparent) dst.material.depthWrite=false
  }
  account(bytes)
  obj.updateMatrixWorld(true)
  return {
    obj,
    dispose(){
      obj.removeFromParent()
      for(const s of skins.values()) s.dispose()
      account(-bytes)
    },
  }
}

export function swimmer(root,id,account) {
  const {obj,dispose}=cloneSkin(root,account)
  const joints=[],angle=new T.Euler(),delta=new T.Quaternion()
  obj.traverse(bone=>{
    if(!bone.isBone || !/^b\d+$/.test(bone.name)) return
    const basis=bone.getWorldQuaternion(new T.Quaternion())
    const rest=bone.quaternion.clone().multiply(basis.clone().invert())
    joints[Number(bone.name.slice(1))]={bone,rest,basis}
  })
  // Artists work in the same +X forward frame regardless of the local
  // roll or parent of a Blender bone. Never integrate last frame's pose.
  function turn(i,x,y,z) {
    const {bone,rest,basis}=joints[i]
    delta.setFromEuler(angle.set(x,y,z,'YZX'))
    bone.quaternion.copy(rest).multiply(delta).multiply(basis)
  }
  return {
    id,obj,dispose,
    pose(offset,yaw,pitch,scale,motion){
      obj.position.copy(offset)
      obj.rotation.set(motion.bank,yaw,pitch,'YZX')
      obj.scale.setScalar(scale)
      flutter(turn,motion)
    },
  }
}

function flutter(turn,{beat,effort,bank,breath}) {
  // A lateral wave runs down the spine with little motion at the eye.
  const f=.58+.49*effort
  for(let i=1;i<=7;i++) {
    const amplitude=(.0073+.00356*i*i)*f
    const arc=Math.sin(beat-i*.674)*amplitude
    turn(i,0,arc+bank*.14,0)
  }
  const inhale=(1+Math.cos(breath))*.5
  for(let i=0;i<2;i++) {
    const side=1-2*i
    const stroke=beat*.82+side*.36
    const fin=.178+.157*Math.sin(stroke)-side*bank*.58
    turn(10+i,side*(.09+.31*Math.cos(stroke)),side*fin,.156*Math.cos(stroke-.41))
    turn(12+i,side*.22*Math.sin(stroke-.61),side*(.04+.126*Math.cos(stroke)),0)
    turn(14+i,0,side*(.011+.056*inhale),0)
  }
  turn(16,0,0,-.017-.057*(1.+Math.cos(breath+1.77)))
}
