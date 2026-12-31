// Both the atlas and the play controller consume the same edges. These
// boundaries never grant build rights, and the atlas never modifies them.
import {travelEdge} from './malmo/region-boundary.js'
import {outline,ll} from './malmo/places.js'
import {S,lonLat} from './stockholm/places.js'
import {perimeter,edgeDistance} from './stockholm/streets.js'

const south=outline.map(p=>ll(...p))
const north=perimeter.map(([x,z])=>lonLat(S+x,S+z))
export const cityLimits={malmo:south,stockholm:north}

// A play limit stops travel without counting as a collision, including
// the two stunt vehicles. Clipping a rectangle corner over a diagonal
// boundary would still leave part of the player on the wrong side.
export function vehicleMargin(m,x=m.x,z=m.z,c=Math.cos(m.angle),s=Math.sin(m.angle)){
  const clearance=(u,v)=>m.place?m.place.clearance(u,v):m.stock?edgeDistance(u-S,v-S):travelEdge(u,v)
  const d=clearance(x,z),front=m.length*.5,side=m.width*.5
  if(d>front+side+24)return d
  let gap=d
  if(m.bus&&m.spans){
    for(const part of m.spans)gap=Math.min(gap,clearance(part.x,part.z)-1.59)
    return gap
  }
  for(const a of [-front,0,front])for(const w of [-side,side])
    gap=Math.min(gap,clearance(x+a*c+w*s,z-a*s+w*c))
  // Also cover the rounded ends of the wheel collision probes.
  const r=m.stock?(m.bike?.31:1):(m.bike?.34:.91)
  const u=(front-r)*c,v=(front-r)*s
  return Math.min(gap,clearance(x+u,z-v)-r,clearance(x-u,z+v)-r)
}

export function paintExtent(c,path,metres=1){
  c.save()
  c.lineJoin='round'
  c.fillStyle='#22c99717';c.fill(path)
  c.strokeStyle='#ffffffed';c.lineWidth=5*metres;c.stroke(path)
  c.strokeStyle='#05674f';c.lineWidth=2.69*metres;c.stroke(path)
  c.restore()
}
export function outlineMap(c,view,id){
  const ring=cityLimits[id]
  if(!ring||view.metres>34)return
  const p=new Path2D()
  p.moveTo(...view.project(ring[0]))
  for(let i=1;i<ring.length;i++)p.lineTo(...view.project(ring[i]))
  p.closePath()
  paintExtent(c,p)
}
export function fitCity(view,id){
  const points=cityLimits[id].map(p=>view.project(p))
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
  const x=Math.min(...xs),X=Math.max(...xs),y=Math.min(...ys),Y=Math.max(...ys)
  const {w,h}=view
  const top=h<=500?88:128,bottom=h<=500?98:w<=650?163:117
  const width=Math.max(138,w-108),height=Math.max(140,h-top-bottom)
  view.move(Math.max((X-x)/width,(Y-y)/height),[w*.5,top+height/2],[(X+x)*.5,(Y+y)*.5])
}
