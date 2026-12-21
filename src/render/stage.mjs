import { folds, side } from './folds.ts'
import * as T from 'three'
import { backgroundFS, backgroundVS } from './water.ts'
import { surfaceFS, surfaceVS } from './surface.ts'
import { DriftField, suspension } from './advection.ts'
import { dustFS, dustVS } from './particles.ts'
import { scatterFS } from './inscatter.ts'
import { contactFS } from './contact.ts'
import { resolveFS } from './resolve.ts'
import { coverage, sampleCount } from './sampling.ts'
import { buffer } from './buffers.mjs'
import { inCone } from './penumbra.ts'
import { Rig } from './physical.mjs'
import { Mirror } from './mirror.mjs'
import { Plumes } from './plumes.mjs'
import { Waves } from './waves.mjs'
import { solar } from './occlusion.mjs'
import { Shadows } from './shadows.mjs'
import { drawPanes, paneLayer, orderPanes } from './glazing.mjs'
import { Library } from './library.mjs'
import { ocean, advance } from './ocean.mjs'

function shader(vs,fs,uniforms,options={}) {
  const glsl=code=>code.replace(/^#version 300 es\s*/,'')
  return new T.RawShaderMaterial({
    vertexShader:glsl(vs),fragmentShader:glsl(fs),uniforms,
    glslVersion:T.GLSL3,...options,
  })
}

function primitive(material,points=false) {
  const g=new T.BufferGeometry()
  g.setDrawRange(0,3)
  const object=points ? new T.Points(g,material) : new T.Mesh(g,material)
  object.frustumCulled=false
  return object
}

function resolveTarget(w,h,samples) {
  return new T.WebGLRenderTarget(w,h,{
    samples,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,
  })
}

function crownTexture() {
  // The temporary crown and its resident sculpture share the same
  // pattern. Retain one small monochrome map across all three batches.
  const packed=atob(folds)
  const sample=i=>((packed.charCodeAt(i>>3)>>(i&7))&1)*255
  // Filter the quantised steps once. The pole and seam are sampled
  // inside the border. Keep a guard ring for coarse mip levels.
  const field=Uint8Array.from({length:side*side},(_,i)=>{
    if(i<side || i>=side*(side-1) || !((i+1)%side) || !(i%side)) return sample(i)
    return .37*sample(i)+.1575*(sample(i-1)+sample(i+1)+sample(i-side)+sample(i+side))
  })
  const brain=new T.DataTexture(field,side,side,T.RedFormat)
  brain.generateMipmaps=true
  brain.magFilter=T.LinearFilter
  brain.minFilter=T.LinearMipMapLinearFilter
  brain.needsUpdate=true
  return brain
}

// A volume needs depth for its water path even without contact shading.
// Draw directly to the canvas when neither effect has work to do.
export class Stage {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera()
  viewProjection=new T.Matrix4()
  frustum=new T.Frustum()
  uniforms=ocean()
  beam=new T.Vector4()
  library=new Library(this.uniforms)
  bytes=0
  target=null
  detail=false

  constructor(canvas) {
    const r=this.r=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
    this.gl=r.getContext()
    this.coverage=coverage(this.gl)
    if(r.extensions.has('KHR_parallel_shader_compile')) this.library.prepare=async(root,group)=>{
      if(this.gl.isContextLost()) return
      this.rig??=new Rig()
      const scene=this.scene.environment?this.scene:this.rig.preview(this.detail)
      const current=r.getRenderTarget()
      const sample=group?.sample()
      try {
        let ready
        try {
          r.setRenderTarget(this.target)
          ready=r.compileAsync(sample??root,this.camera,scene)
        } finally { r.setRenderTarget(current) }
        await ready
      } finally {
        if(sample) for(const mesh of sample.children) mesh.dispose()
      }
    }
    r.autoClear=false
    r.sortObjects=false
    r.info.autoReset=false
    r.setClearColor(0x032136)
    const u=this.uniforms
    this.water=primitive(shader(backgroundVS,backgroundFS,u))
    const flow=this.flow=new DriftField()
    u.uFocal={value:0}
    u.uKnots={value:flow.knots}
    u.uOrigin={value:flow.origin}
    u.uTransport={value:flow.transport}
    this.trails={
      uTravel:{value:new T.Vector3()},
      uPhase:{value:flow.phase},
      uDensities:{value:new Float32Array(2)},
      uAmbientCount:{value:0},uSurfaceCount:{value:0},uLift:{value:new Float32Array(16)},uForce:{value:new Float32Array(4)},
    }
    this.dust=primitive(shader(dustVS,dustFS,{...u,...this.trails},{
      // Add particulate radiance without changing the covered path.
      transparent:true,blending:T.CustomBlending,depthWrite:false,
      blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    }),true)
    this.shadows=new Shadows(r,shader,u)
    const brain=this.brain=crownTexture()
    u.uCrown={value:brain}
    this.crownBytes=Math.ceil(side*side*4/3)
    this.material=[false,true,true].map((value,i)=>{
      const mat=shader(surfaceVS,surfaceFS,{...u,...this.shadows.values,uInstanced:{value}},{side:T.DoubleSide})
      if(i===2) mat.defines={SCHOOL:1}
      mat.onBeforeRender=this.shadows.bind
      return mat
    })
    this.post=primitive(shader(backgroundVS,resolveFS,{
      ...u,...this.shadows.daylight,uFilter:{value:1},uScattering:{value:0},uScatter:{value:null},
      uContact:{value:null},uColor:{value:null},uDepth:{value:null},uPixel:{value:new T.Vector2()},uFar:{value:1},
    },{depthTest:false,depthWrite:false}))
  }

  buffer(data,instanced) {
    const mesh=buffer(data,instanced,this.material[data.school?2:+instanced],delta=>{this.bytes+=delta})
    mesh.object.customDepthMaterial=this.shadows.depth[+instanced]
    mesh.object.castShadow=data.castShadow!==false
    return mesh
  }

  setTargets(width,height,detail,volume) {
    if(this.detail && !detail) this.shadows.releaseMaps(this.rig)
    this.detail=detail
    if(detail || volume) {
      const samples=detail?sampleCount(this.coverage,width,height):0
      if(this.target?.samples===samples) this.target.setSize(width,height)
      else {
        this.target?.dispose()
        this.target=resolveTarget(width,height,samples)
      }
    } else if(this.target) {
      this.target.dispose()
      this.target=null
      const fields=this.post.material.uniforms
      fields.uColor.value=null
      fields.uDepth.value=null
      this.releaseScatter()
    }
    if(!detail && this.contact) {
      this.contact.dispose()
      this.contact=null
      this.post.material.uniforms.uContact.value=null
    }
  }

  releaseScatter() {
    if(!this.screen) return
    this.screen.dispose()
    this.screen=null
    this.post.material.uniforms.uScatter.value=null
  }

  begin(view,f,width,height) {
    const {r,camera}=this
    this.scene.clear()
    this.library.begin(f.time)
    if(r.domElement.width!==width || r.domElement.height!==height)
      r.setSize(width,height,false)
    this.library.volume.update(f.quality.rays && f.lights?f.lights.filter(source=>source.indirect):[],f.eye,view.reach)
    // Keep a depth receiver between consecutive views of a plume.
    this.setTargets(width,height,f.quality.detail,this.library.volume.bytes>0 || this.library.plumes?.count)
    if(this.library.plumes) {
      this.library.plumes.begin()
      if(this.library.plumes.idle>240) {
        this.library.plumes.dispose()
        this.library.plumes=null
      }
    }
    camera.near=.052
    camera.far=view.reach*2.2
    camera.fov=f.fov
    camera.aspect=width/height
    camera.up.copy(view.up)
    camera.lookAt(view.forward.x,view.forward.y,view.forward.z)
    camera.updateProjectionMatrix()
    advance(this.uniforms,view,f)
    this.sunlit=solar(this.uniforms.uSea.value)
    const i=this.uniforms.uFixture.value
    if(i<0) this.beam.w=0
    else {
      this.beam.fromArray(this.uniforms.uLights.value,4*i)
      this.beam.w=1.26/this.beam.w
    }
    const base=Math.round(f.quality.dust)
    const {x:depth,w:silt}=this.uniforms.uSea.value
    this.flow.sample(f.seed??0,f.eye,f.time)
    const travel=this.trails.uTravel.value
    if(f.travel) travel.copy(f.travel)
    else travel.set(0,0,0)
    const bubbles=depth<9 && this.uniforms.uSkylight.value>0 && this.uniforms.uSea.value.y>.54
    const spray=this.uniforms.uLunar.value.w>.001 && depth<21 ? base*2:bubbles?base*6:0
    this.uniforms.uFocal.value=height*.5/view.sy
    this.trails.uSurfaceCount.value=spray
    const extra=base*suspension(depth,silt,this.uniforms.uZone.value.w)
    this.trails.uDensities.value[0]=base
    this.trails.uDensities.value[1]=extra
    this.trails.uAmbientCount.value=base+spray+Math.floor(extra)
    this.tails=0
    this.dust.geometry.setDrawRange(0,this.trails.uAmbientCount.value)
  }

  burrow(p,size) {
    const {uBurrows,uStems}=this.uniforms
    const data=uBurrows.value
    let slot=uStems.value
    if(slot>=4){
      let distance=(p.x*p.x+p.y*p.y+p.z*p.z)/(size*size)
      for(let j=0;j<16;j+=4) {
        const d=(data[j]**2+data[j+1]**2+data[j+2]**2)*data[j+3]**2
        if(d>distance) {distance=d;slot=j/4}
      }
      if(slot===4) return
    } else uStems.value++
    const j=slot*4
    data[j]=p.x
    data[j+1]=p.y
    data[j+2]=p.z
    data[j+3]=1/size
  }

  lift(p,phase,force) {
    const slot=this.tails
    if(slot>=4) return
    const a=this.trails.uLift.value
    a[slot*4]=p.x
    a[slot*4+1]=p.y
    a[slot*4+2]=p.z
    a[slot*4+3]=phase
    this.trails.uForce.value[slot]=Math.min(1,force)
    this.tails++
    this.dust.geometry.setDrawRange(0,this.trails.uAmbientCount.value+144*this.tails)
  }

  plume(p,radius,height,flow,phase,mass,fade,time) {
    this.library.plumes??=new Plumes(shader,this.post.material.uniforms)
    this.library.plumes.add(p,radius,height,flow,phase,mass,fade,time)
  }

  get plumeBytes() { return this.library.plumes?.bytes??0 }

  get shadowBytes() { return this.shadows.storage(this.rig) }

  get raster() {
    const samples=this.target?.samples??0
    const resolved=this.target?8*this.target.width*this.target.height:0
    const contact=this.contact?4*this.contact.width*this.contact.height:0
    const scattering=this.screen?4*this.screen.width*this.screen.height:0
    const columns=this.uniforms.uColumns.value.image.data.byteLength
    return {samples,resolved,multisample:resolved*samples,contact,scattering,columns}
  }

  inBeam(x,y,z,r) {
    const u=this.uniforms
    return u.uFrame.value.y>0 && inCone(x,y,z,r,u.uEmitter.value,u.uAxis.value,u.uFlood.value.x)
  }

  get light() { return this.uniforms.uSun.value }

  draw(model,offset,center,radius) {
    const o=model.object
    if(!o.geometry.boundingSphere) {
      o.geometry.boundingSphere=new T.Sphere(new T.Vector3().copy(center),radius)
      o.frustumCulled=true
    }
    o.matrix.setPosition(offset.x,offset.y,offset.z)
    o.matrixWorldNeedsUpdate=true
    this.scene.add(o)
  }

  batch(model,items,count,casters) {
    model.update(items,count,casters)
    this.scene.add(model.object)
  }

  place(id,offset,yaw,roll,scale) {
    return this.library.place(this.scene,id,offset,yaw,roll,scale)
  }

  swim(id,offset,yaw,pitch,scale,motion) {
    return this.library.swim(this.scene,id,offset,yaw,pitch,scale,motion)
  }

  shade(target) {
    const {uDepth,uPixel,uScale,uFar,uContact}=this.post.material.uniforms
    this.ambient??=primitive(shader(backgroundVS,contactFS,{uDepth,uPixel,uScale,uFar},
      {depthTest:false,depthWrite:false}))
    this.contact??=new T.WebGLRenderTarget(1,1,{depthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.contact.setSize(Math.ceil(target.width/2),Math.ceil(target.height/2))
    this.r.setRenderTarget(this.contact)
    this.r.render(this.ambient,this.camera)
    uContact.value=this.contact.texture
  }

  scatter(target) {
    const fields=this.post.material.uniforms
    // Local emitters require RGB and depth. Daylight alone can use
    // the same four channels for the length-dependent scalar profile.
    const mode=this.library.volume.bytes?1:this.uniforms.uSkylight.value>0?2:0
    fields.uScattering.value=mode
    fields.uScatter.value=null
    if(!mode) return this.releaseScatter()
    const {uFar,uDepth}=fields
    this.shadows.bindDaylight()
    this.haze??=primitive(shader(backgroundVS,scatterFS,{...this.uniforms,...this.shadows.daylight,uFar,uDepth},
      {depthTest:false,depthWrite:false}))
    this.screen??=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    const buffer=this.screen
    buffer.setSize(Math.ceil(target.width/4),Math.ceil(target.height/4))
    this.r.setRenderTarget(buffer)
    this.r.render(this.haze,this.camera)
    fields.uScatter.value=buffer.texture
  }

  end() {
    if(this.library.plumes?.count && !this.target) {
      const {width,height}=this.r.domElement
      this.setTargets(width,height,false,true)
    }
    const {r,camera,scene,target,detail}=this
    r.info.reset()
    const u=this.uniforms
    this.library.ice.render(shader,r,scene,camera)
    camera.updateMatrixWorld()
    this.viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.viewProjection)
    const active=this.library.populate(scene,this.frustum) ||
      this.library.instances.length>0 || this.library.school.length>0 || !!(detail && u.uFrame.value.y)
    u.uFocused.value=+(u.uSea.value.x<65 && u.uFrame.value.w>0)
    if(u.uFocused.value) {
      this.waves??=new Waves(shader,u)
      this.waves.draw(r,camera,u,detail)
    }
    u.uMirrored.value=+(detail && u.uSea.value.x<18 && u.uForward.value.y+u.uScale.value.y*u.uUp.value.y>Math.max(.05,u.uSea.value.x/56))
    if(u.uMirrored.value) {
      this.mirror??=new Mirror(shader,u)
      this.mirror.draw(r,scene,camera,u,this.library)
    }
    r.setRenderTarget(target)
    r.clear()
    scene.add(this.water,this.dust)
    if(active) {
      this.rig??=new Rig()
      this.rig.light(r,scene,this.uniforms,this.library.instances,detail)
    } else {
      scene.environment=null
    }
    this.shadows.attach(r,scene,this.uniforms,active?this.rig:null,detail)
    const panes=orderPanes(scene)
    if(!detail && panes) {
      camera.layers.enable(paneLayer)
      try { r.render(scene,camera) }
      finally { camera.layers.disable(paneLayer) }
    } else r.render(scene,camera)
    if(target) {
      const u=this.post.material.uniforms
      // Preserve fine lines after coverage resolve. Keep the separate
      // isolated highlight filter at full strength.
      u.uFilter.value=detail ? (target.samples>=4 ? .53:1) : 0
      u.uColor.value=target.texture
      u.uDepth.value=target.depthTexture
      u.uPixel.value.set(1/target.width,1/target.height)
      u.uFar.value=camera.far
      if(detail) this.shade(target)
      this.scatter(target)
      r.setRenderTarget(null)
      r.render(this.post,camera)
      this.library.plumes?.draw(r,camera)
      if(detail && panes) drawPanes(r,scene,camera,this.uniforms,target)
    }
    return r.info.render
  }

  dispose() {
    this.scene.clear()
    this.library.reset()
    this.library.ice.dispose()
    this.rig?.dispose()
    this.shadows.dispose()
    this.waves?.dispose()
    this.mirror?.dispose()
    this.target?.dispose()
    this.screen?.dispose()
    this.contact?.dispose()
    this.ambient?.geometry.dispose()
    this.ambient?.material.dispose()
    this.haze?.geometry.dispose()
    this.haze?.material.dispose()
    this.uniforms.uAtlas.value.dispose()
    this.uniforms.uColumns.value.dispose()
    this.brain.dispose()
    this.crownBytes=0
    for(const obj of [this.water,this.dust,this.post]) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    for(const mat of this.material) mat.dispose()
    this.r.dispose()
  }
}
