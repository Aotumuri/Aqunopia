import { GLTFLoader } from 'loader'
import { MeshoptDecoder } from 'meshopt'
import { fitWall } from './glazing.mjs'
import { oxidizes } from './deposits.mjs'
import { immerse } from './physical.mjs'
import { silhouette } from './occlusion.mjs'
import { swimmer } from './skeleton.mjs'
import { ArrivalDepth } from './dissolve.mjs'
import { SkinPrograms } from './programs.mjs'
import { Volume } from './volume.mjs'
import { Revisit } from './revisit.mjs'
import { ImagePool } from './images.mjs'
import { Surfaces } from './surfaces.mjs'
import { IceCover } from './pack.mjs'
import { Finder, hasFronds } from './finder.mjs'
import { layeredPlant } from './branching.mjs'
import { recruit } from './recruit.mjs'
import { mantle } from './mantle.mjs'
import { sprig } from './sprig.mjs'
import { vase } from './vase.mjs'
import { plate } from './plates.mjs'
import { expose } from './precursor.mjs'
import { MeshPack } from './mesh-pack.mjs'
import { CrustPack } from './crust-pack.mjs'
import { frondSample, outlined, stand } from './young.mjs'
import { Colonies } from './colonies.mjs'

const urls=JSON.parse(MODEL_JSON)
const castSurface=name=>name==='m26' || name==='m70'

function contributes(parts,test) {
  return !parts || parts.some(({obj,source:{material:m}})=>obj?.userData.detail && m.normalMap && test(m.name))
}

function offline(url,signal) {
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const fail=()=>{cleanup();reject(new Error('Model load failed'))}
    function cleanup() {
      signal.removeEventListener('abort',fail)
      script.remove()
      script.onerror=script.onload=null
    }
    script.onerror=fail
    script.onload=()=>{
      cleanup()
      try {
        const input=script.data
        script.data=undefined
        const bytes=Uint8Array.fromBase64 ? Uint8Array.fromBase64(input) :
          Uint8Array.from(atob(input),c=>c.charCodeAt(0))
        resolve(bytes.buffer)
      } catch(error) { reject(error) }
    }
    signal.addEventListener('abort',fail,{once:true})
    script.src=url
    document.head.append(script)
  })
}

async function read(url,signal) {
  if(url.includes('.js?')) return offline(url,signal)
  const response=await fetch(url,{signal,mode:'same-origin',credentials:'omit',redirect:'error'})
  if(!response.ok) throw new Error('Model load failed')
  return response.arrayBuffer()
}

// Let the models picked in this draw enter the network queue before
// the paired ground detail. No timer, extra request or extra frame.
async function groundMap(url,signal) {
  await Promise.resolve()
  signal.throwIfAborted()
  return read(url,signal)
}

function inventory(root,u,soft,lease,preview=false) {
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set()
  const instances=[]
  let meshBytes=0,textureBytes=0
  root.traverse(o=>{
    if(!o.isMesh) return
    o.castShadow=o.receiveShadow=true
    // GLTFLoader's template matrices are CPU source data. Only the
    // repeated local streams are uploaded and counted by Colonies.
    if(o.isInstancedMesh) instances.push(o)
    const g=o.geometry,m=o.material
    if(!geometries.has(g)) {
      geometries.add(g)
      if(m.name==='m82') fitWall(g,m.map)
      const streams=new Set([g.index,...Object.values(g.attributes)].filter(Boolean).map(a=>a.array))
      for(const a of streams) meshBytes+=a.byteLength
    }
    if(materials.has(m)) return
    materials.add(m)
    immerse(m,u,soft,o.isSkinnedMesh,preview)
    for(const value of Object.values(m)) {
      if(!value?.isTexture) continue
      textures.add(value)
      if(lease?.owns(value) || images.has(value.image)) continue
      images.add(value.image)
      textureBytes+=Math.ceil(value.image.width*value.image.height*4*(value.generateMipmaps?4/3:1))
    }
  })
  return {
    root,meshBytes,textureBytes,
    alloy:[...materials].some(m=>oxidizes(m.name)),
    masonry:[...materials].some(m=>castSurface(m.name)),
    dispose(programs){
      for(const obj of instances) obj.dispose()
      for(const g of geometries) g.dispose()
      for(const m of materials) if(!programs?.hold(m,textures)) m.dispose()
      for(const tex of textures) tex.dispose()
      for(const image of images) image.close?.()
    },
  }
}

