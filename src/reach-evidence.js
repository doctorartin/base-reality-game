import evidence from '../tools/edge/reach-evidence.json' with {type:'json'}
import {streets,corridors,frontageAtId} from './areas.js'

// Review overlays have no kit, install hook, spawn or inventory entry.
export function offerStreetReferences(){
  // A measured road axis, illustrative width and nearby outer rings are
  // evidence, not sufficient authority to issue a placement contract.
  for(const row of evidence){
    const storm=row.way===149413676
    const pavement=storm&&streets.find(r=>r.id==='MMA-STORMGATAN')
    if(pavement)pavement.corridorLegacy=true
    const unit={id:'survey-'+row.way,label:row.name,center:row.center,corners:row.road,review:true,
      legacyLot:storm?null:frontageAtId('MMA-RING-177_-211').corners,
      features:[{rings:[row.road]},...row.buildings],
      prepare(){
        this.summary=(storm?'Stormgatan approach':'Bruksgatan to Prostgatan')+' · '+row.buildings.length+
          ' mapped buildings. Both sides need verified boundaries.'+(pavement?.loaded?' Paving only is loaded.':'')
        return this
      }}
    corridors.push(unit)
  }
}
