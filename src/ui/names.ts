import type { SpeciesKey } from '../life/species.ts'
import type { Options } from '../state/session.ts'
import type { Climate } from '../world/ocean.ts'
import { localize } from './text.ts'

type Pair = [string,string]
export const places: Record<Climate,Pair> = {
  lagoon:['光の浅瀬','Sunlit shallows'], garden:['珊瑚の庭','Coral gardens'],
  forest:['海藻の森','Kelp forest'], sands:['白砂の波紋','White sand ripples'], ridge:['岩礁帯','Rocky reef'],
  blue:['外洋','Open ocean'], shelf:['薄明の斜面','Twilight slope'], trench:['深海溝','Abyssal trench'],
  ice:['氷晶の海','Frost shelf'], vents:['熱水域','Thermal field'], bloom:['夜光の淵','Luminous basin'],
}
export const wildlife: Record<SpeciesKey,Pair> = {
  anthias:['キンギョハナダイ','Lyretail anthias'],butterfly:['ツノダシ','Moorish idol'],
  tang:['ナンヨウハギ','Blue tang'],wrasse:['ベラの仲間','Reef wrasse'],
  clown:['クマノミの仲間','Clownfish'],chromis:['デバスズメダイ','Blue-green chromis'],
  jack:['アジの群れ','Shoaling jack'],barracuda:['オニカマス','Great barracuda'],
  shark:['ツマグロ','Blacktip reef shark'],ray:['オニイトマキエイ','Giant manta ray'],
  turtle:['アオウミガメ','Green sea turtle'],jelly:['アマガサクラゲ','Parasol jelly'],
  lantern:['ハダカイワシの仲間','Lanternfish'],whale:['ヒゲクジラの仲間','Baleen whale'],
  sleeper:['ニシオンデンザメ','Greenland shark'],
  silver:['氷海の銀魚','Shelf silverfish'],
  veil:['薄明の大翼','Twilight glider'],
}
export const subjects: Record<string,Pair> = {
  ...places,...wildlife, boulder:['転石','Boulder'],pillar:['岩柱','Rock spire'],
  eelgrass:['アマモ','Eelgrass'],ribbon:['リボン状の海草','Ribbon grass'],
  kelp:['カジメの仲間','Kelp'],bullKelp:['ブルケルプ','Bull kelp'],canopy:['オオウキモ','Giant kelp'],
  frost:['氷晶','Ice crystals'], bells:['ホタルウミエラ','Lantern sea pen'],
  vent:['熱水噴出孔','Hydrothermal vent'],star:['ヒトデ','Sea star'],
  antler:['枝サンゴ','Staghorn coral'],violet:['紫の枝サンゴ','Violet acropora'],
  ember:['アカミドリイシ','Fire acropora'], fan:['ウミウチワ','Sea fan'],
  gold:['黄金の葉状サンゴ','Gold scroll coral'],peony:['バラサンゴ','Rose coral'],
  indigo:['青紫の葉状サンゴ','Indigo scroll coral'],sponge:['筒状の海綿','Tube sponge'],
  cauliflower:['ハナヤサイサンゴの仲間','Cauliflower coral'],
  basket:['編み籠カイメン','Woven glass sponge'],
  lobe:['塊状サンゴ','Boulder coral'],cove:['海食洞','Sea cave'],
  outline:['輪郭','Outline'], pattern:['模様','Pattern'],signal:['脈動','Pulse'],feature:['景観','Scenery'],
}
export function nameOf(key: string,options: Options): string {
  const pair = Object.hasOwn(subjects,key) ? subjects[key] : subjects.feature
  return localize(pair,options)
}
