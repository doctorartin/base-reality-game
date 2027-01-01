// Public footprints and anonymous availability only. A map receipt is not
// an ownership credential. Never accept a client-drawn reservation polygon.
import {cityIndex} from '../src/creator/city-index.js'
import {centreOutline} from '../src/creator/centre-outline.js'
import {checkGeography} from '../src/creator/geo-plan.js'
import {authoritative} from './guides.js'
import {geographic,geographicSelection} from '../src/creator/geo-ring.js'
import {siteFor,intersectsPlace} from '../src/creator/site.js'

const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const bad=(error,status=409)=>json({error},status)
const term=72*3600000
const clash='This area is reserved. Choose another spot or come back after the hold expires.'
const changed='The available area has changed. Select it again on the Build map. Your original kit is safe.'
export const sequence=async q=>(await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()).seq

// Legacy centre holds contain a city ID, not user geometry. Protect the
// server gazetteer contour, never a caller-supplied centre or progress file.
export function centreMask(city){
  return {kind:'area',city:city.id,ring:centreOutline(city).source.guide.outline,reserved:true,centre:true}
}
export async function activeAreas({rows,now,assets,account,ignoreDelivery}){
  const holds=await rows('SELECT ref,uid,expires,block FROM geographic_reservations WHERE expires>? ORDER BY ref',now)
  const records=holds.map(({ref,uid,expires,block})=>{
    const [ids,minutes,terrain,ring]=JSON.parse(block.slice(4))
    const own=!!account&&uid===account
    return {ref,kind:'area',reserved:true,own,expires,ring,units:{ids},
      ...(own?{selection:geographicSelection(ids,ring,minutes,terrain)}:{})}
  })
  // Only short-lived, verified progress creates public activity. Do not
  // expose a writer, reader, precise event time, private file or its title.
  const jobs=await rows('SELECT target,active_until FROM creator_inbox WHERE active_until>? AND expires>? AND reader<>?',now,now,ignoreDelivery||'')
  for(const job of jobs){
    const block=JSON.parse(job.target).selection.block
    const [ids,,,ring]=JSON.parse(block.slice(4))
    records.push({kind:'area',reserved:true,building:true,ring,units:{ids},expires:Math.ceil(job.active_until/60000)*60000})
  }
  const legacy=await rows('SELECT city,uid,expires FROM city_reservations WHERE expires>? ORDER BY city',now)
  if(legacy.length){
    const cities=new Map((await cityIndex(assets)).map(c=>[c.id,c]))
    for(const {city,uid,expires} of legacy){
      const c=cities.get(city)
      if(c)records.push({...centreMask(c),own:!!account&&uid===account,expires})
    }
  }
  return records
}

export async function guardGeography(ctx,atlas,site,current,{claim=false,revision=false}={}){
  if(site.kind==='interior'||revision)return
  const holds=await activeAreas(ctx)
  const excluded=holds.filter(h=>claim||!h.own||!h.selection||h.selection.block!==site.selection.block)
  if(excluded.some(h=>intersectsPlace(h,site)))return bad(clash)
  if(!geographic(site.selection))return
  try{
    await authoritative(ctx,site,guides=>checkGeography(atlas,guides,[...current,...excluded],site.selection))
  }
  catch{return bad(changed)}
}
export async function reserveArea(ctx,action,request,raw,atlas,snapshots){
  const {q,now,account}=ctx
  if(!account)return bad('Sign in to reserve an area. You can still build without a reservation.',401)
  let data
  try{data=await raw(request,24576)}catch{return bad('Open the selected area on the map.',400)}
  if(action==='release-area'){
    if(typeof data?.ref!=='string'||data.ref.length!==36||!Number.isSafeInteger(data.expires))return bad('Check the current reservation.',400)
    const result=await q('DELETE FROM geographic_reservations WHERE ref=? AND uid=? AND expires=? AND expires>?',
      data.ref,account,data.expires,now).run()
    return result.meta.changes?json({released:true}):bad('No matching reservation of yours. Refresh the map and check again.')
  }
  let site
  try{
    site=siteFor(atlas,data.selection)
    if(!site.units)throw Error()
  }catch{return bad('Choose an available geographic unit on the Build map.',400)}
  await q('DELETE FROM geographic_reservations WHERE expires<=?',now).run()
  const ref=crypto.randomUUID(),expires=now+term
  for(let i=0;i<3;i++){
    const seq=await sequence(q)
    const live=await snapshots()
    if(live.some(p=>intersectsPlace(site,p)))return bad('This area is already built. Choose another spot.')
    const error=await guardGeography(ctx,atlas,site,live,{claim:true})
    if(error)return error
    // Competing writes advance seq in their own transaction. Do not retry
    // a stale spatial decision, even for partially intersecting footprints.
    const save=await q('INSERT OR IGNORE INTO geographic_reservations (ref,uid,expires,block) SELECT ?,?,?,? '+
      'WHERE (SELECT COALESCE(MAX(seq),0) FROM map_revision)=? AND '+
      '(SELECT count(*) FROM geographic_reservations WHERE uid=? AND expires>?)<3 AND '+
      '(SELECT count(*) FROM geographic_reservations WHERE expires>?)<256',
      ref,account,expires,site.selection.block,seq,account,now,now).run()
    if(save.meta.changes)return json({ref,expires})
    if(await sequence(q)===seq)return bad('Reservation limit reached. Release an existing hold or keep building without one.',429)
  }
  return bad(changed)
}
