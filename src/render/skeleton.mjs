import { markings } from './markings.mjs'
import { sweepTail } from '../life/sleeper.ts'
import { paddling } from '../life/paddling.ts'
import { flap } from '../life/pectoral.ts'
import { coast } from '../life/jack.ts'
import { sail } from '../life/sail.ts'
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
  const identity=id>=110 && id<=112?markings(obj):null
  const large=id>=150 && id<=152
  const shark=id>=200 && id<=202
  const fade=bell || large || shark?visibility(obj,bell):null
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
    id,obj,dispose(){fade?.dispose();identity?.dispose();dispose()},
    pose(offset,yaw,pitch,scale,motion){
      obj.position.copy(offset)
      obj.rotation.set(motion.bank,yaw,pitch,'YZX')
      obj.scale.setScalar(scale)
      fade?.set(bell?motion.detail:motion.presence)
      if(bell) undulate(turn,motion)
      else if(identity) {
        identity.set(motion.mark)
        glide(turn,motion,pitch)
      }
      else if(shark) sweepTail(turn,motion,pitch)
      else if(large) sail(turn,motion,pitch)
      else if(id>=260 && id<=262) paddling(turn,motion,pitch)
      else if(id>=250 && id<=252) banner(turn,motion,pitch)
      else if(id>=270 && id<=282) picker(turn,motion,id>=280)
      else if(id>=4000 && id<=4002) coast(turn,motion)
      else if((id>=4030 && id<=4032) || (id>=4050 && id<=4052)) flap(turn,motion,false)
      else if(id>=4040 && id<=4042) flap(turn,motion,true)
      else flutter(turn,motion)
    },
  }
}

function picker(turn,motion,display) {
  flutter(turn,motion)
  const {beat,breath,bank}=motion
  turn(16,0,0,-.004-.029*(1+Math.cos(breath+1.77)))
  if(display) {
    // Keep the fused base in the spiny fin. The extended ray flexes
    // in the wake of a bank, at a slower rate than the body wave.
    turn(20,.058*Math.cos(beat*.47)+.16*bank,.028*Math.sin(beat*.51),.019*Math.cos(breath))
    turn(21,.107*Math.cos(beat*.47-.94)+.28*bank,.061*Math.sin(beat*.51-.89),.066*Math.cos(breath-1.06))
  }
}

function banner(turn,motion,pitch) {
  const {beat,bank,effort,breath}=motion
  flutter(turn,motion)
  turn(16,0,0,-.004-.022*(1+Math.cos(breath+1.77)))
  // The long third dorsal spine trails a turn. Keep the first sections
  // attached to the sail, with the soft trailing half responding later.
  for(let j=0;j<8;j++) {
    const f=j/7,phase=beat*.756-.786*j
    const slip=(.006+.046*f)*Math.sin(phase)*(.6+.37*effort)
    const bend=(.003+.041*f)*Math.cos(phase-.71)
    const billow=.014*f*Math.sin(breath*.386-.84*j)
    turn(20+j,0,slip+bank*f*.21,bend+billow-pitch*(j===3?.171:j===4?.136:0))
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
    // Pressure reaches the last vent after the front pair.
    for(let k=0;k<5;k++) {
      const open=.5+.5*Math.cos(breath-1.18-.188*k)
      turn(40+i*5+k,0,0,.009+.148*open)
    }
    turn(31+2*i,side*.141*Math.sin(breath),.016*side*Math.cos(breath),.083*Math.cos(breath))
    turn(32+2*i,side*.193*Math.cos(breath-.62),side*.065*Math.cos(breath-.641),.094*Math.cos(breath-.89))
  }
  // A supple filament streams behind, with much less pitch than the disc.
  // Spread that response across the first three caudal joints.
  for(let j=0;j<6;j++) {
    const follow=j===0?.41:j===1?.36:j===2?.244:0
    turn(21+j,0,bank*.29+.054*Math.sin(beat*.744-.61*j),.043*Math.cos(beat-.55*j)-pitch*follow)
  }
  turn(30,0,0,-.047-.041*Math.cos(breath))
}
