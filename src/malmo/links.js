// Named trips keep their published pins. Ordinary area admission uses the
// validated site, its geographic footprint and the available regional field.
import {xz,es} from './places.js'
import {frameFor} from './world-grid.js'
import {regionalFootprint} from './coverage.js'
import {selectionKey} from '../creator/site.js'
import {propContact} from '../creator/displacement.js'
import {nearbySolids} from '../creator/streetscape.js'
import {touches} from '../creator/contract.js'
import {travelEdge} from './region-boundary.js'
import {bounds2} from '../creator/contours.js'

export const crossings=[
  {id:'emporia-entrance',revision:1,selection:{kind:'area',lon:12.9742853,lat:55.5636425,size:120},trip:'emporia'},
  {id:'349a4d15-34eb-41a1-a09d-a9a20621a309',revision:1,selection:{kind:'area',lon:12.9265432,lat:55.5869147,size:120},trip:'ovagen'}
]
export function crossingOf(meta){
  if(!meta?.selection||meta.kind!=='area'||meta.draft||meta.batch||meta.study||meta.legacy)return
  return crossings.find(c=>meta.id===c.id&&meta.rev===c.revision&&selectionKey(c.selection)===selectionKey(meta.selection))
}
export function streamable(meta){
  return regionalFootprint(meta)&&!meta.draft&&(!meta.batch||meta.regional===true)&&(!meta.sample||!!crossingOf(meta))
}
export function localBuild(res){
  if(!res?.site||!res.pkg||res.draft?.trial||res.area&&!res.area.regional||res.place?.batch&&!res.place.regional)return false
  const p=res.place,s=res.site
  if(p?.draft?(!(res.draft||res.privatePart)||!regionalFootprint(p)):res.draft||!streamable(p))return false
  return s.kind==='area'&&selectionKey(s.selection)===selectionKey(p.selection)&&
    JSON.stringify(s.ring)===JSON.stringify(p.ring)&&JSON.stringify(s.mark)===JSON.stringify(p.mark)
}
export function locate(res){
  if(!localBuild(res))throw Error('The saved area does not match the regional map.')
  return res.site.regional?res:{...res,site:frameFor(res.site)}
}

// An arrival that finishes late can safely replace the surrounding street if
// the moving body and the next short stretch of travel are still unobstructed.
// Never resolve an overlap by moving the player, clearing a wall or braking.
export function clearArrival(asset,player,car){
  const {x,z}=car||player
  if(!asset.contains(x,z,-18))return true
  const c=Math.cos(car?.angle||0),s=Math.sin(car?.angle||0)
  const radius=car?Math.max(.5,(car.width||1.93)/2)+.18:.45
  const span=car?Math.max(0,(car.length||4.54)/2-radius):0
  const parked=asset.street?.car
  const v=car?.vx||0,w=car?.vz||0
  const steps=Math.max(1,Math.ceil(Math.hypot(v,w)*.25/radius))
  const n=Math.max(1,Math.ceil(span/radius))
  for(let i=0;i<=steps;i++)for(let j=-n;j<=n;j++){
    const [u,q]=asset.here(x+v*.25*i/steps+c*span*j/n,z+w*.25*i/steps-s*span*j/n)
    if(parked&&Math.hypot(u-parked.x,q-parked.z)<2.54+radius)return false
    for(const block of nearbySolids(asset,u,q,radius)){
      if(!block.broken&&block.h>=.07&&(block.base??0)<=(car?.height||1.8)&&touches(block,u,q,radius))return false
    }
  }
  return true
}

// A canonical edge can pass through a city landmark. Keep the shared
// model and its matching contact when both units leave the apron clear.
// Any replacement, obstruction, spawn or active lane wins. This does
// not grant either package land or write access across the seam.
export function replacesLandmark(asset,p){
  const {pkg,blocks,here,site}=asset
  if(pkg?.objects?.some(o=>o.mesh===p.landmark))return true
  const [x,z]=here(...xz(p.x,p.z))
  const radius=Math.hypot(p.w,p.d)*.5+.15
  if(blocks.some(b=>!b.broken&&(b.base??0)<=p.h&&touches(b,x,z,radius)))return true
  for(const start of [site.spawn,asset.startX==null?null:here(asset.startX,asset.startZ)])
    if(start&&Math.hypot(start[0]-x,start[1]-z)<radius+.72)return true
  return !!pkg?.street?.lanes?.some(([a,b,c,d,w])=>{
    const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
    return Math.hypot(x-a-u*t,z-b-v*t)<radius+w*.5
  })
}

// Register exactly the visible authored solids. The travelling car stays
// in the Malmö frame. A car picked up *inside* the same building area must
// be able to leave it through the same street without changing controllers.
export function joinStreet(asset,malmo){
  const {nav,field}=malmo
  const {site,here}=asset
  if(!site.regional||!field)throw Error('The local map has not loaded.')
  const [l,t,r,b]=bounds2(site.regional)
  const solid={type:'published'}
  function probe(e,s,top,base,radius,except){
    if(e<l-radius||e>r+radius||s<t-radius||s>b+radius)return
    const [u,v]=here(...xz(e,s))
    for(const block of nearbySolids(asset,u,v,radius)){
      if(except?.asset===asset&&except?.house!=null&&block.houseIndex===except.house)continue
      if(block===except?.railBlock||block.broken||block.h<base||block.base>top)continue
      if(touches(block,u,v,radius)&&!propContact(block,except))return solid
    }
  }
  const detach=field.link(site.regional,probe)
  let restore,recoverGround
  try{
    restore=malmo.items?.replace?.(site.regional,p=>replacesLandmark(asset,p))
    recoverGround=asset.installGround?asset.installGround():malmo.paving?.replace?.(site.regional)
    asset.installGround=null
  }catch(err){restore?.();detach();throw err}
  let mounted=true
  function unplug(){
    if(!mounted)return
    detach();recoverGround?.();restore?.();mounted=false
  }
  const clearance=(x,z)=>travelEdge(x,z)
  function room(x,z,house=null,radius=.315,impact=null,y=0,top=y+1.75){
    return clearance(x,z)>=radius&&!nav.test(...es(x,z),top,y+.12,radius,house==null?impact:{asset,house})
  }
  asset.clearance=clearance
  asset.roomClear=room
  asset.clear=(x,z)=>room(x,z)
  asset.citySolid=(x,z,radius,impact)=>!room(x,z,null,radius,impact)
  const car={length:4.54,height:1.6,width:1.93}
  asset.carBlocked=(x,z,c,s,impact)=>nav.car(car,x,z,c,s,impact,true)
  asset.regional=true
  return unplug
}
