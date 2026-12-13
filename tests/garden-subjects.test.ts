import { test } from 'node:test'
import assert from 'node:assert/strict'
import { offset, vec } from '../src/core/math.ts'
import { gardenSubjects } from '../src/explore/garden-subjects.ts'
import { viewSubject } from '../src/explore/survey.ts'
import { fresh, identifier, settings } from '../src/state/session.ts'
import { readArchive } from '../src/state/validate.ts'
import { nameOf } from '../src/ui/names.ts'
import type { Plant } from '../src/world/garden.ts'
import { Obstacles, ellipsoid } from '../src/world/solids.ts'

test('recognise the exposed crown in the water column without seeing through rock',()=>{
  const pose=fresh(0).pose
  pose.pitch=0
  const rocks=new Obstacles(),sea={floor:()=>-32,obstacles:rocks,surface:0}
  const crown=vec(0,0,-3.4)
  const samples=gardenSubjects(pose.p,[],[
    {offset:vec(.02,0,-5),family:70},{offset:crown,family:300},
  ])
  assert.equal(viewSubject(pose,samples,sea)?.subject,'bullKelp')
  assert.deepEqual(samples[1].p,offset(pose.p,0,0,-3.4))
  rocks.include([ellipsoid(offset(pose.p,0,0,-2),vec(.5,.5,.5))])
  assert.equal(viewSubject(pose,samples,sea),undefined)
})

test('shared base follows the nearest attached stipe and a gap cannot select a giant',()=>{
  const p=vec(40,-25,-78)
  const roots=[{p,size:15,model:'canopy'},{p:offset(p,1,0,0),size:14,model:'kelp'}] as Plant[]
  assert.deepEqual(gardenSubjects(p,roots,[]),[])
  const samples=gardenSubjects(p,roots,[
    {offset:vec(.046,.48,.058),family:60},{offset:vec(.91,.47,0),family:60},
    {offset:vec(0,2,0),family:60},
  ])
  assert.deepEqual(samples.map(s=>s.subject),['canopy','bullKelp'])
})

test('older notes and new single-float observations retain their separate names on import',()=>{
  const world=fresh(0)
  for(const subject of ['kelp','bullKelp','canopy'])
    world.observations.push({id:identifier(),subject,p:vec(40,-7,-80),alias:'',text:'',time:0,star:false})
  const loaded=readArchive(JSON.stringify({world,photos:{}}),0)
  const names=(language:string)=>loaded.world.observations.map(n=>nameOf(n.subject,settings(language)))
  assert.deepEqual(names('ja'),['カジメの仲間','ブルケルプ','オオウキモ'])
  assert.deepEqual(names('en'),['Kelp','Bull kelp','Giant kelp'])
})