// Joint values are offsets from the exported rest pose, never from the
// previous frame. One model may be reused at another site on the next pass.
function actor(obj,id) {
  const joints=new Map()
  obj.traverse(part=>{
    if(part.isMesh) part.onBeforeShadow=silhouette
    if(/^g[0-9]+$/.test(part.name))
      joints.set(Number(part.name.slice(1)),{part,position:part.position.clone()})
  })
  return {
    id,obj,changed:false,
    joint(index,roll=0,x=0,y=0,z=0,pitch=0) {
      const entry=joints.get(index)
      if(!entry) return false
      const {part,position:p}=entry
      if(part.rotation.z!==roll || part.rotation.x!==pitch || part.position.x!==p.x+x ||
        part.position.y!==p.y+y || part.position.z!==p.z+z) this.changed=true
      part.rotation.set(pitch,0,roll,'XYZ')
      part.position.set(p.x+x,p.y+y,p.z+z)
      return true
    },
  }
}

// Assets belong to a world session. Loading, switching tiers and leaving a
// region must not remove the last drawable model until its replacement exists.
export class Library {
  records=new Map()
  anticipated=new Set()
  pending=0
  failures=0
  requests=0
  loadedBytes=0
  meshBytes=0
  textureBytes=0
  instances=[]
  school=[]
  shoots=new WeakMap()
  programs=new SkinPrograms()
  depth=new ArrivalDepth()
  populations=new Map()
  frame=0

  constructor(uniforms) {
    this.uniforms=uniforms
    this.outlines=new MeshPack(urls.outlines,read,this)
    this.crust=new CrustPack(urls.crust,read,this)
    this.ice=new IceCover(uniforms,this)
    this.volume=new Volume(uniforms,this)
    this.surfaces=new Surfaces(uniforms,urls.surfaces,read,this)
    this.minerals=new Surfaces(uniforms,urls.minerals,read,this,undefined,'uStone')
    this.coast=new Surfaces(uniforms,urls.coast,read,this,undefined,'uCoast',['Color','Relief'])
    this.platelets=new Surfaces(uniforms,urls.platelets,read,this,undefined,'uFrazil',['Data'])
    this.sediment=new Surfaces(uniforms,urls.sediment,groundMap,this,undefined,'uSediment',['Color','Relief'])
    this.shore=new Surfaces(uniforms,urls.shore,groundMap,this,undefined,'uShore',['Color','Relief'])
    this.images=new ImagePool(urls.images,read,this)
    this.recent=new Revisit((rec,retire)=>this.disposeRecord(rec,retire))
    this.loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  }

  // Compile only the local outline's material variants between loads.
  // No network request, placement, vertex upload or tier registration.
  anticipate(base) {
    const seen=this.anticipated
    if(!this.prepare || seen.has(base)) return
    seen.add(base)
    return this.prepareOutline(base,seen)
  }

  async prepareOutline(base,seen) {
    this.pending++
    let assets,group
    try {
      // The lighting rig must already be submitted for this frame.
      await Promise.resolve()
      if(seen!==this.anticipated || this.records.has(base+3)) return
      assets=inventory(frondSample(base),this.uniforms,true,null,true)
      group=new Colonies(assets.root,()=>{},base===60?null:this.uniforms,true,false,base)
      await this.prepare(assets.root,group)
    } catch {
      if(seen===this.anticipated) this.failures++
    } finally {
      group?.dispose()
      assets?.dispose(seen===this.anticipated?this.programs:null)
      this.pending--
    }
  }

  fronds(stage) {
    if(!hasFronds(this)) return []
    if(!this.finder) {
      this.finder=new Finder(this.uniforms)
      this.textureBytes+=this.finder.bytes
    }
    return this.finder.capture(stage)
  }

