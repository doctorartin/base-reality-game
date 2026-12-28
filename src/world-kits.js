import {lifeRules,lifeGuide,validLife} from './life-rules.js'
import {roadsAtBoundary,findLanding} from './connections.js'
import {registerDoors} from './package-doors.js'
import {localPoint} from './exterior.js'
import {detailPython,detailGuide,detailFiles} from './detail-kit.js'
import {artFiles,meshGuide,pack} from './mesh-kit.js'
import {artLimit,unpackArt} from './mesh-load.js'
import photoGate from './photo-review.js'
import {localEntrance} from './entrances.js'
import {blockFiles} from './kit-names.js'
import {StreetRepair} from './street-repair.js'
import {readScene} from '../worker/scene.js'
import {buildingRows} from './neptuni-render.js'
import * as T from 'three'

// Stored members, fixed ASCII names. No network, server-side state or executable
// return content. An ordinary Python zipfile reader can open the download.
export function storeZip(files){
  const enc=new TextEncoder(),chunks=[],directory=[]
  let pos=0,cd=0
  for(const [name,text] of Object.entries(files)){
    const bytes=text instanceof Uint8Array?text:enc.encode(text),key=enc.encode(name)
    let crc=-1
    for(const n of bytes){crc^=n;for(let i=0;i<8;i++)crc=crc>>>1^((crc&1)?0xedb88320:0)}
    const head=new Uint8Array(30+key.length),h=new DataView(head.buffer)
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,0x5a21,true)
    h.setUint32(14,~crc,true);h.setUint32(18,bytes.length,true);h.setUint32(22,bytes.length,true)
    h.setUint16(26,key.length,true);head.set(key,30)
    const row=new Uint8Array(46+key.length),d=new DataView(row.buffer)
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true)
    row.set(head.subarray(4,30),6);d.setUint32(42,pos,true);row.set(key,46)
    chunks.push(head,bytes);directory.push(row);cd+=row.length;pos+=head.length+bytes.length
  }
  const end=new Uint8Array(22),d=new DataView(end.buffer)
  d.setUint32(0,0x06054b50,true)
  for(const n of [8,10])d.setUint16(n,directory.length,true)
  d.setUint32(12,cd,true);d.setUint32(16,pos,true)
  const out=new Uint8Array(pos+cd+22)
  let n=0
  for(const a of [...chunks,...directory,end]){out.set(a,n);n+=a.length}
  return out
}

// Append guidance to the prebuilt first-party ZIP32 kits as well. Keep
// compressed members, artwork and byte offsets for existing entries intact.
export function guidedKit(bytes){
  const end=bytes.length-22,d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(d.getUint32(end,true)!==0x06054b50)throw Error('Invalid kit directory')
  const n=d.getUint16(end+10,true),offset=d.getUint32(end+16,true)
  if(new TextDecoder().decode(bytes.subarray(offset,end)).includes('STREET-LIFE.md'))return bytes
  const extra=storeZip({'STREET-LIFE.md':lifeGuide}),e=new DataView(extra.buffer)
  const size=e.getUint32(extra.length-6,true),row=extra.subarray(size,extra.length-22)
  e.setUint32(size+42,offset,true)
  const result=new Uint8Array(bytes.length+extra.length-22)
  result.set(bytes.subarray(0,offset))
  result.set(extra.subarray(0,size),offset)
  result.set(bytes.subarray(offset,end),offset+size)
  result.set(row,end+size)
  const out=new DataView(result.buffer,result.length-22)
  out.setUint32(0,0x06054b50,true)
  for(const key of [8,10])out.setUint16(key,n+1,true)
  out.setUint32(12,end-offset+row.length,true)
  out.setUint32(16,offset+size,true)
  return result
}

