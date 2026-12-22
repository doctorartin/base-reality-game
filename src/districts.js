import {active as enabled} from './generation.js'
import {shared} from './shared.js'
import {rundelen} from './rundelen.js'
// Display groups are independent from uploads. Never enlarge a kit's write
// boundary from these outlines. Green groups have an exterior circuit.
import shapes from './districts.json' with {type:'json'}
import {contains} from './areas.js'

export const zones=[
  {id:'core',label:'Malmö C',anchor:'Börshuset',pin:[-14,-49],spawn:[-6,10],rings:shapes.core,
    description:'Walk around Börshuset by the canal. Explore the station entrances and parking court. The train sheds form the eastern edge.'},
  {id:'post',label:'Neptunigatan',anchor:'Posthuset',pin:[-147,-28],rings:shapes.post,
    description:'Build Posthuset and Glasvasen. A public path wraps around Posthuset and joins the station square.'},
  rundelen,
  ...shapes.districts.map(z=>({...z,rings:shapes[z.id],anchor:z.label}))
]
export function addMalmoAreas(rows){
  if(zones.some(z=>z.cityBlock))return
  for(const [label,pin,ring,building,street] of rows){
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    const bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
    const id='M14-'+pin.map(v=>Math.round(v*100)).join('-')
    zones.push({id,label,pin,anchor:street,building,bounds,cityBlock:true,rings:[ring]})
  }
}
export const inZone=(rings,point)=>rings.reduce((matched,ring)=>matched!==contains(ring,point),false)
export const districtAt=point=>zones.find(z=>{const {bounds:b,rings}=z;return enabled(z)&&
  (!b||point[0]>=b[0]&&point[0]<=b[2]&&point[1]>=b[1]&&point[1]<=b[3])&&inZone(rings,point)})
export const stationRoof=point=>inZone(shapes.station,point)

// Street-level access only where the authored north and south surfaces
// already exist. No access through a facade, across the tracks or over water.
export function stationPaving(x,z){
  return x>=-105 && x<=-57 && z>=-47 && z<=-2.250215323300486 ||
    x>=-105 && x<=-53 && z>=-103 && z<=-73 ||
    x>=-97 && x<=-57 && z>=-55 && z<=-47 ||
    x>=32 && x<71 && z>=-200 && z<=-43 || x>=21 && x<32 && z>=-200 && z<=-180
}

