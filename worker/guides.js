// Public, non-identifying cartography. One pinned source per release.
// Never proxy an arbitrary URL or accept uploaded breaklines. A patch
// can be written once. On a data outage the first response deliberately
// freezes the approximate grid so subsequent builders keep the same seams.
import {loadGuides} from '../src/creator/geo-data.js'
import {decodePatch,patchKey} from '../src/creator/geo-patch.js'
import {surveyExtract} from '../src/creator/extract.js'
import {makeSurvey} from './survey.js'

const send=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const limit=4096
const full=async q=>(await q('SELECT count(*) n FROM geographic_guides').first()).n>=limit
const stored=(q,key)=>q('SELECT guide FROM geographic_guides WHERE patch=?',key).first()
const requestBudget=async(q,now)=>{
  // Fixed singleton, no identifiers. Bound external lookups even on
  // repeated cold misses. Existing patches cost one indexed read.
  const minute=Math.floor(now/60000),day=Math.floor(now/86400000)
  const result=await q('INSERT INTO geographic_budget VALUES(1,?,1,?,1) ON CONFLICT(id) DO UPDATE SET '+
    'window=excluded.window, calls=CASE WHEN window=excluded.window THEN calls+1 ELSE 1 END,'+
    'day=excluded.day,total=CASE WHEN day=excluded.day THEN total+1 ELSE 1 END '+
    'WHERE (window<>excluded.window OR calls<32) AND (day<>excluded.day OR total<512)',minute,day).run()
  return !!result.meta.changes
}
export async function survey(ctx,request,raw){
  const {q,assets,now}=ctx
  let key
  try{key=(await raw(request,85))?.key}catch{}
  const grid=await loadGuides(assets)
  const frame=grid.patch(key)
  if(!frame)return send({error:'Choose a point on the Build map.'},400)
  const known=await stored(q,key)
  if(known)return send({guide:JSON.parse(known.guide)})
  if(await full(q))return send({guide:null})
  if(!await requestBudget(q,now))return send({error:'The map is busy. Keep your pin and retry shortly.'},429)
  let guide=null
  try{
    const {vectors}=await surveyExtract(frame.bounds)
    const result=makeSurvey(frame,vectors)
    if(result&&JSON.stringify(result).length<=1024&&decodePatch(frame,result))guide=result
  }catch{
    // Sparse is a valid, labelled starter. Never manufacture a feature.
  }
  await q('INSERT OR IGNORE INTO geographic_guides (patch,guide) SELECT ?,? '+
    'WHERE (SELECT count(*) FROM geographic_guides)<?',key,JSON.stringify(guide),limit).run()
  // The UNIQUE winner, not necessarily our network result, is canonical.
  const pinned=await stored(q,key)
  if(!pinned&&!await full(q))return send({error:'The map could not be saved. Retry with this pin.'},503)
  return send({guide:pinned?JSON.parse(pinned.guide):null})
}

// When a legacy footprint straddles a patch edge, the small remainder may
// belong to a unit whose ID refers only to the adjoining patch. Resolve
// the same neighbourhood the browser used, including clipped neighbours.
// This is bounded index lookup, never network access during a write.
export async function authoritative(ctx,site,verify){
  const base=await loadGuides(ctx.assets),required=new Set()
  for(const id of site.units.ids){
    const match=/^w\.(-?\d{1,6})\.(-?\d{1,5})_/.exec(id)
    if(!match)continue
    const key=patchKey(+match[1],+match[2])
    if(base.patch(key))required.add(key)
  }
  const pinned=new Map(),wanted=new Set(required)
  for(let i=0;i<6;i++){
    if(wanted.size){
      const keys=[...wanted]
      if(pinned.size+keys.length>88)throw Error('Local guide range exceeded')
      const records=await ctx.rows('SELECT patch,guide FROM geographic_guides WHERE patch IN ('+keys.map(()=>'?').join()+')',...keys)
      for(const row of records)pinned.set(row.patch,decodePatch(base.patch(row.patch),JSON.parse(row.guide)))
      if(!i&&records.length<required.size&&!await full(ctx.q))throw Error('Missing local guide')
      for(const key of keys)if(!pinned.has(key))pinned.set(key,undefined)
      wanted.clear()
    }
    const grid=base.overlay(key=>{
      if(!pinned.has(key))wanted.add(key)
      return pinned.get(key)
    })
    try{
      const answer=verify(grid)
      if(!wanted.size)return answer
    }catch(error){if(!wanted.size)throw error}
  }
  throw Error('Could not verify neighbourhood')
}
