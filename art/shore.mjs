// Pack shell grain and the fine crevices into a color texture. The second
// map stores the GL tangent slopes and roughness. No source metadata.
import { load, encode } from './relief.mjs'

const [dir,out,color='84',slope='88']=process.argv.slice(2)
const hashes={
  diff:'2a016af5b70e86124cbfe044aff71367dac8884ec013f9ffdae1878b329f295c',
  nor_gl:'df52db3b8a02000ebb411d7dcbee06a005e9f75242eb0e92ee086a29704e2ff8',
  ao:'fb0399d2105c0cc25dfa8c86f7fc8e4a439392c6565a63fd9be1cbdc700a93aa',
  rough:'119384bc339dac5721b0893e487f8b3041da706fce5411e25a3eabec72f7e0e3',
}
const map=name=>load(dir,'coast_sand_04',name,hashes[name])
const diffuse=map('diff'),normal=map('nor_gl'),access=map('ao'),rough=map('rough')
for(let i=0;i<diffuse.length;i+=3){
  const open=access[i]/255
  const weight=.47+.67*open
  for(let c=0;c<3;c++) diffuse[i+c]=Math.min(255,Math.round(diffuse[i+c]*weight))
  normal[i+2]=rough[i]
}
encode(out,diffuse,6,color)
encode(out,normal,7,slope)
