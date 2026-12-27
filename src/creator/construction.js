import {windowRow} from './window-rows.js'

// Place/3 construction data is shared by the kit, the portable checker
// and the mounted game. These are presets for game materials. They never
// grant a route, disable damage or change a weapon's power.
export const buildingOptions=Object.freeze({
  version:1,
  deformation:['auto','brick','concrete','stone','plaster','timber','metal'],
  thickness:{min:.12,max:.30,default:.153},
  patterns:['sash','arch','frame','glass','solid'],
  balconies:['none','alternate','each'],
  descriptionLength:160,maxRows:64,
  rows:Object.freeze({
    index:'outer edge in submitted order, inclusive floors starting at 0',
    maxPanes:384,maxBays:24,width:[.45,3.4],height:[.65,4.9],
    minSill:.16,headClearance:.28,trim:.36,archTrim:.44,archRise:.48,archHead:.16,
    minBalconyBay:1.2,firstBalconyFloor:1,
    omitted:'native row',doors:'skip overlapping ground bays',solid:'edge, from, to, pattern only'
  })
})
export function constructionFor(h){
  const c=h.construction||{},skin=h.skin
  const inferred=skin==='concrete'?'concrete':skin==='stone'?'stone':
    skin==='brick'||skin==='bond'?'brick':skin==='timber'?'timber':
    skin==='cast'||skin==='curtain'||skin==='office'||skin==='glass'?'metal':
    skin==='plaster'?'plaster':h.wall==='brick'||h.wall==='timber'?h.wall:'plaster'
  const levels=h.levels||1
  const description=c.description||[h.name||'Building',levels+(levels===1?' storey':' storeys'),
    h.style||skin||h.wall,h.roof+' roof'].join(' · ')
  return {version:buildingOptions.version,description,
    deformation:c.deformation&&c.deformation!=='auto'?c.deformation:inferred,
    thickness:c.thickness??buildingOptions.thickness.default,
    windows:c.windows||[]}
}

// A schedule is a read-only projection of the ONE upload, never a second
// input to the game. Keep original coordinates, winding and indices.
export function buildingSchedule(h,i){
  const {ring,holes=[],height,levels=1,wall,style,skin,roof,front,tint,occupancy:o}=h
  const c=constructionFor(h),doors=h.doors||(h.entry?[h.entry]:[])
  const xs=ring.map(q=>q[0]),zs=ring.map(q=>q[1])
  const width=Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))
  const rise=h.rise??(ring.length===4&&roof!=='flat'?Math.min(2.45,.27*width):0)
  const resolved=[]
  for(const row of c.windows)for(let k=row.from;k<=row.to;k++){
    const {pattern,panes}=windowRow(h,row.edge,k)
    resolved.push({edge:row.edge,floor:k,pattern,windows:panes.length,balconies:panes.filter(q=>q.balcony).length})
  }
  return {house:i,id:h.id??null,description:c.description,
    form:{ring,holes,levels,height:height??3.65+(levels-1)*3.15,roof,rise,front:front||'all'},
    finish:{wall,style,skin,tint},deformation:c.deformation,thickness:c.thickness,
    windows:c.windows.length?c.windows:'native',resolved,doors,access:{checkInGame:true,
      authored:(o?.rooms||[]).map(r=>r.entrance),doorDamage:o?.damage!==false,
      lift:o?.lift===false?'legacy disabled':levels>1?'test fit':'single storey',
      roof:h.terrace||h.connect?'linked terrace':o?.roof===false?'legacy disabled':'test hatch fit'}}
}
export const exampleBuilding={
  id:'example-wing',ring:[[-8,-5],[8,-5],[8,5],[-8,5]],levels:4,height:13.6,wall:'brick',
  style:'masonry',roof:'flat',front:[0,1,2],entry:[0,.5],
  construction:{version:1,description:'Red brick corner apartments. Window rhythm inferred.',
    deformation:'brick',thickness:.22,windows:[
      {edge:0,from:0,to:0,pattern:'arch',count:5,width:1.75,height:2.28,sill:.5},
      {edge:0,from:1,to:3,pattern:'sash',count:5,width:1.48,height:1.86,sill:.8,balconies:'alternate'},
      {edge:3,from:0,to:3,pattern:'solid'}
    ]},
  occupancy:{version:1}
}
