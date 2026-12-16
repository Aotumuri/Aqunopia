import type { Color } from '../core/math.ts'

// Length in metres, cruise speed in m/s. Fins, bodies and local behavior share the key.
export type Manner = 'shy' | 'bold' | 'graze' | 'hunt' | 'drift' | 'pass'
export interface Species {
  size: number
  speed: number
  group: number
  manner: Manner
  school: number
  activity: number
}

function kind(size: number,speed: number,group: number,manner:Manner,school: number,activity = 1): Species {
  return {size,speed,group,manner,school,activity}
}

export const species = {
  anthias: kind(.064,.167,25,'shy',1),
  butterfly: kind(.29,.4,4,'graze',.42),
  tang: kind(.34,.57,8,'bold',.66),
  wrasse: kind(.365,.573,6,'graze',.38),
  clown: kind(.147,.28,5,'graze',.18),
  chromis: kind(.08,.182,41,'shy',1),
  jack: kind(.72,1.44,18,'shy',.9),
  barracuda: kind(1.36,1.82,3,'hunt',.4,-.62),
  shark: kind(2.78,1.55,1,'hunt',.14,-.33),
  ray: kind(2.65,.98,2,'pass',.21),
  turtle: kind(1.04,.47,1,'bold',.11),
  jelly: kind(.71,.15,8,'drift',.09,-.55),
  sleeper: kind(4.08,.448,1,'hunt',.04,-.291),
  silver: kind(.229,.394,22,'shy',.92,.26),
  lantern: kind(.32,.56,25,'shy',.84,-1),
  whale: kind(11.6,2.1,1,'pass',.04,.05),
  veil: kind(24,1.45,1,'pass',.02,-.84),
}
export type SpeciesKey = keyof typeof species

// The display phase belongs to a stable cohort slot. A temporary loss
// must not turn another animal into an adult between two refreshes.
export function displayPhase(kind:SpeciesKey,key:string) {
  return (kind==='anthias'||kind==='wrasse') && key.endsWith('#0')
}

export function appearance(kind:SpeciesKey,key:string) {
  if(kind==='anthias' && displayPhase(kind,key)) return 'lyretail'
  if(kind==='wrasse' && !displayPhase(kind,key)) return 'surge'
  return kind
}

export function lengthAtSpawn(kind:SpeciesKey,key:string,u:number) {
  if(kind==='wrasse') return displayPhase(kind,key) ? .384+.072*u:.217+.097*u
  if(kind==='anthias') return displayPhase(kind,key) ? .115+.035*u:.051+.019*u
  return species[kind].size*(.83+.42*u)
}

export interface Body {
  height: number
  width: number
  fork: number
  fin: Color
  back: Color
  flank: Color
  belly: Color
}

function form(height:number,width:number,fork:number, fin:Color,back:Color,flank:Color,belly:Color): Body {
  return {height,width,fork,fin,back,flank,belly}
}
const ivory: Color = [.97,.946,.815]
const silver: Color = [.74,.87,.87]
const amber: Color = [1,.668,.043]
export const bodies = {
  anthias: form(.127,.065,.78,[1,.25,.123],[.76,.074,.12],[1,.456,.048],[1,.73,.36]),
  butterfly: form(.249,.065,.21,amber,[.93,.725,.146],[1,.935,.65],ivory),
  tang: form(.195,.079,.49,amber,[.046,.083,.21],[.076,.412,1],[.4,.77,.99]),
  wrasse: form(.143,.081,.26,[.063,.269,.372],[.231,.051,.093],[.039,.319,.174],[.124,.432,.372]),
  clown: form(.175,.091,.11,[1,.471,.071],[.79,.184,.014],[1,.363,.026],[1,.71,.245]),
  chromis: form(.17,.073,.8,[.051,.296,.341],[.021,.152,.196],[.041,.399,.321],[.433,.548,.471]),
  jack: form(.116,.072,1,[.81,.577,.139],[.043,.121,.164],[.438,.558,.568],[.83,.845,.824]),
  barracuda: form(.062,.045,.87,[.397,.49,.49],[.102,.202,.26],[.454,.61,.639],silver),
  shark: form(.095,.083,.83,[.17,.263,.323],[.121,.238,.312],[.28,.42,.47],silver),
  silver: form(.083,.049,.47,[.37,.52,.572],[.105,.171,.22],[.634,.765,.79],[.859,.866,.778]),
  lantern: form(.103,.049,.78,[.096,.29,.46],[.032,.088,.162],[.087,.183,.233],[.16,.335,.41]),
  whale: form(.147,.113,.87,[.063,.119,.178],[.046,.096,.133],[.15,.257,.305],silver),
}
export type FishKey = keyof typeof bodies
