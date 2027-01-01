// Geographic kits: an outline is not evidence that a straight-through
// journey is possible. Only ground-level approaches become starter lanes.
// Keep rejected guide lines in map.json for a builder to inspect.
import {areaOf,conflict,laneBox,waterBox,openWaterPatch} from './contract.js'
import {clipContours,apart,bounds2,signed} from './contours.js'
import {local} from './site.js'

const raised=value=>!!value&&!['0','no','false','none','ground','surface'].includes(String(value).toLowerCase())
export function isGroundWay(row){
  const t=row.tags||{}
  return row.atGrade!==false&&![t.brunnel,t.bridge,t.tunnel,t.layer].some(raised)&&
    ![t.class,t.subclass].some(v=>['rail','ferry','transit','pier','aerialway','platform','bridge','tunnel','steps'].includes(v))
}
export function wetAreas(site,map){
  if(!site.units)return []
  const outer=site.outline,bounds=bounds2(outer),result=[]
  const toFrame=coords=>coords.map(p=>local(site.geo,p))
  for(const row of map.vectors||[]){
    if(!['water edge','water area','water'].includes(row.geometry))continue
    const line=row.points||toFrame(row.lonLat||[])
    if(line.length<3||apart(bounds,bounds2(line)))continue
    const holes=row.holes||row.innerLonLat?.map(toFrame)||[]
    for(const shape of clipContours([line,...holes],outer)){
      if(shape[0]?.length>=3)result.push(shape)
    }
  }
  // shore is an actual dry-land mask from the verified regional atlas.
  // Empty is meaningful only if that mask is available. A missing survey
  // is never read as proof of either an empty lot or navigable water.
  if(Array.isArray(map.shore)&&!result.length){
    let wet=[[outer]]
    for(const frame of map.shore){
      if(frame.length<3||apart(bounds,bounds2(frame)))continue
      wet=wet.flatMap(part=>clipContours(part,frame,true))
    }
    result.push(...wet)
  }
  return result.filter(([r])=>r?.length>=3&&Math.abs(signed(r))>.5)
}

export function geographicGround(site,map,coverage){
  if(!site.units)return
  const wet=wetAreas(site,map)
  const fraction=wet.reduce((a,[r,...holes])=>a+Math.abs(signed(r))-
    holes.reduce((n,h)=>n+Math.abs(signed(h)),0),0)/areaOf(site.outline)
  const open=(fraction>=.995&&fraction<=1.005||
    site.units.terrain==='water'&&!wet.length&&map.lookup==='unavailable')&&openWaterPatch(site)
  const barriers=wet.map(([ring,...holes],i)=>waterBox({ring,holes},i))
  const report=coverage.terrain={kind:site.units.terrain,excludedGrades:0,wetCrossings:0,
    sourceWater:wet.length,modeledWater:0}
  if(open){
    report.arrival='Small floating landing for play only. Its position and dimensions are estimates. No land or real facility is implied.'
    report.modeledWater=1
  }
  return {
    open,
    proposals:open?[]:wet.filter(shape=>shape.length===1&&shape[0].length<=24).map(([ring])=>({surface:'water',ring})),
    usable(row){
      if(isGroundWay(row))return true
      report.excludedGrades++
      return false
    },
    clear(strip){
      if(!open&&!barriers.some(b=>conflict(laneBox(strip),b,.25)))return true
      report.wetCrossings++
      return false
    }
  }
}
