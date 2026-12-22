import {unpackArt,artLimit} from './mesh-load.js'
import slot from './neptuni.json' with {type:'json'}
import {readScene} from '../worker/scene.js'
import {requireMatch,StreetRepair} from './street-repair.js'
import {blockFiles} from './kit-names.js'
import {streets} from './areas.js'

const {policy,geometry}=slot
export function enableNeptuni(){
  if(streets.some(a=>a.cityReach))return
  const area={id:policy.blockId,label:'Neptunigatan',parents:policy.legacyExcluded,
    roofs:policy.structures.map(s=>s.ringXZ),lines:policy.baseSeam,corners:policy.selectionXZ,cityReach:true,kit:slot.kit,prompt:slot.prompt,
    files:blockFiles('Neptunigatan street'),center:policy.spawnXZ,viewYaw:1.585,viewPitch:-.055}
  for(const id of area.parents){
    const previous=streets.find(a=>a.id===id)
    if(!previous)throw Error('Missing prior street '+id)
    previous.subset=true
  }
  streets.push(area)
}
const fail=reason=>{throw new StreetRepair('Neptunigatan · '+reason)}
export function freeReach(unit,all){
  for(const other of all)if(other.loaded&&(other===unit||unit.parents?.includes(other.id)||other.parents?.includes(unit.id)))
    fail('This area already contains '+other.label+'. Use an empty tab to keep the current scene intact.')
}
function fields(obj,keys,name){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==keys.length||
    keys.some(k=>!Object.hasOwn(obj,k)))fail('Expected only '+keys.join(', ')+' in '+name+'.')
}
export function validateReach(scene){
  const activity=Object.hasOwn(scene||{},'activity')
  if(activity&&!['quiet','everyday','busy'].includes(scene.activity))fail('Check activity.')
  fields(scene,[...(Object.hasOwn(scene||{},'art')?['art']:[]),...(activity?['activity']:[]),'schema','blockId','revision','publicGround','coverage','exteriors'],'scene.json')
  requireMatch('wayfinder/neptunigatan/1',scene.schema,'format')
  requireMatch(policy.blockId,scene.blockId,'block')
  requireMatch(policy.revision,scene.revision,'neighbor revision')
  requireMatch(policy.geometryDigest,scene.publicGround,'locked street')
  requireMatch(['road','both-sidewalks','public-space'],scene.coverage,'frontage coverage')
  if(!Array.isArray(scene.exteriors)||scene.exteriors.length!==2)fail('Include Posthuset and Glasvasen.')
  let bays=0
  for(const [i,b] of scene.exteriors.entries()){
    const s=policy.structures[i],name=s.name
    fields(b,['way','ringXZ','facade'],name)
    requireMatch(s.way,b.way,name+' owner')
    requireMatch(s.ringXZ,b.ringXZ,name+' footprint')
    const f=b.facade
    fields(f,['height','levels','finish','roof','sill','bays','entryBay'],name)
    const between=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h
    if(!(i?between(f.height,20,26):between(f.height,14,19))||
       !(i?f.levels===6:[3,4].includes(f.levels))||
       !(i?between(f.sill,.18,.55):between(f.sill,.65,1.05)))fail('Check '+name+' height, levels and sill.')
    if(!(i?['jade','sea-green']:['oxblood','russet']).includes(f.finish)||
       !(i?['zinc','graphite']:['dark-copper','verdigris']).includes(f.roof))fail('Unlisted '+name+' finish or roof.')
    const ring=s.ringXZ
    if(!Array.isArray(f.bays)||f.bays.length!==ring.length)fail('Include every '+name+' wall.')
    f.bays.forEach((n,j)=>{
      const [x,z]=ring[j],[u,v]=ring[(j+1)%ring.length],d=Math.hypot(u-x,v-z)
      if(!Number.isInteger(n)||!between(n,Math.max(1,Math.floor(d/(i?2.8:4.3))),Math.max(1,Math.ceil(d/(i?1.65:2.6)))))
        fail('Window count out of range on '+name+' edge '+j+'.')
      bays+=n*f.levels
    })
    if(!Number.isInteger(f.entryBay)||!between(f.entryBay,1,f.bays[s.entryEdge]-2))fail('Move the '+name+' entrance off the corner.')
  }
  if(bays>1100)fail('Facade budget exceeded.')
  return scene
}
export async function readReach(bytes){
  if(!bytes.length||bytes.length>artLimit)fail('Use a ZIP up to 8 MiB.')
  let scene
  try{
    scene=await readScene(new Request('https://local.invalid/',{method:'POST',headers:{'Content-Type':'application/zip'},body:bytes}),true)
  }catch{fail('Expected a ZIP containing only scene.json from the street kit.')}
  validateReach(scene)
  if(Object.hasOwn(scene,'art'))scene.art=unpackArt(scene.art,[-190,-103,-57,16],false,policy.selectionXZ)
  return scene
}
export const authority={policy,geometry}
