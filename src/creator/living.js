// The upload supplies dimensions and placements only. This module binds
// them to the same drawing routines and actor factory used by Malmö.
import {visibleTriangles} from './mesh-finishes.js'
import {captureBalconies} from '../rooms/balconies.js'
import * as T from 'three'
import {entry} from '../entrances.js'
import {localWalkers,finishStreet} from './streetscape.js'
import {actor} from '../people.js'
import {A} from '../malmo/materials.js'
import {prepareHouses,paintHouse} from '../malmo/facades.js'
import {elevation} from '../malmo/detail.js'
import {busStop} from './street-details.js'
import {stopFurniture} from '../malmo/hallplats.js'
import {streetDoor} from '../malmo/addresses.js'
import {landing} from '../malmo/roofs.js'
import {stream} from '../malmo/streetcraft.js'
import {Batch,oval} from '../stockholm/geometry.js'
import {threshold,glazedWidth,localDoorSlot} from './contract.js'
import {local} from './site.js'
import {districtHouse} from './house.js'
export {districtHouse}
import {routes,paintEnvelope} from './decks.js'

const {sin,cos,PI}=Math
// The same language as the paired glass doors at Sergels torg. A
// stainless sill, luminous transom, dark reveals and safety markings
// distinguish the usable bay even when the approach has no sign.
function glassDoor(f,w,h){
  const black=0x232629,metal=0xb3b6b5
  f.panel(1-w/2-.084,.008,w+.168,h+.11,black,.019)
  f.panel(1-w/2,.055,w,h-.125,0x93918a,.032,A.room,[0,.02,.52,.53])
  f.panel(1-w/2,.024,w,.151,metal,.08,A.cast)
  f.box(1,h+.047,w+.2,.163,.136,black,.071)
  f.panel(1-w*.47,h-.004,w*.94,.032,0xf5dfb3,.146)
  f.box(1,h*.5,.053,h,.091,black,.074)
  f.box(1,.018,w+.18,.042,.20,0x81807a,.066,A.cast)
  for(const sign of [-1,1]){
    f.box(1+(w*.5+.035)*sign,h*.5,.096,h,.142,black,.063)
    f.box(1+.141*sign,1.128,.044,.71,.083,metal,.087)
    f.panel(1+(sign>0?.047:-w/2),1.386,w*.5-.047,.018,metal,.112)
    for(let i=1;i<=5;i++)
      f.panel(.96+sign*(.09+(w*.5-.18)*i/6),1.45,.08,.046,0xf8f2d6,.10)
  }
}
export function frontages(...args){return finishStreet(frontageSteps(...args))}
export function* frontageSteps(b,site,pkg,group,world){
  const mats=b.materials,homes=pkg.street.houses,houses=homes.map(districtHouse)
  prepareHouses({houses},mats)
  for(const {fascia:f} of homes)if(f)mats.letter(f.text,f.back,f.ink,f.width/f.size,'bold',39)
  if(pkg.objects?.some(o=>o.mesh==='br/shelter@1'))
    stopFurniture(new Batch(mats),busStop(site))
  mats.letters.lock()
  const doors=[],here=(x,z)=>local(site.game,[x,z])
  const scene={group,mats,here,world}
  const access=pkg.street.version===3?routes(b,site,pkg.street,world,group.rotation.y):null
  for(const [i,q] of houses.entries()){
    yield
    const home=homes[i]
    captureBalconies(b,home,group,group,world)
    if(home.tint)q.appearance.wall=parseInt(home.tint.slice(1),16)
    if(home.roof==='clay')Object.assign(q.appearance,{roofTile:A.pantile,cover:0xf0d6b9})
    else if(home.roof==='zinc')Object.assign(q.appearance,{roofTile:A.cast,cover:0xa7acad})
    else if(home.roof==='slate')Object.assign(q.appearance,{roofTile:A.roof,cover:0x666872})
    q.openings=(home.doors||(home.entry?[home.entry]:[])).map(p=>({...threshold(home.ring,p),glazed:glazedWidth(home,p),
      edge:home.ring===q.ring?p[0]:(q.ring.length*2-p[0]-2)%q.ring.length}))
    if(home.terrace)Object.assign(q.appearance,{cover:home.terrace==='lawn'?0xabc099:0xd9d8d1,roofTile:A[home.terrace]})
    if(home.skin)paintEnvelope(b,home,q)
    else paintHouse(b,q,true,!home.terrace)
    if(home.fascia){
      const f=home.fascia,{x,z,angle,nx,nz}=threshold(home.ring,f.at)
      b.box(x+.186*nx,f.bottom+f.size/2,z+.186*nz,f.width+.038,f.size+.041,.097,
        parseInt(f.back.slice(1),16),angle)
      b.sign(x+.242*nx,f.bottom,z+.242*nz,f.width,f.size,angle,f.text,f.back,f.ink,'bold',39)
    }
    for(const [k,{x,z,angle,nx,nz,size,glazed,edge}] of q.openings.entries()){
      // Draw an off-bay entrance at its measured position. Every opening,
      // including doors painted by the native façade, gets a checked target.
      const lintel=q.windows?.[edge]?q.h/q.floors:q.h
      const pad=size?.04:.16,[width,h]=size||[glazed||1.28,Math.min(glazed?2.68:2.58,lintel-.24)]
      if(!size){
        const f=elevation(b,[x-nz+nx*pad,z+nx+nz*pad],[x+nz+nx*pad,z-nx+nz*pad])
        if(glazed)glassDoor(f,width,h)
        else streetDoor(f,1,.03,width,h,q.appearance,null,false,q.id)
      }
      const [X,Z]=world(x+nx*pad,z+nz*pad)
      const a=angle+group.rotation.y
      const d=entry(q.name||pkg.name,X,Z,sin(a),cos(a),width,h,.19,.03)
      d.slot=localDoorSlot(site,i,k)
      d.district=q
      d.placeRoof=home.occupancy?.roof===false?()=>null:home.terrace?()=>access(i,q.openings[k]):()=>landing(d,scene)
      doors.push(d)
    }
  }
  mats.seal()
  return doors
}
export function fountain(b,x,z){
  const rim=oval(x,z,1.72,1.72,32)
  b.extrude(rim,.01,.44,0x777777,A.granite,1.82,0xd6d0c6)
  b.surface([oval(x,z,1.54,1.54,32)],.452,0x90c8ce,A.water,3)
  b.post(x,.456,z,.28,.137,0x504f45,12,.094)
  for(let i=0;i<8;i++)stream(b,x,z,i*PI/4,.72,.46,.68,1.24,.025,10)
}
export function installWalkers(asset,outside,defer=false){
  const people=[]
  const pending=[...asset.pkg.objects.filter(q=>q.mesh==='br/walker@1'),...localWalkers(asset)]
  function add(o){
    const [x,z]=asset.world(o.x,o.z)
    const p=actor(outside.scene,o.outfit??[9,2,7,10][people.length],x,z,asset.angle+o.turn*PI/180)
    p.additional=true;p.placeActor=asset;p.ambient=!!o.ambient
    p.streetClear=(u,v)=>asset.roomStep?.(u,v,p.x,p.z)??(asset.clear(u,v)===true)
    if(o.to){
      const [u,v]=asset.world(...o.to)
      p.track=[{x,z},{x:u,z:v}];p.dest=1;p.walkSpeed=1.12
    }
    people.push(p);outside.people.push(p)
  }
  if(defer&&pending.length)asset.nextWalker=p=>{
    // Keep registered actors and their state on this asset. Don't
    // assemble every distant rig in the frame that mounts the street.
    const [u,v]=asset.here(p.x,p.z)
    let nearest=Infinity,index=0
    for(const [i,o] of pending.entries()){
      const d=Math.hypot(u-o.x,v-o.z)
      if(d<nearest){nearest=d;index=i}
    }
    if(nearest>100)return false
    add(pending.splice(index,1)[0])
    if(!pending.length)asset.nextWalker=null
    return true
  }
  else for(const o of pending)add(o)
  return people
}
// Indexed architectural detail. Expand one bounded triangle list into
// the game's existing material batch. No URI, shader or model loader.
const faces=new WeakMap()
export function drawMesh(batch,m,o){
  const angle=o.turn*PI/180,c=cos(angle),s=sin(angle),k=o.scale||1
  const buf=batch.buffer(-1)
  const points=m.vertices.map(([x,y,z,u,v])=>[o.x+(x*c+z*s)*k,y*k,o.z+(-x*s+z*c)*k,u,v])
  if(!faces.has(m))faces.set(m,visibleTriangles(m))
  for(const [i,j,l,finish,tint] of faces.get(m)){
    const material=A[finish],color=new T.Color(o.color||tint)
    const start=buf.p.length/3
    for(const n of [i,j,l]){
      const [x,y,z,u,v]=points[n]
      buf.vertex(x,y,z,color,material,u,v)
    }
    buf.idx.push(start,start+1,start+2)
  }
}
export function detailBatch(mats){return new Batch(mats)}
