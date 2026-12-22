// Page-local transactions. Imported files select finishes only. The engine owns
// the whole slot, including every wall, road vertex and shared boundary.
import data from './reach-data.json' with {type:'json'}
import {StreetRepair,requireMatch} from './street-repair.js'
import {maxSize,readScene} from '../worker/scene.js'
export const catalog=data
export const shared='way/681243160'
const fail=message=>{throw new StreetRepair(message)}
export function dependencies({groups},resources=data.resources){
  const ids=[]
  for(const name of ['travel','first','second']){
    const group=groups[name]
    if(!group?.length||!group.some(id=>name==='travel'?resources[id]?.kind==='travel':
        ['public','park','water','building'].includes(resources[id]?.kind)))
      fail('Missing road or frontage definition.')
    ids.push(...group)
  }
  if(new Set(ids).size!==ids.length||ids.some(id=>!Object.hasOwn(resources,id)))fail('Unknown or repeated resource.')
  return ids
}
// Coverage is evaluated on trusted canonical slots, never on a count,
// area supplied by a package, or the coarse map tint.
export function coverage(reach,installed,resources=data.resources){
  const ids=dependencies(reach,resources)
  const missing=ids.filter(id=>!installed.has(id))
  return {ids,missing,complete:missing.length===0}
}
export const adjoining='way/681243159'
const labels={
  [shared]:'corner office',[adjoining]:'west building',
  'snap/west':'west walk','run/road':'road','run/path':'path','run/forecourt':'forecourt'
}
// Slot geometry, Y=0 and party walls are pinned by the catalog revision.
// The two allowed office finishes affect tint only. Compare the installed
// boundary to the actual incident edges, including the party wall.
const incident=[
  [adjoining,0,2,true],['snap/west',3,3,false],['run/path',1,0,false]
]
export function verifyJoins(ids,office){
  for(const [id,edge,officeEdge,reverse] of incident){
    if(!ids.includes(id))continue
    const ring=data.resources[id].ring
    const expected=[ring[edge],ring[edge+1]]
    if(reverse)expected.reverse()
    requireMatch(expected,[office[officeEdge],office[(officeEdge+1)%office.length]],id+' · office seam')
  }
}
export function receipt(outcomes){
  const added=outcomes.filter(x=>x.status==='added').map(x=>labels[x.id])
  const skipped=outcomes.find(x=>x.status==='skipped')
  return 'Added '+added.join(', ')+'. '+(skipped?'Skipped duplicate corner office. Kept '+skipped.finish+'. ':'')+'This tab only.'
}
export function makeCatalog(){
  const installed=new Map()
  let officeRing
  for(const [id,r] of Object.entries(data.resources))if(r.locked)installed.set(id,r.locked)
  function state(reach){
    const {ids,missing,complete}=coverage(reach,installed)
    const locks=Object.fromEntries(ids.filter(id=>installed.has(id)).map(id=>[id,installed.get(id)]))
    const pin={schema:data.schema,blockId:reach.id,revision:data.revision,locks}
    return {pin,ids,missing,complete,archive:complete?null:reach.kits[installed.get(shared)||'empty']}
  }
  function validate(reach,doc){
    const {pin,missing,complete}=state(reach)
    if(complete)fail('Already installed in this tab.')
    if(!doc?.install||typeof doc.install!=='object'||Array.isArray(doc.install))fail('Expected a street resource package.')
    const {install,...received}=doc
    // Accept exactly two issued snapshots: today's locks, or the same
    // revision before the neighbor added the one shared office. A different
    // explicit dependency, legacy lock, geometry pin or extra ID still fails.
    const duplicate=Object.hasOwn(pin.locks,shared)&&Object.hasOwn(install,shared)
    const expected={...pin,locks:{...pin.locks}}
    if(duplicate)delete expected.locks[shared]
    requireMatch(expected,received,'Street context')
    const requested=duplicate?[...missing,shared]:missing
    if(Object.keys(install).length!==requested.length)fail('Missing or duplicate resource. Download the current kit.')
    for(const id of requested){
      if(!Object.hasOwn(install,id)||!data.resources[id].options.includes(install[id]))
        fail('Expected a listed finish for '+id+'. No changes made.')
    }
    verifyJoins(missing,officeRing||data.resources[shared].ring)
    return missing
  }
  // Validate the exact draw list again. If a neighbor landed after staging,
  // its geometry must not survive inside an older prepared mesh.
  function apply(reach,doc,draw,stagedIds){
    const ids=validate(reach,doc)
    if(stagedIds)requireMatch(ids,stagedIds,'Street changed during staging')
    const outcomes=ids.map(id=>({id,status:'added',finish:doc.install[id]}))
    if(installed.has(shared)&&Object.hasOwn(doc.install,shared))
      outcomes.push({id:shared,status:'skipped',finish:installed.get(shared)})
    const boundary=officeRing||data.resources[shared].ring.map(p=>p.slice())
    draw()
    officeRing=boundary
    for(const {id,finish,status} of outcomes)if(status==='added')installed.set(id,finish)
    return outcomes
  }
  return {state,apply,validate}
}
export async function readCatalogZip(bytes){
  if(!bytes.length||bytes.length>maxSize)fail('Use a ZIP up to 24 KiB.')
  try{
    return await readScene(new Request('https://local.invalid/',{
      method:'POST',headers:{'Content-Type':'application/zip'},body:bytes}))
  }catch{fail('Use the 3D Package ZIP containing scene.json only.')}
}