export const riverfront=id=>['south','bridge','east'].includes(id)
const version='junction/district/1'
// Bind authoring to the current data revision, including the coordinates.
// This is a stale-file check, not an authenticity claim.
export function revision(zone){
  let h=2166136261
  for(const c of JSON.stringify([zone.ll,zone.boundary,zone.building,zone.label]))
    h=Math.imul(h^c.charCodeAt(0),16777619)
  return (h>>>0).toString(16)
}
export const styles=['red-brick','ochre','limestone','render','glass']
export const roofs=['slate','copper','tile','flat']
const fail=s=>{throw new StreetRepair('Area · '+s)}
const need=(v,s)=>{if(!v)fail(s)}
const coord=([x,z])=>[x,z]
export const bounds=r=>{
  const x=r.map(p=>p[0]),z=r.map(p=>p[1])
  return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]
}
export function designFor(zone,guide){
  const files=blockFiles(zone.city+' '+zone.label)
  const [lon,lat]=zone.ll
  const survey=!zone.building
  const joined=zone.id==='MMA-RUNDELEN'
  const description=joined?zone.description:survey?'Survey area · Verify the actual street, land and one whole building before creating a local scene.':'Mapped exterior · Style one whole building and its approach. Preview here, then publish to share your place.'
  const contract={format:version,revision:revision(zone),area:zone.id,city:zone.city,label:zone.label,origin:[lon,lat],surveyBoundary:zone.boundary,
    building:zone.building||null,frontages:zone.frontages||[],roads:zone.roads||[],axes:zone.axes||'X east and Z south in metres',
    source:zone.cityBlock?'© OpenStreetMap contributors · ODbL 1.0 · Street outline only where the building is missing. Verify land and footprint.':survey?'Natural Earth / Vega city reference point only. Survey cell, not a measured lot.':'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright'}
  contract.connection={frame:zone.city,groundY:0,perimeter:'surveyBoundary',placement:'automatic',keepApproachesClear:true}
  if(joined)contract.museumReserve=[[-23,-7],[-2,-10],[17,0],[22,28],[8,46],[-23,42]]
  const prompt=`${guide}

Build ${zone.label} in ${zone.city} for Base Reality. Read boundary.json. Deliver ${files.model} using the included export.py and Python 3.
[Map](https://www.google.com/maps/search/?api=1&query=${lat},${lon}) · [Nearby Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon})

${joined?'The park and building physically join Ebbas hus. Keep museumReserve clear of all new objects and ground. Use the full surveyBoundary in the local axes. Supply park planting, paths, ground materials and street detail as original meshes across the whole outline. Use paths for park paving, no invented road. Preserve the museum and the path to its existing doors. Ignore isolated pad instructions.':riverfront(zone.id)?'This block attaches to the Malmö C side of the canal via Skeppsbron. The engine provides continuous pavement and the road. Keep walkways and the bridge approach clear. Respect the survey boundary and do not duplicate the road, entry bridge or neighbouring buildings.':`This block uses the shared city frame. The engine joins pavement at surveyBoundary and clips the supplied road centrelines to this parcel. Leave approaches to the public street clear. Do not recenter the design, duplicate the roads, or add scenery on neighbouring parcels.`}
${survey?'The search cell is provisional. Choose a real, freestanding, public-facing building on land wholly inside the cell. Check the footprint and street with open geodata or owner-provided evidence. Supply a simple exterior ring of 4–24 [x,z] points, no repeated closing point. X = (longitude − origin longitude) × '+zone.mx+' and Z = (origin latitude − latitude) × 111320. Keep the entire footprint strictly inside surveyBoundary and within ±114 m on both axes. If there is no suitable building or evidence, stop and request a different area or missing data. Never invent a landmark.':'Use the supplied outer building footprint unchanged. Courtyards and adjoining volumes are simplified. Verify the roof and street-facing elevations using current evidence.'}
Use every mapped footprint in frontages as well as the main building. Detail both sides of the street with original textured meshes. Include a closed shell with role "building" per secondary house, matching its footprint, then model roof, windows, entrances, fittings and animated props. Use the actual roads as reference. Stay inside surveyBoundary and within 20 m of the combined footprint bounds. Keep the entrance landing and a continuous 1.5 m pedestrian route across every public join free. Leave curbs level with the adjoining sidewalk and preserve road widths. Verify both directions at street level in the game. Avoid duplicating the primary shell.
Create design.json with exactly these fields
- building — ${survey?'your verified ring':'null (the game supplies the locked ring)'}
- floors — integer 1–9, height — 3 to 5 m per floor, in metres total
- finish — one of ${styles.join(', ')}
- roof — one of ${roofs.join(', ')}
- spacing — window pitch 2.2–7 m
- frontage — edge index starting at zero for the principal door
- approach — closest public street side, one of minX, maxX, minZ, maxZ
- source — one public reference URL or description of owned observations, 8–220 characters
Keep the perimeter below 1,120 m and perimeter × floors ÷ spacing at or below 2,200. List sources and disclose assumptions in chat. Run python export.py and attach the resulting ZIP. No external dependencies.

${detailGuide}

${meshGuide}`
  const exporter=`${photoGate}
import json,zipfile,math
from pathlib import Path
load=lambda k:json.loads(Path(k+'.json').read_text(encoding='utf-8'))
c=load('boundary')
d=load('design')
assert set(d)==set('building floors height finish roof spacing frontage approach source'.split())
assert d['finish'] in ${JSON.stringify(styles)} and d['roof'] in ${JSON.stringify(roofs)}
assert d['approach'] in ['minX','maxX','minZ','maxZ']
assert 1<=d['floors']<=9 and 3*d['floors']<=d['height']<=5*d['floors']
assert 2.2<=d['spacing']<=7 and 8<=len(d['source'].strip())<=220
if c['building']: assert d['building'] is None
else: assert 4<=len(d['building'])<=24 and all(abs(k)<=114 for p in d['building'] for k in p)
assert 0<=d['frontage']<len(c['building'] or d['building'])
ring=c['building'] or d['building']
if not c['building']:
 def edges(points): return list(zip(points,points[1:]+points[:1]))
 boundary=edges(c['surveyBoundary'])
 def inside(p):
  x,y=p
  return sum((a[1]>y)!=(b[1]>y) and x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a,b in boundary)%2==1
 def cross(a,b,p): return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
 def touches(a,b,u,v):
  if any(max(a[k],b[k])<min(u[k],v[k]) or max(u[k],v[k])<min(a[k],b[k]) for k in (0,1)):return False
  return cross(a,b,u)*cross(a,b,v)<=0 and cross(u,v,a)*cross(u,v,b)<=0
 assert all(inside(a) and not any(touches(a,b,u,v) for u,v in boundary) for a,b in edges(ring)), 'Keep the entire building inside surveyBoundary.'
length=sum(math.dist(p,q) for p,q in zip(ring,ring[1:]+ring[:1]))
assert length<1120 and length*d['floors']/d['spacing']<=2200
assert type(d['floors']) is int and type(d['frontage']) is int
${pack}
${detailPython}
xs,zs=zip(*(ring+[p for other in c.get("frontages",[]) for p in other]))
l,r,t,b=min(xs)-20,max(xs)+20,min(zs)-20,max(zs)+20
j=d['frontage']
n=max(1,int(math.dist(ring[j],ring[(j+1)%len(ring)])/d['spacing']))
entries=[(j,n,n//2)]
boundary=c['surveyBoundary']
details=street_details([ring],[d['floors']],entries,boundary)
art=compile_art(details,[ring],[d],entries)
save_scene(dict(format=c['format'],area=c['area'],revision=c['revision'],design=d,activity=street_activity,life=${JSON.stringify(lifeRules)},art=art),${JSON.stringify(files.model)})
`
  const bytes=storeZip({...detailFiles,...artFiles,'PHOTO-REVIEW.md':guide,'PROMPT.md':prompt,'CONTRACT.md':prompt,'boundary.json':JSON.stringify(contract,null,2),'export.py':exporter})
  return {files,prompt,description,kit:btoa(Array.from(bytes,n=>String.fromCharCode(n)).join(''))}
}