  floe(model,p,visible) {
    this.ice.add(model,p,visible)
    if(visible && p.y<32 && Math.hypot(p.x+16,p.z+16)<53) this.platelets.use(this.frame)
  }

  begin(time) {
    const previous=this.time
    this.time=time
    this.ice.plates.length=0
    this.frame++
    this.recent.begin(time,this.frame)
    this.surfaces.expire(this.frame)
    this.minerals.expire(this.frame)
    this.surfaces.present(time)
    this.minerals.present(time)
    this.platelets.expire(this.frame)
    this.coast.expire(this.frame)
    this.sediment.expire(this.frame)
    this.shore.expire(this.frame)
    this.coast.present(time)
    this.shore.present(time)
    this.sediment.present(time)
    this.instances.length=0
    this.school.length=0
    this.populations.clear()
    for(const rec of this.records.values()) {
      rec.draws=0
      rec.group?.begin()
      // Once each local crown has given way to its matching stream
      // it cannot be seen again while that tier remains resident.
      const retired=rec.kind==='local' && rec.layered && this.records.get(rec.id-3)?.assets &&
        (rec.shown===undefined || this.frame-rec.used>1)
      const age=this.frame-rec.used
      if(age===1) rec.lastView=previous
      // At 60 Hz the usual 300 submissions cover a full keyboard turn.
      // Give a linked stream those same five seconds on faster displays,
      // never more than a second window of submissions on a paused clock.
      const returning=age<=600 && rec.assets && rec.kind!=='local' &&
        time>rec.lastView && time-rec.lastView<5
      if(retired || age>300 && !returning) this.drop(rec)
    }
  }

  async load(rec) {
    this.pending++
    this.requests++
    const {id,controller:{signal}}=rec
    try {
      // Small silhouettes already selected by the view can cover
      // nearby instances too. Submit them and their shared maps before
      // the larger models without waiting for any network responses.
      if(!rec.soft || id%10!==2) {
        await Promise.resolve()
        if(signal.aborted) return
      }
      const slots=urls.bindings?.[id]
      const lease=rec.lease=slots && this.images.acquire(slots)
      const [bytes]=await Promise.all([read(urls[id],signal),lease?.ready])
      if(signal.aborted) return
      this.loadedBytes+=bytes.byteLength
      const loader=lease?new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
        .register(lease.extension):this.loader
      const {scene}=await loader.parseAsync(bytes,'')
      const assets=inventory(scene,this.uniforms,rec.soft,lease)
      if(signal.aborted) return assets.dispose()
      // Do not expose or account a half-linked batch. The active tier
      // remains available until its replacement can draw.
      let group
      try {
        if(this.prepare) {
          if(rec.kind!=='single') group=new Colonies(assets.root,b=>{this.meshBytes+=b},
            rec.kind==='flow'?this.uniforms:null,rec.paired,rec.layered,rec.id)
          await this.prepare(assets.root,group)
          if(signal.aborted) return
        }
        rec.group=group
        rec.assets=assets
        this.meshBytes+=assets.meshBytes
        this.textureBytes+=assets.textureBytes
      } finally {
        if(!rec.assets) {
          group?.dispose()
          assets.dispose()
        }
      }
    } catch {
      rec.lease?.release()
      if(!signal.aborted) {
        // One map may fail before the companion geometry has arrived.
        rec.controller.abort()
        rec.retry=this.frame+240
        this.failures++
      }
    } finally { this.pending-- }
  }

