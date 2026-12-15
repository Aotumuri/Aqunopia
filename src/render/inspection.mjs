import * as T from 'three'
import { localSignature } from './occlusion.mjs'
import { bias, exponent, nearPlane, normalOffset, range } from './penumbra.ts'

const focus=2.38

// Keep the source inside the clearance sphere and converge its
// axis on the sight line a few metres ahead.
export function aim(u) {
  const forward=u.uForward.value
  const p=u.uEmitter.value.copy(forward).multiplyScalar(-.146)
  p.addScaledVector(u.uRight.value,-.151).addScaledVector(u.uUp.value,.129)
  u.uAxis.value.copy(forward).multiplyScalar(focus).sub(p).normalize()
}

export function inspection() {
  const lamp=new T.SpotLight(0xfff7df,0,range,.619,.79,exponent)
  const shadow=lamp.shadow
  shadow.mapSize.set(768,768)
  shadow.normalBias=normalOffset
  shadow.bias=bias
  shadow.camera.near=nearPlane
  shadow.camera.userData.inspection=true
  shadow.autoUpdate=false
  lamp.position.set(0,0,0)
  return lamp
}

export function point(lamp,u,scene,r) {
  const aperture=u.uFlood.value
  lamp.angle=Math.acos(aperture.x)
  lamp.intensity=u.uFrame.value.y*37*aperture.z
  lamp.position.copy(u.uEmitter.value)
  lamp.target.position.copy(u.uForward.value).multiplyScalar(focus)
  lamp.castShadow=!!r.getRenderTarget()
  const shadow=lamp.shadow
  shadow.needsUpdate=false
  if(!lamp.castShadow || !lamp.intensity) return false
  shadow.camera.up.copy(u.uUp.value)
  lamp.updateMatrixWorld()
  lamp.target.updateMatrixWorld()
  shadow.updateMatrices(lamp)
  const shape=localSignature(scene,lamp,u.uEye.value)
  if(shape===null || shape!==lamp.userData.shape || !shadow.map) {
    lamp.userData.shape=shape
    shadow.needsUpdate=true
  }
  return true
}