export function inspectDesign(zone,data){
  const exact=(obj,keys)=>obj&&Object.keys(obj).sort().join(' ')===keys.split(' ').sort().join(' ')
  const activity=Object.hasOwn(data||{},'activity')
  need(!activity||['quiet','everyday','busy'].includes(data.activity),'Invalid activity.')
  const life=Object.hasOwn(data||{},'life')
  if(life)need(activity&&validLife(data.life),'Restore the street life profile with the original exporter.')
  need(exact(data,'area format revision design'+(life?' life':'')+(activity?' activity':'')+(Object.hasOwn(data||{},'art')?' art':''))&&data.revision===revision(zone)&&data.area===zone.id&&data.format===version,'Use the latest kit for this area.')
  const d=data.design
  need(exact(d,'building floors height finish roof spacing frontage approach source'),'Check design.json keys.')
  need(Number.isInteger(d.floors)&&d.floors>=1&&d.floors<=9&&Number.isFinite(d.height)&&d.height>=3*d.floors&&d.height<=5*d.floors,'Check floor heights.')
  need(styles.includes(d.finish)&&roofs.includes(d.roof)&&Number.isFinite(d.spacing)&&d.spacing>=2.2&&d.spacing<=7,'Check roof, finish and window spacing.')
  need(['minX','maxX','minZ','maxZ'].includes(d.approach)&&typeof d.source==='string'&&d.source.trim().length>=8&&d.source.length<=220,'Specify the street side and evidence.')
  if(zone.building)need(d.building===null,'The mapped footprint is locked.')
  else need(Array.isArray(d.building)&&d.building.length>=4&&d.building.length<=24&&d.building.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=114)),'Supply a whole building inside the survey area.')
  const r=zone.building||d.building
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  let area=0,perimeter=0
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length]
    const len=Math.hypot(a[0]-b[0],a[1]-b[1])
    need(len>.05,'Remove duplicate points.')
    area+=cross([0,0],a,b);perimeter+=len
    if(!zone.building){
      let inside=false
      for(const [j,u] of zone.boundary.entries()){
        const v=zone.boundary[(j+1)%zone.boundary.length]
        if((u[1]>a[1])!==(v[1]>a[1])&&a[0]<u[0]+(v[0]-u[0])*(a[1]-u[1])/(v[1]-u[1]))inside=!inside
        if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(u[k],v[k])||Math.max(u[k],v[k])<Math.min(a[k],b[k])))continue
        need(cross(a,b,u)*cross(a,b,v)>0||cross(u,v,a)*cross(u,v,b)>0,'Keep clear of the survey boundary.')
      }
      need(inside,'Keep the building inside the survey boundary.')
    }
    if(!zone.building)for(let j=i+2;j<r.length;j++){
      if(!i&&j===r.length-1)continue
      const c=r[j],e=r[(j+1)%r.length]
      need(cross(a,b,c)*cross(a,b,e)>0||cross(c,e,a)*cross(c,e,b)>0,'Use a simple outer ring.')
    }
  }
  need(Math.abs(area)>60&&perimeter<1120&&perimeter*d.floors/d.spacing<=2200,'Check exterior size or reduce the number of windows.')
  need(Number.isInteger(d.frontage)&&d.frontage>=0&&d.frontage<r.length,'Check the door edge index.')
  return r.map(coord)
}
export async function readDistrict(zone,bytes){
  if(!bytes.length||bytes.length>artLimit)fail('Use a ZIP up to 8 MiB.')
  let payload
  try{payload=await readScene(new Request('https://local.invalid/',{method:'POST',headers:{'Content-Type':'application/zip'},body:bytes}),true)}
  catch{fail('Expected scene.json from export.py.')}
  const ring=inspectDesign(zone,payload),frontages=zone.frontages||[],[l,t,r,b]=bounds(ring.concat(frontages.flat()))
  const join=zone.id==='MMA-RUNDELEN'?zone.boundary:null
  const art=Object.hasOwn(payload,'art')?unpackArt(payload.art,join?[-106,-46,51,76]:[l-20.001,t-20.001,r+20.001,b+20.001],false,join):null
  return {ring,d:payload.design,life:lifeRules,activity:payload.activity,art,join,frontages}
}

