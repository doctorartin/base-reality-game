import {enableNeptuni,freeReach,readReach} from './neptuni.js'
import {renderNeptuni} from './neptuni-render.js'
import {shellPalette,lanePaint} from './world.js'
import {onPromenade} from './post-walk.js'
import {streets,contains} from './areas.js'
import {StreetRepair} from './street-repair.js'
import {intersects} from './layout.js'

export function offerStreet(){
  enableNeptuni()
  const unit=streets.find(s=>s.cityReach)
  unit.covers=p=>onPromenade(p)||contains(unit.corners,p)
  unit.loadReach=async bytes=>renderNeptuni(await readReach(bytes),shellPalette,lanePaint,{publicReturn:true})
  for(const r of [unit,...streets.filter(s=>unit.parents.includes(s.id))])
    r.checkOwnership=()=>freeReach(r,streets)
  unit.stage=(outside,barriers,render)=>{
    unit.checkOwnership()
    const [x,z]=unit.center,spawn={x,z,w:1.6,d:1.6}
    for(const b of outside.boxes){
      if(b.broken||b.westProxy)continue
      if(intersects(b,spawn)||barriers.some(w=>intersects(w,b)))
        throw new StreetRepair('Neptunigatan · An object is in the new footprint or landing. Clear the spot first.')
    }
    if(outside.people.some(p=>Math.hypot(p.x-x,p.z-z)<1))
      throw new StreetRepair('Neptunigatan · Landing occupied.')
    const backdrops=outside.block.children.filter(o=>o.userData.swapWest)
    if(backdrops.length!==2)throw new StreetRepair('Neptunigatan · Base scene changed. Refresh before importing.')
    try{
      for(const o of backdrops)o.userData.swapWest(true)
      render()
      for(const b of outside.boxes)if(b.westProxy)b.broken=true
    }catch(e){
      for(const o of backdrops)o.userData.swapWest(!!outside.block.userData.connected)
      throw e
    }
  }
}
