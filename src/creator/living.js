// The upload supplies dimensions and placements only. This module binds
// them to the same drawing routines and actor factory used by Malmö.
import * as T from 'three'
import {entry} from '../entrances.js'
import {actor} from '../people.js'
import {A} from '../malmo/materials.js'
import {prepareHouses,paintHouse} from '../malmo/facades.js'
import {elevation} from '../malmo/detail.js'
import {streetDoor} from '../malmo/addresses.js'
import {landing} from '../malmo/roofs.js'
import {stream} from '../malmo/streetcraft.js'
import {Batch,bounds,oval} from '../stockholm/geometry.js'
import {styles,threshold,glazedWidth} from './contract.js'
import {local} from './site.js'
import {routes,paintEnvelope} from './decks.js'

const {sin,cos,PI}=Math
const idOf=wall=>({brick:1,lime:2,ochre:0,timber:11})[wall]
export function districtHouse(home,i){
  const raw=home.ring,n=raw.length
  const reverse=raw.reduce((s,[x,z],k)=>{const [a,b]=raw[(k+1)%n];return s+x*b-z*a},0)<0
  const ring=reverse?raw.slice().reverse():raw
  const [l,t,r,d]=bounds(ring),x=(l+r)/2,z=(t+d)/2
  const floors=home.levels||1,open=ring.map((_,k)=>k)
  const front=home.front?.map(j=>reverse?(2*n-j-2)%n:j)||open
  const rise=home.rise??(n===4&&home.roof!=='flat'?Math.min(2.45,.27*Math.min(d-t,r-l)):0)
  const hip=rise?[[ring.map(([a,b])=>[x+(a-x)*.46,z+(b-z)*.46])]]:[]
  return {id:home.seed||143+37*i,style:home.style?styles.indexOf(home.style):idOf(home.wall),
    name:home.name||'',h:home.height||3.65+(floors-1)*3.15,floors,rise,hip,
    x,z,l,t,r,d,ring,poly:[ring,...home.holes||[]],base:0,open,front,upper:{},plates:{},shops:[],bound:true}
}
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
export function frontages(b,site,pkg,group,world){
  const mats=b.materials,homes=pkg.street.houses,houses=homes.map(districtHouse)
  prepareHouses({houses},mats)
  for(const {fascia:f} of homes)if(f)mats.letter(f.text,f.back,f.ink,f.width/f.size,'bold',39)
  mats.letters.lock()
  const doors=[],here=(x,z)=>local(site.game,[x,z])
  const scene={group,mats,here,world}
  const access=pkg.street.version===3?routes(b,site,pkg.street,world,group.rotation.y):null
  for(const [i,q] of houses.entries()){
    const home=homes[i]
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
    for(const [k,{x,z,angle,nx,nz,size,glazed}] of q.openings.entries()){
      // Draw an off-bay entrance at its measured position. Every opening,
      // including doors painted by the native façade, gets a checked target.
      const pad=size?.04:.16,[width,h]=size||[glazed||1.28,Math.min(glazed?2.68:2.58,q.h-.24)]
      if(!size){
        const f=elevation(b,[x-nz+nx*pad,z+nx+nz*pad],[x+nz+nx*pad,z-nx+nz*pad])
        if(glazed)glassDoor(f,width,h)
        else streetDoor(f,1,.03,width,h,q.appearance,null,false,q.id)
      }
      const [X,Z]=world(x+nx*pad,z+nz*pad)
      const a=angle+group.rotation.y
      const d=entry(q.name||pkg.name,X,Z,sin(a),cos(a),width,h,.19,.03)
      d.slot='place.'+i+'.'+k+'.'+site.mark.join('.')
      d.district=q
      d.placeRoof=home.terrace?()=>access(i,q.openings[k]):()=>landing(d,scene)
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
export function installWalkers(asset,outside){
  const people=[]
  for(const o of asset.pkg.objects)if(o.mesh==='br/walker@1'){
    const [x,z]=asset.world(o.x,o.z)
    const p=actor(outside.scene,o.outfit??[9,2,7,10][people.length],x,z,asset.angle+o.turn*PI/180)
    p.additional=true;p.placeActor=asset
    p.streetClear=(u,v)=>asset.clear(u,v)===true
    if(o.to){
      const [u,v]=asset.world(...o.to)
      p.track=[{x,z},{x:u,z:v}];p.dest=1;p.walkSpeed=1.12
    }
    people.push(p);outside.people.push(p)
  }
  return people
}
// Indexed architectural detail. Expand one bounded triangle list into
// the game's existing material batch. No URI, shader or model loader.
export function drawMesh(batch,m,o){
  const angle=o.turn*PI/180,c=cos(angle),s=sin(angle),k=o.scale||1
  const buf=batch.buffer(-1)
  const points=m.vertices.map(([x,y,z,u,v])=>[o.x+(x*c+z*s)*k,y*k,o.z+(-x*s+z*c)*k,u,v])
  for(const [i,j,l,finish,tint] of m.faces){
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
