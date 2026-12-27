// Filter candidate envelopes against the *same* runtime level and walk tests.
// No HTTP or DB. Called by atlas.py after the polygon pass.
import '../malmo/headless.mjs'
import {readFileSync as file} from 'node:fs'
import {Group,MeshBasicMaterial} from 'three'
import {buildingIndex,entranceKey,newEntrance} from '../../src/creator/buildings.js'
import {signed} from '../../src/creator/contours.js'
import {gunzipSync} from 'node:zlib'
import {project,siteFor,contains,cityNames} from '../../src/creator/site.js'
import {S} from '../../src/stockholm/places.js'
import {level} from '../../src/stockholm/streets.js'
import {makeStockholm} from '../../src/stockholm/model.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {install} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {walks} from '../../src/malmo/places.js'
const update=process.argv.includes('--entrances')
const saved=name=>JSON.parse(gunzipSync(file('src/creator/'+name+'.gz')))
const {atlas,context}=update?{atlas:saved('registry'),context:saved('context')}:JSON.parse(file(0))
for(const c of Object.values(atlas.cities))for(const k of Object.keys(c.doors))if(newEntrance(k))delete c.doors[k]
const buildings=buildingIndex(atlas,context)
// Offer one new game doorway per footprint that lacks a door. Only
// accepted slots are sent to the client. A room never supplies coordinates.
// Flat walk-in, both shoulders and space to turn around are all checked
// using the city's real collision geometry, including the playable edge.
function surveyEntrance(city,c,house,clear,taken){
  const ring=house.rings[0],sign=Math.sign(signed(ring))
  const candidates=[],round=n=>+n.toFixed(3)
  for(const [i,[a,b]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],dx=u-a,dz=v-b,l=Math.hypot(dx,dz)
    if(l<1.04)continue
    const ex=sign*dz/l,ez=-sign*dx/l
    const [mx,mz]=project(c.game,[ex,ez]),[ox,oz]=c.game[0]
    const len=Math.hypot(mx-ox,mz-oz),nx=+((mx-ox)/len).toFixed(5),nz=+((mz-oz)/len).toFixed(5)
    for(const f of [.5,.26,.74,.1,.9]){
      const w=Math.min(1.34,2*Math.min(f,1-f)*l-.1)
      if(w<.92)continue
      const e=round(a+f*dx),s=round(b+f*dz)
      if(!contains(c.outline,[e,s])||contains(ring,[e+ex*.15,s+ez*.15]))continue
      const [x,z]=project(c.game,[e,s]).map(round)
      if(taken.has(Math.round(x/1.6)+','+Math.round(z/1.6)))continue
      const test=(depth,side=0)=>clear([x+nx*depth+nz*side,z+nz*depth-nx*side])
      if(!test(1.02)||!test(.59)||!test(1.75)||!test(1.02,-.38)||!test(1.02,.38))continue
      // Prefer a long, open approach on a principal wall to a service
      // door in an alley. Keep a second choice for very short segments.
      let reach=1.75
      while(reach<10&&test(reach+.55))reach+=.55
      const score=reach+Math.min(l,18)*.28-Math.abs(f-.5)*5+w*2
      candidates.push({score,data:[cityNames[city]+' building',e,s,x,z,nx,nz,round(w),2.32,.38,0]})
    }
  }
  return candidates.sort((a,b)=>b.score-a.score)[0]?.data
}
function entrances(city,c,clear){
  const taken=new Set()
  let count=0,total=0
  for(const h of buildings.cities[city]){
    if(h.doors.length||!h.rings[0].some(p=>contains(c.outline,p)))continue
    total++
    const door=surveyEntrance(city,c,h,clear,taken)
    if(!door)continue
    c.doors[entranceKey(city,h)]=door
    taken.add(Math.round(door[3]/1.6)+','+Math.round(door[4]/1.6))
    count++
  }
  console.error(city,count,'new entrances for',total,'footprints without fitted doors')
}

for(const [city,c] of Object.entries(atlas.cities)){
  let safe,clear
  if(city==='malmo'){
    const data=await load(),g=new Group(),m=new MeshBasicMaterial()
    const nav=navigation(data),roads=segmentIndex(data),mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
    kerbSigns(mats);hardscape(g,data,mats,nav,roads)
    install(g,data,mats,nav);populate(data,nav,roads,mats)
    safe=([x,z])=>nav.safe(x,z)&&!nav.ground(x,z)
    clear=safe
    // Keep the entire approved walks free, including paths across open ground.
    const paths=Object.values(walks).flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]))
    for(const [key,[x,z]] of Object.entries(c.pads)){
      if(paths.some(([[a,b],[u,v]])=>{
        u-=a;v-=b
        const k=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
        return Math.hypot(x-a-k*u,z-b-k*v)<8
      }))delete c.pads[key]
    }
  }else{
    const model=await makeStockholm()
    const occupied=new Set()
    const cell=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*10000
    for(const q of model.objects){
      for(let x=-q.w/2-2;x<q.w/2+3;x++)for(let z=-q.d/2-2;z<q.d/2+3;z++)occupied.add(cell(q.x+x,q.z+z))
    }
    clear=([x,z])=>model.nav.clear(x-S,z-S,0)&&
      !model.tram?.blocks(x-S,z-S,.72)&&Math.abs(level(x-S,z-S))<.025
    safe=([x,z])=>!occupied.has(cell(x,z))&&clear([x,z])
  }
  entrances(city,c,clear)
  if(update)continue
  for(const [key,o] of Object.entries(c.pads)){
    let ok=true
    for(let i=-5;i<=5&&ok;i++)for(let j=-5;j<=5&&ok;j++)ok=safe(project(c.game,[o[0]+i,o[1]+j]))
    if(!ok)delete c.pads[key]
  }
  for(const key of Object.keys(c.extensions)){
    const site=siteFor(atlas,{kind:'extension',city,key})
    const clear=site.joins.every(j=>{
      for(let d=.33/Math.abs(j.dz);d<=3.21;d+=.12)
        if(!safe(project(site.game,[j.x-d*j.dx,-d*j.dz])))return false
      return true
    })
    if(!clear)delete c.extensions[key]
  }
}
process.stdout.write(JSON.stringify(atlas))
