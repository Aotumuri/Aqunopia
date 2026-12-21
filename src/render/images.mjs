import * as T from 'three'

async function decode(data) {
  return createImageBitmap(new Blob([data],{type:'image/png'}),{colorSpaceConversion:'none'})
}

// Each live model owns one lease per source, including during decoding.
// Three shares the underlying Source across clones while retaining each
// material's own UV transform. The last consumer closes the bitmap.
export class ImagePool {
  records=new Map()
  transferred=0
  bytes=0

  constructor(paths,read,owner,bitmap=decode) {
    this.paths=paths
    this.read=read
    this.owner=owner
    this.bitmap=bitmap
  }

  acquire(slots) {
    const records=slots.map(index=>{
      let item=this.records.get(index)
      if(!item) {
        item={index,refs:0,controller:new AbortController()}
        this.records.set(index,item)
        item.ready=this.load(item)
      }
      item.refs++
      return item
    })
    const sources=new Set()
    let released=false
    return {
      ready:Promise.all(records.map(item=>item.ready)).then(maps=>{
        for(const map of maps) sources.add(map.source)
      }),
      owns:map=>sources.has(map.source),
      get storage(){return [...new Set(records)]},
      extension:parser=>({
        name:'sharedImages',
        loadTexture:index=>{
          const id=parser.json.textures[index].source
          const map=records[id].texture.clone()
          parser.associations.set(map,{textures:index})
          return Promise.resolve(map)
        },
      }),
      release:()=>{
        if(released) return
        released=true
        for(const item of records) if(!--item.refs) this.drop(item)
      },
    }
  }

  async load(item) {
    const {signal}=item.controller
    const data=await this.read(this.paths[item.index],signal)
    signal.throwIfAborted()
    this.transferred+=data.byteLength
    const image=await this.bitmap(data)
    if(signal.aborted) {
      image.close()
      signal.throwIfAborted()
    }
    const texture=new T.Texture(image)
    texture.flipY=false
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.needsUpdate=true
    item.texture=texture
    item.bytes=Math.ceil(image.width*image.height*4*4/3)
    this.bytes+=item.bytes
    this.owner.textureBytes+=item.bytes
    return texture
  }

  drop(item) {
    this.records.delete(item.index)
    item.controller.abort()
    if(!item.texture) return
    item.texture.dispose()
    item.texture.image.close()
    this.owner.textureBytes-=item.bytes
    this.bytes-=item.bytes
  }
}
