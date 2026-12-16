import { clamp, type Vec } from '../core/math.ts'

// Positions on the supporting cord in shoot heights. A mature stipe
// can lie almost horizontally for the last ten metres. Evaluating a
// single point at the visitor's depth loses both the bend and the bud.
const spines={
  70:[[.031,.71,-.013],[.055,.813,-.005],[.158,.892,0],[.321,.977,.019],[.482,.986,.017]],
  80:[[.054,.71,.007],[.139,.90,.022],[.166,.982,.044]],
  90:[[.043,.71,0],[.101,.975,0],[.296,.968,.078],[.407,.961,.014],[.426,.99,-.064]],
}

// Include the mean displacement of the current in the world frame.
// Do not let each small ripple or visitor deflection change the tier.
export function frondRange(base:Vec,scale:number,yaw:number,family:70|80|90) {
  const x=-base.x/scale,y=-base.y/scale,z=-base.z/scale
  const c=Math.cos(yaw),s=Math.sin(yaw)
  let ax=0,ay=0,az=0,best=Infinity
  for(const [u,b,v] of spines[family]) {
    const bx=u*c+v*s+.035*b,bz=v*c-u*s
    const dx=bx-ax,dy=b-ay,dz=bz-az
    const rx=x-ax,ry=y-ay,rz=z-az
    const t=clamp((rx*dx+ry*dy+rz*dz)/(dx*dx+dy*dy+dz*dz))
    best=Math.min(best,(rx-t*dx)**2+(ry-t*dy)**2+(rz-t*dz)**2)
    ax=bx
    ay=b
    az=bz
  }
  return Math.sqrt(best)*scale
}
