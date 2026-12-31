// Only the traversal boundary changes. Doors, credits, population, ownership
// and publication continue using the signed authored polygon in places.js.
import release from './region-route.json' with {type:'json'}
import {es,edge,scale} from './places.js'
import {inside,along} from '../stockholm/streets.js'

const xs=release.boundary.map(p=>p[0]),zs=release.boundary.map(p=>p[1])
const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs)
const near=(e,s,radius)=>e>=l-radius&&e<=r+radius&&s>=t-radius&&s<=b+radius

// Fail back to the original boundary if a future city release no longer
// matches the audited houses. A network delay never removes this route.
let compatible=true,field=null
// Installed only for geographic free travel, never for a private package
// editor, a disconnected legacy parcel or an incompatible base release.
export function registerField(value){if(compatible)field=value}
export function outerMargin(x,z){
  return compatible&&field?field.rim(...es(x,z))*scale:null
}
export function protectBoundary(){compatible=false}
export function beyondPilot(x,z){
  const [e,s]=es(x,z)
  return field!==null&&(!near(e,s,0)||!inside(release.boundary,e,s))
}
export function unbuiltStreet(x,z){
  if(!compatible)return false
  const [e,s]=es(x,z)
  return (field?field.distance(e,s)>=0:near(e,s,0)&&inside(release.boundary,e,s))&&edge(x,z)<0
}

// The signed union in a collar around both portals. Taking max of two
// signed distances produces a false play limit in the middle of the road.
export function travelEdge(x,z){
  const [e,s]=es(x,z)
  if(compatible&&field)return field.distance(e,s)
  const d=edge(x,z)
  if(!compatible)return d
  if(!near(e,s,26))return d
  let nearest=Infinity
  for(const line of release.sides){
    for(let i=1;i<line.length;i++)nearest=Math.min(nearest,along(e,s,line[i-1],line[i]))
  }
  return (d>=0||inside(release.boundary,e,s)?1:-1)*Math.sqrt(nearest)*scale
}

export function approachCars(){
  const cars=[]
  if(!compatible)return cars
  for(const i of [0,release.route.length-1]){
    const [[e,s],...line]=release.approaches[i?1:0]
    const [x,z]=line.at(-1),len=Math.hypot(e-x,s-z),u=(e-x)/len,v=(s-z)/len
    // One ordinary parked car near either mouth. Keep a full lane through
    // the centreline. The mobility service verifies entry and collision.
    cars.push({e:e+u*24-v*2.8,s:s+v*24+u*2.8,u,v,id:release.region+'-'+i})
  }
  return cars
}

// Even a correctly aligned parking bay can close the only usable lane
// through a narrow entry. Reserve the audited approaches, including the
// authored ends, for moving vehicles. This never relocates a parked car.
export function streetApproach(x,z){
  const [e,s]=es(x,z)
  return compatible&&near(e,s,40)&&release.approaches.some(path=>
    path.some((b,i)=>i&&along(e,s,path[i-1],b)<6.4**2))
}