  request(id,kind='single',paired=kind==='budding') {
    if(!urls[id]) return
    let rec=this.records.get(id)
    if(!rec && this.recent.entries.size) {
      rec=this.recent.take(id,kind,paired)
      if(rec)this.records.set(id,rec)
    }
    if(!rec || this.frame>=rec.retry) {
      const soft=kind==='tissue'||kind==='flow'
      rec={id,kind,layered:kind==='layered',soft:soft||paired,paired,
        objects:[],draws:0,controller:new AbortController(),retry:Infinity}
      this.records.set(id,rec)
      void this.load(rec)
    }
    rec.used=this.frame
    if(!rec.assets) {
      if(rec.layered) return
      const base=id-id%10
      let other
      // Never substitute a finer frond for hundreds of distant shoots.
      // Their local articulated outline already spans the same crown.
      for(let i=outlined(id)?id:base;i<base+3;i++) {
        const alt=this.records.get(i)
        if(alt?.assets && (!other || Math.abs(i-id)<Math.abs(other.id-id))) other=alt
      }
      if(!other) return
      rec=other
      rec.used=this.frame
    }
    return rec
  }

  local(id,root,layered=false) {
    const assets=inventory(root,this.uniforms,true,null,true)
    const rec={id,assets,kind:'local',layered,paired:true,soft:true,objects:[],
      controller:new AbortController(),used:this.frame}
    this.records.set(id,rec)
    this.meshBytes+=assets.meshBytes
    this.textureBytes+=assets.textureBytes
    return rec
  }

  bush(id,lens,offset,yaw,size,tint,pitch,hidden=false) {
    return layeredPlant(this,recruit,id,lens,offset,yaw,size,tint,pitch,hidden)
  }

  mantle(id,lens,offset,yaw,size,tint,pitch) {
    return this.skeleton(mantle,id,lens,offset,yaw,size,tint,pitch)
  }

  vase(id,lens,offset,yaw,size,tint,pitch,hidden=false) {
    if(hidden) return layeredPlant(this,vase,id,lens,offset,yaw,size,tint,pitch,true)
    return this.skeleton(vase,id,lens,offset,yaw,size,tint,pitch)
  }

  thicket(id,lens,offset,yaw,size,tint,pitch) {
    return this.skeleton(sprig,id,lens,offset,yaw,size,tint,pitch)
  }

  skeleton(build,id,lens,offset,yaw,size,tint,pitch) {
    const submitted=layeredPlant(this,build,id,lens,offset,yaw,size,tint,pitch)
    // At the nearest tier the far shadow is already in flight. Prime
    // the intermediate surface, so retreat does not briefly exchange
    // the finished crest for a pending model at the first overlap.
    if(id%10===0 && !lens) this.request(id+1,'layered',true)
    return submitted
  }

  plate(id,lens,offset,yaw,size,tint,pitch) {
    return layeredPlant(this,plate,id,lens,offset,yaw,size,tint,pitch)
  }

  outcrop(id,cut,offset,yaw,size,tint,pitch=0) {
    if(id>=4140 && id<=4162 && offset.x**2+offset.y**2+offset.z**2<(17+size)**2) this.coast.use(this.frame)
    return this.budding(id,cut,offset,yaw,size,tint,false,pitch,expose)
  }

  shelf(cold,depth,clearance,detail) {
    const sand=detail && cold<.48 && depth<42 && clearance<30
    const ice=cold>.48 && depth<=93 && clearance<27
    if(sand) this.shore.use(this.frame)
    if(sand || (cold>=.325 && depth<=93 && clearance<=39)) this.sediment.use(this.frame)
    if(ice || (detail && depth>45 && clearance<26)) this.coast.use(this.frame)
  }

  group(rec,sway) {
    return rec.group??=new Colonies(rec.assets.root,b=>{this.meshBytes+=b},sway?this.uniforms:null,rec.paired,rec.layered,rec.id)
  }

  // Each side requests its tier once. Draw a complete resident model
  // while either is pending. Submit just one shadow for a blended pair.
  budding(id,cut,offset,yaw,size,tint,sway=false,pitch=0,preview=null) {
    const kind=sway?'flow':'budding'
    const front=this.request(id,kind,true)
    const back=cut?this.request(id+1,kind,true):undefined
    const ready=front??back
    if(preview?.(this,id,ready,offset,yaw,size,tint,pitch)) return true
    if(!cut || front?.id!==id || back?.id!==id+1) {
      return !!ready && this.submit(ready,offset,yaw,size,tint,pitch,false)
    }
    this.submit(front,offset,yaw,size,tint,pitch,false,cut,'colour')
    return this.submit(back,offset,yaw,size,tint,pitch,false,-cut)
  }