// Registered parcels share a station frame. Other landmarks have their own pad.
export function makeDistrict({ring,d,activity,art,join,frontages=[]},index,palette={},spec){
  const attached=!!spec?.rings&&spec.id!=='MMA-RUNDELEN'
  const remote=!!spec?.cityOffset&&spec.cityIndex>=0
  const mapped=attached||remote
  // Retain the city's actual metric offsets. Slot numbers distinguish
  // separate cities only, never individual packages or submission order.
  const slot=spec?.cityIndex
  const origin=attached?localPoint(spec.ll):remote?[spec.cityOffset[0]+16000*(slot%5-2),spec.cityOffset[1]-16000*(1+Math.floor(slot/5))]:null
  const c=attached?.275:1,sn=attached?.961:0
  const toWorld=([x,z])=>[origin[0]+c*x+sn*z,origin[1]-sn*x+c*z]
  if(mapped)join=spec.boundary
  const [l,t,r,b]=bounds(ring)
  const ox=mapped?0:join?470:1180+index%4*390-(l+r)/2,oz=mapped?0:join?-293:-2400+Math.floor(index/4)*390-(t+b)/2
  const scene=new T.Group(),bins=new Map(),paint=new T.Color()
  if(art){art.position.set(ox,0,oz);scene.add(art)}
  const main={limestone:0xe9dfc9,ochre:0xd9a364,'red-brick':0xc77755,render:0xdcdad0,glass:0x567678}[d.finish]
  const top={slate:0x515c68,copper:0x519280,tile:0xac5539,flat:0x9b9b93}[d.roof]
  const face=(material,tint,points,uv=points.map(([x,y,z])=>[x/5,z/5]))=>{
    if(!bins.has(material))bins.set(material,{position:[],uv:[],color:[]})
    const a=bins.get(material)
    paint.setHex(tint)
    for(let i=2;i<points.length;i++)for(const j of [0,i-1,i]){
      const [x,y,z]=points[j]
      a.position.push(ox+x,y,oz+z);a.uv.push(...uv[j]);a.color.push(paint.r,paint.g,paint.b)
    }
  }
  const alongX=d.approach.endsWith('X'),near=d.approach.startsWith('min')
  const s=near?-1:1,edge=alongX?(near?l:r):(near?t:b)
  const flat=(x,z,u,v,y,color,key='trim')=>face(key,color,[[x,y,z],[x,y,v],[u,y,v],[u,y,z]])
  const [left,north,right,south]=bounds(ring.concat(frontages.flat()))
  const outer=[left-20,north-20,right+20,south+20]
  if(join){
    const outline=join.map(p=>new T.Vector2(...p))
    const triangles=T.ShapeUtils.triangulateShape(outline,[])
    if(mapped&&!riverfront(spec.id))roadsAtBoundary(spec,triangles,face)
    for(const tri of triangles)
      face('pavement',0xe8e5d7,tri.map(i=>[join[i][0],mapped?-.004:-.033,join[i][1]]))
  }else flat(...outer,-.004,0xffffff,'pavement')
  const a=edge+7*s,end=edge+15*s,start=alongX?t-20:l-20,stop=alongX?b+20:r+20
  function strip(i,j,p,q,y,color,key){
    const x=Math.min(i,j),z=Math.max(i,j)
    if(alongX)flat(x,p,z,q,y,color,key)
    else flat(p,x,q,z,y,color,key)
  }
  if(!join){
  strip(a,end,start,stop,.01,0xffffff,'roadMap')
  for(let i=start+1;i<stop-3;i+=6)strip(a+3.94*s,a+4.06*s,i,i+2.7,.023,0xdedad1)
  for(const u of [a,end])strip(u-.14,u+.14,start,stop,.032,0x95948c)
  }
  const h=d.height
  const polygon=ring.map(p=>new T.Vector2(...p))
  const winding=T.ShapeUtils.isClockWise(polygon)?1:-1
  const tris=T.ShapeUtils.triangulateShape(polygon,[])
  need(tris.length>=ring.length-2,'Cannot triangulate this footprint.')
  for(const tri of tris)face('trim',top,tri.map(i=>[ring[i][0],h,ring[i][1]]))
  function wall(p,q,levels,height,tint,door,background=false){
    const dx=q[0]-p[0],dz=q[1]-p[1],w=Math.hypot(dx,dz)
    if(w<.01)return
    const at=(u,y,v)=>[p[0]+(dx*u-dz*v)/w,y,p[1]+(dz*u+dx*v)/w]
    const panel=(m,x,u,y,v,off,col)=>face(m,col,[at(x,y,off),at(u,y,off),at(u,v,off),at(x,v,off)],[[0,0],[w/3,0],[w/3,height/3],[0,height/3]])
    panel(!background&&d.finish==='red-brick'?'brick':'trim',0,w,-.05,height,0,tint)
    panel('trim',0,w,0,.43,.045,0x787777)
    panel('trim',0,w,height-.29,height+.08,.13,background?0x706f68:top)
    const n=Math.max(1,Math.floor(w/(background?4.6:d.spacing)))
    if(w<1.6&&!door)return
    const half=Math.min(w/n*(d.finish==='glass'?.435:.29),1.8)
    for(let i=0;i<levels;i++){
      const lo=i*height/levels,hi=(i+1)*height/levels
      panel('trim',0,w,hi-.22,hi-.09,.06,0xcac5b9)
      for(let j=0;j<n;j++){
        const mid=(j+.5)*w/n,entry=door&&i===0&&j===Math.floor(n/2)
        const y=lo+(entry?0:.78),Y=hi-.59
        panel('trim',mid-half,mid+half,y,Y,.065,entry?0x22302f:((i+j)%3?0x455767:0x667c87))
        if(background)continue
        panel('trim',mid-.043,mid+.043,y,Y,.08,0xb7b5ab)
        panel('trim',mid-half,mid+half,Y-.48,Y-.40,.09,0xb7b5ab)
        panel('trim',mid-half,mid+half,y,y+.09,.12,0xe4ddcd)
        if(entry){
          const [x,,z]=at(mid,0,.14)
          localEntrance(scene,'',ox+x,oz+z,-dz/w,dx/w,half*2,Y,.42)
        }
        if(entry)panel('trim',mid-half,mid+half,Y,Y+.28,.24,0x305857)
      }
    }
  }
  for(const [j,p] of ring.entries()){
    const q=ring[(j+1)%ring.length]
    if(!art)wall(winding===1?p:q,winding===1?q:p,d.floors,h,main,j===d.frontage)
    else if(j===d.frontage){
      const dx=q[0]-p[0],dz=q[1]-p[1],w=Math.hypot(dx,dz),n=Math.max(1,Math.floor(w/d.spacing)),k=(Math.floor(n/2)+.5)/n
      localEntrance(scene,'',ox+p[0]+dx*k,oz+p[1]+dz*k,-winding*dz/w,winding*dx/w,1.9,3,.42)
    }
    if(d.roof!=='flat'){
      const point=([x,z],k)=>[x,h+k,z]
      const dx=q[0]-p[0],dz=q[1]-p[1],m=Math.hypot(dx,dz)
      const inset=([x,z])=>[x+dz*winding/m*.7,h+.94,z-dx*winding/m*.7]
      face('trim',top,[point(p,0),point(q,0),inset(q),inset(p)])
    }
  }
  if(mapped)registerDoors(scene,art,[ring,...frontages])
  const [x,z,u,v]=outer
  const corners=[[x,z],[u,z],[u,v],[x,v]]
  const barriers=buildingRows(ring.map(mapped?toWorld:([i,j])=>[i+ox,j+oz]),h)
  need(barriers.length<=580,'Use a simpler outer footprint.')
  // Open the ends of the street, with context along the street-facing sides.
  for(const [i,p] of (join?[]:corners).entries()){
    const q=corners[(i+1)%4]
    const horizontal=i%2===0
    if(horizontal===alongX)continue
    wall(p,q,4,15,i>1?0xc1b39e:0xbab9ad,false,true)
    const dx=Math.sign(q[1]-p[1])*7,dz=Math.sign(p[0]-q[0])*7
    const a=[q[0]+dx,q[1]+dz],b=[p[0]+dx,p[1]+dz]
    for(const [u,v] of [[q,a],[a,b],[b,p]])wall(u,v,4,15,0xbab9ad,false,true)
    face('trim',0x635d5a,[p,q,a,b].map(([x,z])=>[x,15,z]))
    barriers.push({x:ox+(p[0]+a[0])/2,z:oz+(p[1]+a[1])/2,w:Math.abs(p[0]-a[0])+.24,d:Math.abs(p[1]-a[1])+.24,h:15})
  }
  for(const [name,data]of bins){
    const g=new T.BufferGeometry()
    for(const [attr,arr] of Object.entries(data))g.setAttribute(attr,new T.Float32BufferAttribute(arr,attr==='uv'?2:3))
    g.computeVertexNormals()
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:palette[name]?.isTexture?palette[name]:null})
    const part=new T.Mesh(g,m);part.receiveShadow=true;scene.add(part)
  }
  const center=join?[443,-289]:alongX?[ox+edge+5*s,oz+(t+b)/2]:[ox+(l+r)/2,oz+edge+5*s]
  for(const door of scene.userData.entrances||[])door.slope=d.roof!=='flat'
  if(mapped){
    // Bake local east/south metres once. Added cars and pedestrians are
    // already expressed in world space, so the root stays at identity.
    const tx=new T.Matrix4().set(c,0,sn,origin[0],0,1,0,0,-sn,0,c,origin[1],0,0,0,1)
    for(const child of scene.children)child.applyMatrix4(tx)
    for(const door of scene.userData.entrances||[]){
      const [x,z]=toWorld([door.x,door.z]),{nx,nz}=door
      Object.assign(door,{x,z,nx:c*nx+sn*nz,nz:-sn*nx+c*nz})
    }
    if(!riverfront(spec.id)){
      const corners=attached?spec.rings[0]:join.map(toWorld)
      const door=scene.userData.entrances?.[0]
      const toward=toWorld(alongX?[edge+5*s,(t+b)/2]:[(l+r)/2,edge+5*s])
      const landing=findLanding(corners,barriers,door,toward)
      need(landing,'Leave a walkable approach inside the parcel.')
      const vertical=door?Math.abs(door.nx)>Math.abs(door.nz):alongX
      const dir=door?Math.sign(vertical?door.nx:door.nz):s
      scene.userData.streetLife={roads:(spec.roads||[]).map(([,path])=>path.map(toWorld)),activity,alongX:vertical,s:dir,edge:vertical?landing[0]-dir*4:landing[1]-dir*4,mid:vertical?landing[1]:landing[0],corners}
      const viewYaw=door?Math.atan2(landing[0]-door.x,landing[1]-door.z):0
      return {scene,barriers,center:landing,corners,viewYaw,attached}
    }
    const mid={south:-4,bridge:57,east:-57}[spec.id]
    const strip=(points,y,tex,color)=>{
      const pos=[],uv=[]
      for(const i of [0,1,2,0,2,3]){
        const [x,z]=points[i];pos.push(x,y,z);uv.push(x/5,z/5)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.computeVertexNormals()
      const m=new T.Mesh(g,new T.MeshLambertMaterial({color,map:palette[tex]||null,side:T.DoubleSide}))
      m.receiveShadow=true;scene.add(m)
    }
    // Measured bend at the Skeppsbron junction, shared road end points.
    const lanes={south:[[-35,116.8],[-12.6,115.3],[22.6,112.8],[28,113.1]],
      east:[[-80,119.7],[-35,116.8]],bridge:[[28,113.1],[86,116.9]]}[spec.id]
    for(let i=1;i<lanes.length;i++){
      const [z,x]=lanes[i-1],[v,u]=lanes[i]
      const path=(a,b,t=z,r=v)=>{
        const at=k=>x+(u-x)*(k-z)/(v-z)
        return [[at(t)+a,t],[at(r)+a,r],[at(r)+b,r],[at(t)+b,t]]
      }
      strip(path(-4.5,4.5),.008,'roadMap',0xffffff)
      for(const off of [-4.6,4.6])strip(path(off-.12,off+.12),.016,null,0x948f88)
      for(let j=z+1;j<v-2;j+=6)if(j<13||j>29)strip(path(-.067,.067,j,j+2),.019,null,0xedece3)
    }
    if(spec.id==='south'){
      // The connected city's carriageway pass owns the Skeppsbron
      // crossing, including when a riverfront building is installed.
      strip([[109.63,19.28],[109.44,25.78],[126,28],[126,16]],.021,'roadMap',0xffffff)
      strip([[126,20],[126,25],[188,25],[188,20]],.022,'roadMap',0xffffff)
    }
    scene.userData.streetLife={activity,alongX:true,s:-1,edge:126,mid}
    return {scene,barriers,center:spec.id==='south'?[122,14.7]:[124,mid],corners:spec.rings[0],viewYaw:-1.3,attached}
  }
  if(!join)scene.userData.streetLife={activity,alongX,s,edge:edge+(alongX?ox:oz),mid:alongX?center[1]:center[0]}
  return {scene,barriers,center,corners:(join||corners).map(([x,z])=>[x+ox,z+oz]),viewYaw:(alongX?s*Math.PI/2:near?Math.PI:0)-1.04}
}
