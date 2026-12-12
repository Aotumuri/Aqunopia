import { GLTFLoader } from 'loader'
import { MeshoptDecoder } from 'meshopt'
import { immerse } from './physical.mjs'

const urls=JSON.parse(MODEL_JSON)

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

function inventory(root,u) {
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set()
  let meshBytes=0,textureBytes=0
  root.traverse(o=>{
    if(!o.isMesh) return
    o.castShadow=o.receiveShadow=true
    const g=o.geometry,m=o.material
    if(!geometries.has(g)) {
      geometries.add(g)
      const streams=new Set([g.index,...Object.values(g.attributes)].filter(Boolean).map(a=>a.array))
      for(const a of streams) meshBytes+=a.byteLength
    }
    if(materials.has(m)) return
    materials.add(m)
    immerse(m,u)
    for(const value of Object.values(m)) {
      if(!value?.isTexture) continue
      textures.add(value)
      if(images.has(value.image)) continue
      images.add(value.image)
      textureBytes+=Math.ceil(value.image.width*value.image.height*4*(value.generateMipmaps?4/3:1))
    }
  })
  return {
    root,meshBytes,textureBytes,
    dispose(){
      for(const g of geometries) g.dispose()
      for(const m of materials) m.dispose()
      for(const tex of textures) tex.dispose()
      for(const image of images) image.close?.()
    },
  }
}

// Assets belong to a world session. Loading, switching tiers and leaving a
// region must not remove the last drawable model until its replacement exists.
export class Library {
  records=new Map()
  pending=0
  failures=0
  requests=0
  loadedBytes=0
  meshBytes=0
  textureBytes=0
  instances=[]
  frame=0

  constructor(uniforms) {
    this.uniforms=uniforms
    this.loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  }

  begin() {
    this.frame++
    this.instances.length=0
    for(const rec of this.records.values()) {
      rec.draws=0
      if(this.frame-rec.used>300) this.drop(rec)
    }
  }

  async load(rec) {
    this.pending++
    this.requests++
    const {id,controller:{signal}}=rec
    try {
      const bytes=await read(urls[id],signal)
      if(signal.aborted) return
      this.loadedBytes+=bytes.byteLength
      const {scene}=await this.loader.parseAsync(bytes,'')
      const assets=inventory(scene,this.uniforms)
      if(signal.aborted) return assets.dispose()
      rec.assets=assets
      this.meshBytes+=assets.meshBytes
      this.textureBytes+=assets.textureBytes
    } catch {
      if(!signal.aborted) {
        rec.retry=this.frame+240
        this.failures++
      }
    } finally { this.pending-- }
  }

  place(scene,id,offset,yaw,roll,scale) {
    if(!urls[id]) return false
    let rec=this.records.get(id)
    if(!rec || this.frame>=rec.retry) {
      rec={id,objects:[],draws:0,controller:new AbortController(),retry:Infinity}
      this.records.set(id,rec)
      void this.load(rec)
    }
    rec.used=this.frame
    if(!rec.assets) {
      const base=id-id%10
      let other
      for(let i=base;i<base+3;i++) {
        const alt=this.records.get(i)
        if(alt?.assets && (!other || Math.abs(i-id)<Math.abs(other.id-id))) other=alt
      }
      if(!other) return false
      rec=other
      rec.used=this.frame
    }
    const slot=rec.draws++
    const obj=rec.objects[slot]??=(slot===0?rec.assets.root:rec.assets.root.clone())
    obj.position.copy(offset)
    obj.rotation.set(0,yaw,roll,'YXZ')
    obj.scale.setScalar(scale)
    scene.add(obj)
    this.instances.push({id:rec.id,obj})
    return true
  }

  drop(rec) {
    this.records.delete(rec.id)
    rec.controller.abort()
    for(const o of rec.objects) o.removeFromParent()
    if(rec.assets) {
      this.meshBytes-=rec.assets.meshBytes
      this.textureBytes-=rec.assets.textureBytes
      rec.assets.dispose()
    }
  }

  reset() {
    for(const rec of this.records.values()) this.drop(rec)
    this.instances.length=0
    this.requests=this.loadedBytes=this.failures=0
  }
}
