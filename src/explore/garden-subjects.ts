import { add, dist2, offset, type Vec } from '../core/math.ts'
import type { Plant } from '../world/garden.ts'
import { anchorSize, forestPlant } from '../world/kelp.ts'
import type { Subject } from './survey.ts'

type Sample = { offset:Vec, family:60|70|300 }

// Both plants have the same anchoring tissue. Resolve this one close
// subject at its bed. The crown and blades can be many metres away.
function base(p:Vec,roots:Plant[]) {
  let nearest=Infinity, name
  for(const plant of roots) {
    const size=anchorSize(plant)
    const d2=dist2(p,offset(plant.p,0,.31+.15*size,0))
    if(d2>size*size*.58 || d2>=nearest) continue
    nearest=d2
    name=plant.model==='kelp'?'bullKelp':'canopy'
  }
  return name
}

export function gardenSubjects(eye:Vec,plants:Plant[],samples:Sample[]) {
  const items:Subject[]=[],roots:Plant[]=[]
  for(const a of plants) {
    if(forestPlant(a)) roots.push(a)
    else {
      const host=a.tissue??a.fringe??a
      // Keep the observation coordinate stable. The visible crown
      // can lean sideways far enough to hide that point in stone.
      const rise=host.size*.35,lean=a.tissue?.pitch
      const item:Subject={p:offset(host.p,0,rise,0),subject:host.model,size:host.size}
      if(lean) {
        const across=rise*Math.sin(lean)
        item.aim=offset(host.p,across*Math.sin(host.yaw),rise*Math.cos(lean),across*Math.cos(host.yaw))
      }
      items.push(item)
    }
  }
  for(const hit of samples) {
    const p=add(eye,hit.offset)
    const subject=hit.family===60?base(p,roots):hit.family===300?'bullKelp':'canopy'
    if(subject) items.push({p,subject,size:.18})
  }
  return items
}