export function paintDistricts(c,view,reach,selected,player,destinations=[],building=false){
  const badges=[]
  function trace(rings){
    c.beginPath()
    for(const ring of rings){
      c.moveTo(...view.scene(ring[0]))
      for(const p of ring.slice(1))c.lineTo(...view.scene(p))
      c.closePath()
    }
  }
  c.save()
  c.lineJoin='round'
  const m=view.metres
  const [px,py]=view.scene(player)
  // Place the badge next to its pin. Keep the exact player dot and the
  // clickable rectangle separate even with all four landmarks on a phone.
  function place(z,anchor,title,ink,w,major=false){
    const [u,v]=anchor
    const x=Math.max(6+w/2,Math.min(view.w-w/2-6,u))
    if(Math.abs(x-u)>w/2+12)return
    for(const dy of major?[-28,28,-52,52,0]:[0,-28,28]){
      const y=v+dy
      if(y<16||y>view.h-16)continue
      if(Math.abs(px-x)<w/2+9&&Math.abs(py-y)<26)continue
      if(badges.some(b=>Math.abs(x-b.x)<(b.w+w)/2+4&&Math.abs(y-b.y)<39))continue
      badges.push({x,y,w,z,title,ink,u,v})
      break
    }
  }
  // Play destinations are independent of selectable build lots. Render
  // these labels first while preserving the original hit test for the land.
  c.font='700 13px system-ui'
  for(const z of destinations){
    if(m>z.until&&selected!==z.id)continue
    const [x,y]=view.scene(z.spawn),title=z.label,ink='#06634d'
    if(x<0||x>view.w||y<0||y>view.h)continue
    const w=c.measureText(title).width+29
    place(z,[x,y],title,ink,w,!building)
  }
  for(const z of zones){
    if(!enabled(z))continue
    const [x,y]=view.scene(z.pin)
    if(z.bounds){
      const pad=(z.bounds[2]-z.bounds[0]+z.bounds[3]-z.bounds[1])/m+24
      if(x< -pad||x>view.w+pad||y< -pad||y>view.h+pad)continue
    }
    const active=selected===z.id,ready=shared(z.id)||z.spawn||z.id==='post'&&reach.loaded||z.unit?.loaded
    const build=!ready
    // Keep every old project and exportable selector reachable. A lot
    // becomes visible on selection or inside the existing builder flow.
    if(build&&!active&&!building)continue
    const ink=ready?'#056144':'#51558b'
    trace(z.rings)
    c.fillStyle=ready?'#17c18424':active?'#696bc761':'#757eb836'
    c.fill('evenodd')
    c.strokeStyle=ink
    c.lineWidth=active?3.5:ready?1.32:Math.max(.5,Math.min(1.7,3/m))
    c.stroke()
    if(m<2.8 && (z.spawn||z.id==='post'||z.building)){
      trace(z.spawn?shapes.station:z.id==='post'?reach.roofs:[z.building])
      c.fillStyle=ready?'#03684a3b':'#676baa44'
      c.fill();c.lineWidth=.85;c.stroke()
    }
    if(destinations.some(d=>d.id===z.id))continue
    if(m>5&&!active||m>2.2&&!ready&&!active||x<14||x>view.w-14||y<0||y>view.h||(!ready&&!build&&view.metres>.97))continue
    if(build&&!active&&m>.86)continue
    const title=build&&!active&&((m>.78&&z.id!=='post'&&z.id!=='south')||(z.cityBlock&&m>.5))?'+':z.label
    c.font='700 14px system-ui'
    const w=c.measureText(title).width+26
    place(z,[x,y],title,ink,w)
  }
  for(const {x,y,u,v,ink} of badges){
    if(y===v)continue
    c.beginPath();c.moveTo(u,v);c.lineTo(x,y)
    c.strokeStyle='white';c.lineWidth=4;c.stroke()
    c.strokeStyle=ink;c.lineWidth=2;c.stroke()
    c.beginPath();c.arc(u,v,4,0,Math.PI*2);c.fillStyle=ink;c.fill()
    c.strokeStyle='white';c.lineWidth=1.5;c.stroke()
  }
  for(const {x,y,w,title,ink} of badges){
    c.font='700 13px system-ui'
    c.fillStyle=ink;c.beginPath();c.roundRect(x-w/2,y-17,w,34,13);c.fill()
    c.strokeStyle='#ffffffed';c.lineWidth=1.5;c.stroke()
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(title,x,y)
  }
  c.beginPath();c.arc(px,py,6,0,Math.PI*2);c.fillStyle='#325fdf';c.fill()
  c.strokeStyle='white';c.lineWidth=2;c.stroke()
  c.restore()
  return badges
}

// Distance to the boundary, rather than a label pin across the street.
export function buildableAt(x,z,postBuilt){
 let best,score=Infinity
 for(const a of zones){
  if(a.legacy||a.spawn||a.id==='post'&&postBuilt||a.unit?.loaded)continue
  const b=a.bounds
  if(b&&Math.hypot(Math.max(0,b[0]-x,x-b[2]),Math.max(0,b[1]-z,z-b[3]))>=score)continue
  if(shared(a.id))continue
  if(inZone(a.rings,[x,z]))return a
  for(const ring of a.rings)for(let i=0;i<ring.length;i++){
   const [u,v]=ring[i],[s,t]=ring[(i+1)%ring.length],dx=s-u,dz=t-v
   const f=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
   const d=Math.hypot(x-u-f*dx,z-v-f*dz)
   if(d<score){score=d;best=a}
  }
 }
 return best
}
