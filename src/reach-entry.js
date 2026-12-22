import {catalog,makeCatalog,readCatalogZip,shared,adjoining,receipt} from './reach-catalog.js'
import {renderResources} from './reach-render.js'
import {shellPalette} from './world.js'
import {streets,corridors,contains} from './areas.js'
import {blockFiles} from './kit-names.js'
import {StreetRepair} from './street-repair.js'
import {intersects} from './layout.js'

// Registered only in the explicit topology test build. The fixture and the
// street art deliberately occupy the same opposite frontage.
export function offerCatalogQA(){
  const legacy=streets.find(r=>r.bundled&&r.wholeBlock)
  if(!legacy?.topologyFixture)throw Error('Missing QA street base.')
  const ledger=makeCatalog()
  // Only collision rows actually committed by this page can qualify.
  const officeRows=new WeakSet()
  // Borrow the installed walk's texture. The historical mesh retains ownership.
  const palette={...shellPalette}
  const loadBase=legacy.loadShell
  legacy.loadShell=async bytes=>{
    const base=await loadBase(bytes)
    palette.setts=base.scene.getObjectByName('walk')?.material.map
    return base
  }
  for(const reach of catalog.reaches){
    const {id,label,center,groups}=reach
    const corners=catalog.resources[groups.travel[0]].ring
    const unit={id,label,center,corners,lockedBase:legacy,files:blockFiles(label),catalog:true,lines:[],viewYaw:id==='QA-RUN'?-2.04:1.15}
    unit.prepare=()=>{
      if(!legacy.loaded)throw new StreetRepair('Wait for Ebbas hus to load.')
      const {ids,missing,complete,archive}=ledger.state(reach)
      unit.features=ids.map(key=>({rings:[catalog.resources[key].ring],locked:!missing.includes(key),shared:key===shared}))
      unit.summary=complete?'Road and both sides complete in this tab.':
        (ids.length-missing.length)+' installed · '+missing.length+' missing. Corner office '+(missing.includes(shared)?'needed.':'already included.')
      unit.description=(id==='QA-SNAP'?'Street and east side locked. Two west buildings and path.':'Road, shared office, path and test forecourt.')+
        ' Provisional shapes. Select finishes only. Reload clears local imports.'
      unit.spawn=complete?center:null
      unit.kit=archive?.kit
      unit.prompt=archive?.prompt
      return unit
    }
    unit.covers=pos=>unit.features.some(f=>contains(f.rings[0],pos))
    let pending
    unit.loadReach=async bytes=>{
      if(!legacy.loaded)throw new StreetRepair('Missing locked street.')
      const doc=await readCatalogZip(bytes)
      const ids=ledger.validate(reach,doc)
      const staged=renderResources(ids,doc.install,palette)
      pending={doc,ids,barriers:staged.barriers}
      return staged
    }
    unit.stage=(outside,barriers,draw)=>{
      if(!pending||barriers!==pending.barriers)throw new StreetRepair('Expired import.')
      const {doc,ids}=pending
      pending=null
      const [x,z]=center,spawn={x,z,w:1.6,d:1.6}
      // Axis-aligned rows approximate a sloping party wall. Their narrow
      // overlap is safe only for the exact seam verified by the ledger.
      const conflict=(w,b)=>intersects(w,b)&&!(w.slotId===adjoining&&officeRows.has(b))
      if(outside.boxes.some(b=>!b.broken&&(intersects(b,spawn)||barriers.some(w=>conflict(w,b))))||
         outside.people.some(p=>Math.hypot(p.x-x,p.z-z)<1))
        throw new StreetRepair('Occupied street or landing. Clear the spot and retry.')
      const outcomes=ledger.apply(reach,doc,draw,ids)
      for(const b of barriers)if(b.slotId===shared)officeRows.add(b)
      unit.report=receipt(outcomes)
      unit.prepare()
    }
    streets.push(unit)
    corridors.push(unit)
  }
}
