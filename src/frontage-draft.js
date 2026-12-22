import {readScene,maxSize} from '../worker/scene.js'

function repair(location,expected,actual){
  const error=new Error('placement')
  error.repair=location+' · Expected '+expected+'. Actual '+actual+'.'
  throw error
}

// Evidence-only returns share the bounded single-member legacy ZIP reader.
// No uploaded geometry, text, URLs or material definitions enter the scene.
export async function checkFrontageDraft(unit,bytes){
  if(bytes.length>maxSize)throw Error('size')
  const data=await readScene(new Request('https://local.invalid/',{
    method:'POST',headers:{'Content-Type':'application/zip'},body:bytes
  }))
  if(data?.blockId!==unit.id)throw Error('wrong')
  if(data.schema!=='base-reality/frontage-draft/1'||data.revision!==1)
    repair(unit.label,'frontage draft revision 1','incompatible draft revision')
  if(Object.keys(data).length!==4||!Array.isArray(data.structures))throw Error('model')
  for(const [index,footprint] of unit.buildings.entries()){
    const item=data.structures[index]
    const at=unit.label+' footprint '+index+' near X/Z '+footprint[0].map(n=>n.toFixed(1)).join(', ')+' m'
    if(!item||item.footprint!==index)repair(at,'mapped footprint '+index,'missing or reordered footprint')
    if(typeof item.evidence!=='string'||item.evidence.length>1200||Object.keys(item).length!==2)throw Error('model')
  }
  if(data.structures.length!==unit.buildings.length)throw Error('model')
  const index=Math.max(0,data.structures.findIndex(item=>!item.evidence.trim()))
  const at=unit.label+' footprint '+index+' near X/Z '+unit.buildings[index][0].map(n=>n.toFixed(1)).join(', ')+' m'
  repair(at,'verified exterior walls, roof, owner and street join',
    data.structures[index].evidence.trim()?'contributor notes only, no verified exterior profile':'mapped outline only, exterior evidence missing')
}
