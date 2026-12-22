// A single stair section feeds the model, camera, pedestrian grade,
// navigation and the ground cut. The bank end points are surveyed.
// Treads and sculptures between them are estimated from street views.
import data from './sodertull.json' with {type:'json'}
import {es} from './places.js'

const {min,max,sin,cos,atan2,abs}=Math
export const {run,riser,tread,steps}=data
export const foot=-riser*steps
export const flights=data.flights.map(row=>{
  const [x,z]=row.start,a=atan2(z-row.end[1],row.end[0]-x)
  return {...row,a,x,z,c:cos(a),s:sin(a)}
})

// v=0 is the canal edge. The upper landing is at v=−run.
// One continuous grade joins the tread centres so the animated body
// and its following camera don't jump vertically on every footfall.
function height(e,s,view){
  if(e<34||e>195||s<818||s>888)return
  for(const f of flights){
    const u=f.c*(e-f.x)-f.s*(s-f.z)
    if(u<f.left||u>f.right)continue
    const v=f.s*(e-f.x)+f.c*(s-f.z)
    if(view&&v>0&&v<12.15)return -4.297
    if(v< -run||v>.001)continue
    return -riser*min(steps,max(0,(v+run)/tread))
  }
}

export function inclined(e,s){
  return height(e,s,false)!=null
}
export function descent(x,z,view=false){
  if(x<761||x>885||z<58||z>255)return
  return height(...es(x,z),view)
}
export function bankFlight(a,b){
  if(a[1]<840||a[1]>875)return
  return flights.find(f=>{
    const pair=(p,q)=>abs(p[0]-q[0])<.11&&abs(p[1]-q[1])<.11
    return pair(f.start,a)&&pair(f.end,b)||pair(f.end,a)&&pair(f.start,b)
  })
}
