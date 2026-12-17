// Keep the two advected coordinates periodic at the floating origin.
// The shorter clock closes every ripple and packet cycle. The slower
// clock closes the five-decimal rates of the large air and cloud fields.
export function weatherPhases(target:Float32Array,time:number) {
  target[0]=time*.187%4096
  target[1]=-time*.075%4096
  target[2]=time%5000
  target[3]=time%100000
}

// Windrows of air left in the upper water. The long, drifting
// return follows the current while smaller eddies mix the column.
// All horizontal rates wrap at the same origin as the long swell.
export const entrained=`
uniform vec4 uWeather;
float exposure() {
  return 1.-max(max(uZone.x,uZone.y),max(uZone.w,uZone.z));
}

vec2 aeration(vec2 pos,float h) {
  float time=uWeather.w;
  vec2 p=pos-uWeather.xy;
  vec2 current=mat2(26.,21.,-11.,66.)*p*(1./4096.);
  vec2 wind=textureLod(uAtlas,current+vec2(.00039,.00041)*time,2.).rg;
  vec2 roll=mat2(192.,89.,-72.,237.)*p*(1./4096.);
  vec2 swirl=textureLod(uAtlas,roll+vec2(.009,-.028)*h+wind*.13+vec2(.0027,.0031)*time,1.34).rg;
  vec2 eddy=mat2(527.,283.,-313.,831.)*p*(1./4096.);
  vec2 veil=textureLod(uAtlas,eddy+swirl*.143+vec2(.084,.114)*h-vec2(.0033,.0028)*time,1.86).rg;
  float convergence=smoothstep(.435,.642,dot(wind,vec2(.774,.226))+.131*(swirl.x-.5));
  float body=dot(swirl,vec2(.63,.37))+.359*(veil.y-.5);
  float cloud=smoothstep(.356,.721,body)*(.056+1.13*convergence*convergence);
  float bottom=.619+1.23*cloud+.84*convergence*swirl.y;
  float returnLight=cloud*exp(-.29*h)*(1.-smoothstep(.012,bottom,h));
  return vec2(returnLight,convergence*smoothstep(.451,.776,.386*swirl.x+.614*veil.x));
}
`
