import * as T from 'three'
import { visibility } from './visibility.mjs'
import { undulate } from './bell.mjs'
import { silhouette } from './occlusion.mjs'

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
    if(dst.isMesh) dst.onBeforeShadow=silhouette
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
  const bell=id>=120 && id<=122
  const large=id>=150 && id<=152
  const fade=bell || large?visibility(obj,bell):null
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
    id,obj,dispose(){fade?.dispose();dispose()},
    pose(offset,yaw,pitch,scale,motion){
      obj.position.copy(offset)
      obj.rotation.set(motion.bank,yaw,pitch,'YZX')
      obj.scale.setScalar(scale)
      fade?.set(bell?motion.detail:motion.presence)
      if(bell) undulate(turn,motion)
      else if(id>=110 && id<=112) glide(turn,motion,pitch)
      else if(large) sail(turn,motion,pitch)
      else flutter(turn,motion)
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

// Successive rotations keep the span finite as the disc bends. A lag
// along the chord pitches the leading edge into the next stroke.
function glide(turn,{beat,effort,bank,breath},pitch) {
  const thrust=Math.min(1,.5+.53*effort)
  for(let i=0;i<2;i++) {
    const side=1-2*i
    for(let j=0;j<7;j++) {
      const k=j/6
      const phase=beat-1.76*k
      const stroke=(.181+.047*Math.cos(k*5.1))*thrust
      const fold=(.038+.84*stroke*Math.sin(phase))*(1.-.46*bank*side)
      const twist=.054*Math.cos(phase-.24)*thrust
      turn(1+i*10+j,-side*fold,0,twist)
    }
    turn(31+2*i,side*.091*Math.sin(breath),-.039*side,.096*Math.cos(breath))
    turn(32+2*i,side*.119*Math.cos(breath-.62),0,.11*Math.cos(breath-.89))
  }
  // A supple filament streams behind, with much less pitch than the disc.
  // Spread that response across the first three caudal joints.
  for(let j=0;j<6;j++) {
    const follow=j===0?.41:j===1?.36:j===2?.244:0
    turn(21+j,0,bank*.29+.054*Math.sin(beat*.744-.61*j),.043*Math.cos(beat-.55*j)-pitch*follow)
  }
  turn(30,0,0,-.047-.041*Math.cos(breath))
}

// A long downstroke runs from the shoulder to the outer foil. Both
// scoops open on the intake stroke. Successive soft rays trail the jaw.
function sail(turn,{beat,bank,effort,breath},pitch) {
  const drive=Math.min(1,.61+.419*effort)
  const inhale=.5+.5*Math.sin(breath)
  turn(30,0,0,-.025-.049*inhale)
  for(let i=0;i<2;i++) {
    const side=1-2*i
    for(let j=0;j<7;j++){
      const t=j/6,phase=beat-1.946*t
      const arc=.157*drive*Math.sin(phase)+.023*Math.cos(phase*2+.65)
      const lift=(.031+arc)*(.82+.23*Math.cos(t*4.72))*(1.-bank*side)
      turn(1+i*10+j,-side*lift,-.013*side*Math.cos(phase),.036*drive*Math.cos(phase-.46))
    }
    turn(31+2*i,.061*side*Math.sin(breath),-.059*side*inhale,.039*Math.cos(breath))
    turn(32+2*i,-.053*side*Math.cos(breath-.26),.088*side*Math.sin(breath-.41),.048*Math.cos(breath-.76))
    for(let j=0;j<5;j++) for(let k=0;k<3;k++){
      const angle=beat*1.237-.831*k-.234*j+.154*side
      const fan=.051+.029*Math.sin(breath-.51*k)
      turn(35+15*i+3*j+k,side*fan*(.49+j*.171),side*.026*Math.cos(angle),.077*Math.sin(angle))
    }
  }
  for(let j=0;j<6;j++){
    const wave=beat*.86-j*.631
    turn(21+j,0,.056*Math.sin(wave)+bank*.45,.046*Math.cos(wave-.254)-pitch*(j<4?.24:0))
  }
}
