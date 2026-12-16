import { TAU, tint, vec, type Color, type Vec } from '../core/math.ts'
import { Mesh, Mat, STRIDE } from './mesh.ts'
import { clast, shard } from './breccia.ts'

type Arc = (a:number)=>Vec

// A narrow bank of grains rises around each buried object. Its inner
// annulus is shaded by the overhanging rim. All outer points disappear
// into the bed. Both parts receive the displacement in surfaceVS.
function lip(mesh:Mesh,outline:Arc,lod:number,bowl=false,relief=1) {
  const sides=[36,17,9][lod]
  const rows=lod===2?[[.411,.033,.638],[1.003,.009,.951],[1.317,-.019,1]]:
    [[.339,.024,.428],[.654,.041,.614],[.874,.034,.782],[1.01,.015,.926],[1.136,.002,.987],[1.351,-.015,1]]
  const start=mesh.count
  for(const [r,h,l] of rows) for(let i=0;i<sides;i++){
    const a=TAU*i/sides
    const {x,z}=outline(a)
    const light=bowl ? .84+.16*l : l
    // The buried edge must meet the floor at a shallow angle.
    // A steep skirt reads as a ring of occlusion in the sand.
    const decayed=Math.max(0,Math.min(1,(1.29-r)*3.7))
    const wind=.009*Math.sin(a*4.0+1.82*r)+.007*Math.cos(a*9.0-r)
    const lobe=.5+.232*Math.sin(a*3+1.27)+.237*Math.sin(a*5-.62)
    const y=relief*((bowl?.45:1)*h+decayed*(wind-.013*(1-lobe)))
    const fan=1+(lobe-.5)*.084
    mesh.vertex(vec(x*r*fan,y,z*r*fan),vec(x*.084,1,z*.084),[1,1,1],Mat.rim,0,0,0,light)
  }
  for(let j=0;j<rows.length-1;j++) for(let i=0;i<sides;i++){
    const k=start+j*sides+i,h=start+j*sides+(i+1)%sides
    mesh.quad(k,h,h+sides,k+sides)
  }
}

// A growth front expands from an offset umbo. The hinge flares, the
// lower edge flutes with each radial rib and abrasion takes an uneven
// bite through the lip. The inner layer rolls back under the edge.
export function valve(lod:number,inside:boolean) {
  const mesh=new Mesh()
  const n=[112,56,21][lod],m=[16,7,3][lod]
  const shade:Color=inside?[.831,.738,.682]:[.92,.753,.619]
  function outline(a:number) {
    const u=Math.sin(a),v=Math.cos(a)
    const flap=.131*Math.exp(-68*(Math.abs(u)-.424)**2)*Math.max(0,-v)**4
    const damage=inside?.61*Math.max(0,Math.cos(a+.62))**7:.21*Math.max(0,Math.sin(a+.39))**17
    const breakage=damage*(.902+.047*Math.cos(21*a)+.073*Math.sin(33*a))
    const span=(inside?.39:.496)*(1.+.091*v+.082*u)
    const x=(u*span+Math.sign(u)*flap)*(1.-breakage)
    const z=(v*.477-.084*flap+.031*Math.sin(3*a+.79))*(1.-breakage)
    return vec(x,0,z)
  }
  const point=(u:number,v:number)=>{
    const a=u*TAU
    const i=Math.round((2*m+1)*v)
    const insideWall=i>m
    const t=.001+.999*(insideWall?(2*m+1-i)/m:i/m)
    const {x,z}=outline(a)
    const pit=Math.atan2(x,z+.507)
    const rib=(inside?28:38)*pit+.36*Math.sin(5*pit+t)
    const rise=lod===2?0:Math.cos(rib)*((inside?.009:.015)+.003*Math.cos(2*pit))
    const ring=1.+(lod===2?0:.017*Math.sin(rib)*Math.max(0,z*2))
    const y=(inside?.197:.245)*(1.-t*t)**.831
    const thickness=.019+(inside?.047:.008)*(1.-t*t)
    const h=y+rise*t+.052*Math.sin(a-.312)*t-(insideWall?thickness:0)
    const q=t*ring
    return vec(q*x,inside?.182-h:h-.051,q*(z+.318)-.318)
  }
  mesh.patch(n,2*m+1,point,(u,v)=>{
    const outer=v<=.5
    const stain=.897+.068*Math.cos(11*u*TAU+2.05)+.077*Math.sin(21*u*TAU-3*v)
    const pigment:Color=outer?shade:[.85,.815,.761]
    return tint(pigment,stain+(!outer?.14:0))
  },Mat.valve,{wrap:true,flip:!inside,light:(_u,v)=>inside?.61+.363*(1-Math.abs(v-.5)*2):.496+.462*(1.-v)})
  lip(mesh,outline,lod,inside,inside?.75:1)
  return mesh.finish()
}

function reefGrain(lod:number,branch:boolean) {
  const mesh=new Mesh()
  if(branch) {
    shard(mesh,vec(-.383,-.063,0),TAU*.25,.128,.783,.146,lod,23)
    if(lod<2) shard(mesh,vec(-.088,-.026,0),TAU*.25-.67,.081,.361,.431,lod,44)
  } else {
    clast(mesh,vec(0,-.031,0),.334,.02,417,lod,[.333,.271,.178])
    clast(mesh,vec(-.235,.027,.077),.163,-.25,819,lod,[.557,.445,.318])
  }
  for(let k=9;k<mesh.vertices.length;k+=STRIDE) mesh.vertices[k]=Mat.fragment
  lip(mesh,a=>vec(.466*Math.sin(a),0,(branch?.161:.279)*Math.cos(a)),lod,false,branch?.5:.78)
  return mesh.finish()
}

export const grains={
  valve:(lod:number)=>valve(lod,false),
  nacre:(lod:number)=>valve(lod,true),
  worn:(lod:number)=>reefGrain(lod,false),
  stem:(lod:number)=>reefGrain(lod,true),
}
