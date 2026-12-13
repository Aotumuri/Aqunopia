// Preserve tangent XY and store the associated roughness in B. All
// derivatives come directly from credited originals. Keep RGB at 4:4:4.
import { load, encode } from './relief.mjs'

const [dir,out,quality='90']=process.argv.slice(2)
const inputs=[
  ['seaside_rock',8,
    'a08c85d5c5b57484892ecfc0569512ecfd75d4e499a15bc142779aaf61d8d6a7',
    '308e154e8b68c79e119609bfc6a724299b1454e52c68b90fa9f5814cff5b18dc'],
  ['rocks_ground_06',9,
    '9dd8e0ef4e845290d44b7007ea257330a971eda51f11be16dbc5aa8c5583e3ac',
    'cd61be42e46dc8db5a35d83b6d721607e63da066191318cf0687a60a21f587ef'],
]

for(const [name,id,n,r] of inputs) {
  const vec=load(dir,name,'nor_gl',n),rough=load(dir,name,'rough',r)
  for(let i=0;i<vec.length;i+=3) vec[i+2]=rough[i]
  encode(out,vec,id,quality)
}