  // Residency is shared. Two shoots on the same holdfast can cross a
  // level boundary in opposite directions. Let each keep its own cut.
  // Dropping a garden releases its identities without a global index.
  plant(id,offset,yaw,size,tint,sway=false,host,shoot=0) {
    let track
    if(host) {
      let slots=this.shoots.get(host)
      if(!slots) this.shoots.set(host,slots=[])
      track=slots[shoot]??={}
    }
    return this.instance(id,offset,yaw,size,tint,sway?'flow':'tissue',0,false,track)
  }

  // A nearby rigid object can be the sole user of a detail surface.
  // Retain its maps equally for instanced and jointed placement.
  finish(id,assets,parts) {
    if(id%10!==0) return
    if(id===160 || id===170 || id===180) this.coast.use(this.frame)
    if(assets.alloy && contributes(parts,oxidizes)) this.surfaces.use(this.frame)
    if(assets.masonry && contributes(parts,castSurface)) this.minerals.use(this.frame)
  }

  instance(id,offset,yaw,size,tint,kind='rigid',pitch=0,shadowOnly=false,track) {
    const outline=outlined(id)
    const rec=this.request(id,kind,outline)
    if(outline && stand(this,id,rec,offset,yaw,size,tint,pitch,shadowOnly,track)) return true
    if(!rec) return false
    // Defer a rigid batch until the per-material frustum test. One
    // tall model can put only its upper part inside the colour pass.
    if(kind==='rigid' && !shadowOnly && id%10===0) {
      // A temporary substitute can cover a different portion of the
      // screen. Only use its bounds after the requested tier has failed.
      if(rec.id===id || Number.isFinite(this.records.get(id)?.retry)) {
        const group=this.group(rec,false)
        group.detail[group.count]=true
        rec.detailId=id
      }
    }
    return this.submit(rec,offset,yaw,size,tint,pitch,shadowOnly)
  }

  submit(rec,offset,yaw,size,tint,pitch,shadowOnly,cut=0,mode='both') {
    const {kind}=rec,sway=kind==='flow'||rec.sway
    const group=this.group(rec,sway)
    if(!shadowOnly) group.plant(offset,yaw,size,tint,pitch,cut)
    if(mode==='colour') {
      group.casts=false
      return true
    }
    // The local shadow spans 36 m. A millimetre-scale rim can't resolve
    // there. Reuse a resident coarse silhouette without issuing another load.
    const base=rec.id-rec.id%10
    let coarse=kind==='local'?undefined:this.records.get(base+2)
    if(!coarse?.assets && rec.paired && rec.id===base && !outlined(base)) coarse=this.records.get(base+1)
    const solidContact=kind==='rigid' && rec.id%10===0 && (this.uniforms.uFixture.value>=0 || this.uniforms.uFrame?.value.y>0)
    if(!solidContact && coarse?.assets && coarse!==rec) {
      coarse.used=this.frame
      group.casts=false
      const shadow=this.group(coarse,sway)
      shadow.shadowCopies.push({offset,yaw,size,pitch,cut:mode==='arrival'?cut:0})
      if(mode==='arrival' && !sway) shadow.arriving=true
    } else {
      if(shadowOnly) group.shadowCopies.push({offset,yaw,size,pitch,cut})
      if(mode==='arrival' && !sway) group.arriving=true
    }
    return true
  }

  populate(scene,frustum) {
    const before=scene.children.length
    for(const rec of this.records.values()) {
      if(!rec.group) continue
      const depth=rec.group.arriving?this.depth.get(rec.layered):null
      // Lens and arrival masks only trim fragments. A stationary
      // paired skeleton can use the same test as rigid construction.
      const rigid=!rec.soft || rec.paired && rec.kind!=='flow' && !rec.sway
      const n=rec.group.submit(scene,rigid?frustum:null,frustum,depth)
      if(!n) continue
      if(rec.group.detail.length) this.finish(rec.detailId,rec.assets,rec.group.parts)
      this.populations.set(rec.id,n)
    }
    // A depth-only copy with zero colour instances still reaches the
    // material setup in Three. Keep its prepared lighting variant even
    // when the last visible frond just left the view.
    return this.populations.size>0 || scene.children.length>before
  }

