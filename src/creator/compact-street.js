// Build-time geometry is certified against the same OSM ways, coast and
// complete roofs as the regional renderer. Only the Build sheet needs it.
import {ll,xz,es} from '../malmo/places.js'
import {unbuiltStreet} from '../malmo/region-boundary.js'
import {localPoint} from '../exterior.js'
import {edgeDistance} from './contract.js'
import {intersectsPlace} from './site.js'
import {regionalScene} from './reference.js'
import {streetSite} from './region-plan.js'

const {hypot,min,max}=Math
const decode=([x,z],coords)=>{
  const points=[]
  for(let i=0;i<coords.length;i+=2)points.push([(x+coords[i])/100,(z+coords[i+1])/100])
  return points
}
// The compressed response is HTTP-cacheable. Release the decoded city
// index when leaving the map so driving never has to retain it.
let cached
export function unloadStreets(){cached=null}
export function loadStreets(){
  if(cached)return cached
  const job=(async()=>{
    const r=await fetch('/regions/streets-1.gz',{credentials:'same-origin',referrerPolicy:'no-referrer'})
    if(!r.ok||!r.body)throw Error('Street data unavailable')
    const db=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
    if(db.region!=='malmo-street-1'||!db.rows?.length||!db.roofs)throw Error('Refresh the street map')
    return db
  })()
  cached=job
  job.catch(()=>{if(cached===job)unloadStreets()})
  return job
}
// Use the exact same conversion for the player's position and a changed
// map pin. A private room or standalone legacy area never grants this mode.
export function streetPoint(point){
  const [x,z]=localPoint(point)
  if(regionalScene()&&unbuiltStreet(x,z))return es(x,z)
}
function hull(points){
  const chain=pts=>{
    const out=[]
    for(const p of pts){
      while(out.length>=2){
        const a=out.at(-2),b=out.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])-(p[0]-a[0])*(b[1]-a[1])>.001)break
        out.pop()
      }
      out.push(p)
    }
    out.pop()
    return out
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  return chain(points).concat(chain(points.reverse()))
}
function details(db,id,roads){
  const [wayIndex,origin,line,house,side,houses,ring]=db.rows[id]
  const [way,name,width]=roads[wayIndex]
  const link=decode(origin,[0,0,...line]),sides=[[],[]]
  sides[side].push(house)
  return {row:{link,name,way,width,sides},houses,ring:decode(origin,ring)}
}
export function compactChoice(atlas,db,id,level=0,roads=regionalScene().roads){
  if(!Number.isInteger(id)||!db.rows[id]||db.rows[id][8]||!Number.isInteger(level)||level<0||level>db.rows[id][7].length)
    throw Error('This street changed. Choose a new area.')
  const indices=[id,...db.rows[id][7].slice(0,level)]
  const parts=indices.map(i=>details(db,i,roads))
  const houses=[...new Set(parts.flatMap(p=>p.houses))],roofs={}
  for(const key of houses){
    const [origin,...rings]=db.roofs[key]
    roofs[key]=rings.map(r=>decode(origin,r))
  }
  const offer={start:0,count:parts.length,houses,ring:level?hull(parts.flatMap(p=>p.ring)):parts[0].ring}
  const {region,date,attribution}=db
  const data={region,date,attribution,roofs,links:parts.map(p=>p.row)}
  const choice=streetSite(atlas,offer,data)
  return {...choice,data,street:[id,level]}
}
function approach(pos,link){
  let dist=Infinity,point
  for(let j=1;j<link.length;j++){
    const [x,y]=link[j-1],dx=link[j][0]-x,dy=link[j][1]-y
    const t=max(0,min(1,((pos[0]-x)*dx+(pos[1]-y)*dy)/(dx*dx+dy*dy||1)))
    const p=[x+dx*t,y+dy*t],d=hypot(p[0]-pos[0],p[1]-pos[1])
    if(d<dist){dist=d;point=p}
  }
  return {dist,point}
}
function open(pos,point,dist,clear,claims){
  const n=max(1,Math.ceil(dist/.42))
  for(let i=1;i<=n;i++){
    const u=pos[0]+(point[0]-pos[0])*i/n,v=pos[1]+(point[1]-pos[1])*i/n
    const [x,z]=xz(u,v)
    if(!unbuiltStreet(x,z)||!clear(x,z))return false
    if(claims.some(p=>edgeDistance(p,u,v)>=-.05))return false
  }
  return true
}
function eligible(atlas,live,db,id,n,roads){
  try{
    const c=compactChoice(atlas,db,id,n,roads)
    if(!live.some(p=>intersectsPlace(c.site,p)))return c
  }catch{ /* A changed map must never cut a wall or cross a claim. */ }
}
export function compactLevels(atlas,live,db,id,roads=regionalScene().roads,first){
  const base=first||eligible(atlas,live,db,id,0,roads)
  if(!base)return []
  const choices=[base]
  for(let n=1;n<=db.rows[id][7].length;n++){
    const c=eligible(atlas,live,db,id,n,roads)
    if(!c||c.area<=choices.at(-1).area)break
    choices.push(c)
  }
  return choices
}
export function compactPlan(atlas,live,pos,clear,db,roads=regionalScene().roads){
  const ranked=[]
  for(let id=0;id<db.rows.length;id++){
    if(db.rows[id][8])continue
    const origin=db.rows[id][1]
    if(Math.abs(origin[0]/100-pos[0])>255||Math.abs(origin[1]/100-pos[1])>255)continue
    const {row,ring}=details(db,id,roads)
    const {point,dist}=approach(pos,row.link)
    const inside=edgeDistance(ring,...pos)>=0
    if(!inside&&dist>80)continue
    // Rank the street underfoot ahead of a side street whose hull just
    // happens to contain this corner. Then choose its smallest viable kit.
    const rank=inside?dist<=row.width/2+2.2?0:1:2
    ranked.push({rank,dist,id,point})
  }
  ranked.sort((a,b)=>a.rank-b.rank||a.dist-b.dist||a.id-b.id)
  const claims=live.filter(p=>p.kind!=='interior'&&p.ring?.length&&!p.legacy)
    .map(p=>p.ring.map(v=>es(...localPoint(v))))
  let best
  for(const a of ranked){
    if(best&&(a.rank>best.rank||a.rank===2&&a.dist>best.dist+.1))break
    if(clear&&!open(pos,a.point,a.dist,clear,claims))continue
    const c=eligible(atlas,live,db,a.id,0,roads)
    if(c&&(!best||c.area<best.c.area))best={...a,c}
  }
  if(!best)return
  const choices=compactLevels(atlas,live,db,best.id,roads,best.c)
  return {mode:'street',choices,index:0,alternate:best.rank===2,here:ll(...pos)}
}
