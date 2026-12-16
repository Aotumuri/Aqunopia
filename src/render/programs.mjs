// Three releases a linked program with its last material. A shoal or
// a temporary coral can leave and return many times during one visit.
// Keep one retired owner per authored skin shader, never per animal,
// model, tile or visit. Retired materials will never be drawn again.
const linked=new WeakMap()

export function linkedSkin(material,uniforms) {
  linked.set(material,uniforms)
}

export class SkinPrograms {
  owners=new Map()

  hold(material,textures) {
    const uniforms=linked.get(material)
    if(!uniforms) return false
    // Two authored slots can share injected code while using different
    // map or side combinations in the surrounding Three program.
    const key=material.name+'|'+material.customProgramCacheKey()+(material.map?'|map':'')
    if(this.owners.has(key)) return false
    // The renderer has a separate set of live uniform values. Detach
    // both references before the library disposes the model's maps.
    for(const k of Object.keys(material))
      if(textures.has(material[k])) material[k]=null
    for(const slot of Object.values(uniforms))
      if(textures.has(slot.value)) slot.value=null
    this.owners.set(key,material)
    return true
  }

  clear() {
    for(const material of this.owners.values()) material.dispose()
    this.owners.clear()
  }
}