  swim(scene,id,offset,yaw,pitch,scale,motion) {
    const rec=motion.detail===0?null:this.request(id)
    // A single translucent draw at range. During the overlap always
    // cover the full animal, even if either asynchronous fetch is late.
    if(motion.detail!==undefined && (!rec || motion.detail<1)) {
      const far=this.request(130,'tissue')
      if(far) {
        const group=this.group(far,false)
        const weight=rec?1-motion.detail:1
        group.plant(offset,yaw,scale,[motion.beat/(2*Math.PI)%1,motion.effort,weight],motion.bank)
        group.casts=false
        if(!rec) return true
      } else if(rec) motion={...motion,detail:1}
    }
    // A coarse fallback for a failed request is still useful offline.
    // Never flash it in place of the full disc while decoding the skin.
    if(!rec) return motion.presence!==undefined && this.records.get(id)?.retry===Infinity ? 'pending' : false
    const slot=rec.draws++
    const item=rec.objects[slot]??=swimmer(rec.assets.root,rec.id,b=>{this.textureBytes+=b})
    item.pose(offset,yaw,pitch,scale,motion)
    scene.add(item.obj)
    this.school.push(item)
    return true
  }

  place(scene,id,offset,yaw,roll,scale) {
    const rec=this.request(id)
    if(!rec) return
    this.finish(id,rec.assets)
    const slot=rec.draws++
    const item=rec.objects[slot]??=actor(rec.assets.root.clone(),rec.id)
    const obj=item.obj
    item.changed=false
    obj.position.copy(offset)
    obj.rotation.set(0,yaw,roll,'YXZ')
    obj.scale.setScalar(scale)
    scene.add(obj)
    this.instances.push(item)
    return item
  }

  // A promoted rigid instance no longer needs its intermediate mesh.
  // Wait for a quiet interval across all placements of this family.
  // Never discard a fallback while the finer draw is pending or failed.
  releaseProxy(id) {
    const mid=this.records.get(id+1)
    if(mid?.kind!=='rigid' || !mid.assets || this.frame-mid.used<=36) return
    const fine=this.records.get(id)
    if(id%10===0 && fine?.kind==='rigid' && fine.assets && fine.used===this.frame)
      this.drop(mid)
  }

  drop(rec,retire=true) {
    this.records.delete(rec.id)
    if(retire && this.recent.keep(rec))return
    this.disposeRecord(rec,retire)
  }

  disposeRecord(rec,retire) {
    rec.controller.abort()
    rec.group?.dispose()
    for(const item of rec.objects) {
      if(item.dispose) item.dispose()
      else item.obj.removeFromParent()
    }
    if(rec.assets) {
      this.meshBytes-=rec.assets.meshBytes
      this.textureBytes-=rec.assets.textureBytes
      rec.assets.dispose(retire?this.programs:null)
    }
    rec.lease?.release()
  }

  reset() {
    this.anticipated=new Set()
    this.shoots=new WeakMap()
    if(this.finder) {
      this.finder.dispose()
      this.textureBytes-=this.finder.bytes
      this.finder=null
    }
    this.recent.clear()
    for(const rec of this.records.values()) this.drop(rec,false)
    this.programs.clear()
    this.depth.clear()
    this.instances.length=0
    this.school.length=0
    this.populations.clear()
    this.ice.release()
    this.plumes?.dispose()
    this.plumes=null
    this.volume.release()
    this.volume.generation=0
    this.surfaces.release()
    this.minerals.release()
    this.platelets.release()
    this.coast.release()
    this.sediment.release()
    this.shore.release()
    this.shore.transferred=0
    this.platelets.transferred=this.coast.transferred=this.sediment.transferred=0
    this.images.transferred=this.surfaces.transferred=this.minerals.transferred=0
    this.requests=this.loadedBytes=this.failures=0
  }
}
