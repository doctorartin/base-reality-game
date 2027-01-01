import {activeAreas,sequence,centreMask} from './geography.js'
import {intersectsPlace} from '../src/creator/site.js'
import {regionalFootprint} from '../src/malmo/coverage.js'
import {publicationError} from './guest-areas.js'
import {cityIndex} from '../src/creator/city-index.js'
import {checkCityPackage,maxCityBytes} from '../src/creator/city-contract.js'
import {mDist,selectionKey} from '../src/creator/site.js'

const originals=['2692969','2673730']
const firstName='Artin Entezarjou'
const term=72*3600000
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const bad=(error,status=400)=>json({error},status)
const columns='c.public_id,c.original,c.display_name,c.links,p.handle'
const cards='builder_cards c LEFT JOIN profiles p ON c.uid=p.uid'
const display=r=>r?{id:r.original?'artin':r.public_id,name:r.display_name||(r.original?firstName:r.handle||'Builder')}:null
const info=r=>({...display(r),links:JSON.parse(r.links)})
const member=(q,uid)=>q('SELECT '+columns+' FROM '+cards+' WHERE c.uid=?',uid).first()

// Bind the original cities to the same verified owner as the historic places,
// never to the first user choosing a particular name or email in their profile.
async function original({q,assets,admin,uid,digest}){
  let row=await q('SELECT '+columns+' FROM '+cards+' WHERE c.original=1').first()
  if(row)return row
  let owner
  const proof=assets.approved
  if(proof?.profileCheck){
    const item=proof.items[0]
    // Either an imported first edition or the original public handle may
    // locate the account. Neither is trusted without the private proof.
    if(item){
      const {results:known}=await q('SELECT uid FROM profiles WHERE handle=? UNION SELECT uid FROM creator_versions WHERE id=? AND rev=1',item.by.slice(1),item.id).all()
      for(const row of known)if(await digest('push5-v17:'+row.uid)===proof.profileCheck){owner=row.uid;break}
    }
  }
  if(!owner&&admin)owner=uid
  if(owner){
    await q('INSERT OR IGNORE INTO builder_cards(uid,public_id,original) VALUES(?,lower(hex(randomblob(16))),1) ON CONFLICT(uid) DO UPDATE SET original=1 WHERE NOT EXISTS(SELECT 1 FROM builder_cards WHERE original=1)',owner).run()
    row=await q('SELECT '+columns+' FROM '+cards+' WHERE c.original=1').first()
  }
  return row||{original:1,display_name:firstName,links:'[]'}
}
function cleanProfile(data){
  if(typeof data.name!=='string')throw Error('Choose a public display name.')
  const name=data.name.trim().normalize('NFC')
  if(!/^[\p{L}\p{N}][\p{M}\p{L}\p{N} .’'_-]{0,47}$/u.test(name))throw Error('Use 1–48 letters, digits, spaces or simple punctuation.')
  if(data.links===undefined)data.links=[]
  if(!Array.isArray(data.links)||data.links.length>3)throw Error('Add up to three public links.')
  const links=data.links.map(link=>{
    if(typeof link!=='string'||link.length>200||/[?#@%\\\s]/.test(link))throw Error('Use public HTTPS profile links without credentials or query strings.')
    const u=new URL(link)
    if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.includes('.')||!/[a-z]$/i.test(u.hostname))
      throw Error('Use public HTTPS profile links.')
    return u.href
  })
  return {name,links}
}
async function builder(ctx,owner){
  const {uid,q,rows,write,request,id,now,raw,areas}=ctx
  if(write){
    if(id)return bad('Edit only your own profile.',403)
    let data
    try{data=cleanProfile(await raw(request))}catch(e){return bad(e.message||'Check the public profile.')}
    if(!ctx.admin&&data.name.toLowerCase()===firstName.toLowerCase())return bad('This name is reserved.')
    // Anyone can start with the public name field. Keep an existing legacy
    // handle, rewards and colour intact. New handles are random, never UID slices.
    await ctx.batch([
      q("INSERT INTO profiles(uid,handle,color,created) VALUES(?,'B'||lower(hex(randomblob(8))),'mint',?) ON CONFLICT(uid) DO NOTHING",uid,now),
      q('UPDATE builder_cards SET display_name=?,links=? WHERE uid=?',data.name,JSON.stringify(data.links),uid)
    ])
  }
  if(!id&&!uid)return bad('Sign in with ChatGPT first.',401)
  const row=await q('SELECT c.uid,'+columns+' FROM '+cards+' WHERE '+(!id?'c.uid=?':id==='artin'?'c.original=?':'c.public_id=?'),!id?uid:id==='artin'?1:id).first()
  if(!row){
    if(id==='artin')return json({...info(owner),founded:originals,contributions:[]})
    return bad('Builder not found.',404)
  }
  const builds=await rows('SELECT city FROM city_builds WHERE uid=? AND scale=\'centre\'',row.uid)
  const founded=[...(row.original?originals:[]),...builds.map(x=>x.city)]
  const list=await rows(`SELECT v.id, v.category, json_extract(v.meta,'$.name') label,
    json_extract(v.meta,'$.mark') point, b.name title,b.scale,b.city
    FROM creator_current v LEFT JOIN city_parts t ON t.id=v.id
    LEFT JOIN city_builds b ON b.id=t.batch
    WHERE v.uid=? AND (t.ordinal IS NULL OR t.ordinal=0) ORDER BY v.created DESC`,row.uid)
  const contributions=list.map(v=>({id:v.id,name:v.title||v.label,scale:v.scale||(v.category==='interior'?'interior':'block'),city:v.city||null,mark:JSON.parse(v.point||'null')}))
  for(const p of await rows("SELECT id,label FROM places WHERE uid=? AND status!='removed'",row.uid))
    contributions.push({id:p.id,name:p.label,legacy:true,scale:'district',city:'2692969',mark:areas[p.id]?.ll||null})
  return json({...info(row),founded,contributions})
}
async function cities({q,rows,uid,now},owner){
  const states=new Map()
  function city(id){
    if(!states.has(id))states.set(id,{city:id,founder:null,reservation:null})
    return states.get(id)
  }
  for(const id of originals)city(id).founder=display(owner)
  for(const r of await rows('SELECT b.city,b.scale,'+columns+' FROM city_builds b LEFT JOIN builder_cards c ON c.uid=b.uid LEFT JOIN profiles p ON p.uid=b.uid LEFT JOIN creator_holds h ON h.id=b.id WHERE h.id IS NULL')){
    const state=city(r.city)
    if(r.scale==='centre')state.founder=r.public_id?display(r):{anonymous:true}
  }
  for(const r of await rows('SELECT city,uid,expires FROM city_reservations WHERE expires>?',now))
    if(!city(r.city).founder)city(r.city).reservation={own:r.uid===uid,expires:r.expires}
  const me=uid&&await member(q,uid)
  return json({cities:[...states.values()],signed:!!uid,me:me?info(me):null,now})
}
async function claim(ctx,action,index){
  const {request,raw,q,uid,now}=ctx
  let city,expected
  try{({city,expires:expected}=await raw(request))}catch{return bad('Select a city.')}
  if(!index.has(city))return bad('Select a city on the world map.')
  if(originals.includes(city))return bad('This centre is already playable.',409)
  if(action==='release'){
    if(expected!==undefined&&!Number.isSafeInteger(expected))return bad('Check the current reservation.')
    const r=await q('DELETE FROM city_reservations WHERE city=? AND uid=? AND expires>? AND (? IS NULL OR expires=?)',
      city,uid,now,expected??null,expected??null).run()
    return r.meta.changes?json({released:true}):bad('No current reservation of yours here.',409)
  }
  // An ordinary reserve is never a renewal. One conditional write covers both
  // a brand new city and taking over an expired claim.
  const expires=now+term
  const seq=await sequence(q)
  const contour=centreMask(index.get(city))
  if((await activeAreas(ctx)).some(h=>h.city!==city&&intersectsPlace(h,contour)))
    return bad('An area here is reserved. Choose another spot.',409)
  const r=await q(`INSERT INTO city_reservations(city,uid,expires)
    SELECT ?,?,? WHERE (SELECT COALESCE(MAX(seq),0) FROM map_revision)=? AND NOT EXISTS(SELECT 1 FROM city_builds WHERE city=? AND scale='centre')
    ON CONFLICT(city) DO UPDATE SET uid=excluded.uid,expires=excluded.expires,plan='',progress='[]'
      WHERE city_reservations.expires<=?`,city,uid,expires,seq,city,now).run()
  return r.meta.changes?json({city,expires}):bad('Someone has already built or reserved this centre. You can still build a district or block.',409)
}
async function renew({q,uid,digest},checked){
  const {city,plan,chunks}=checked
  const current=await q('SELECT plan,progress,expires FROM city_reservations WHERE city=? AND uid=?',city,uid).first()
  if(!current||current.expires<=Date.now())return bad('The reservation is no longer active.',409)
  // Repeated uploads, new titles and tiny edits cannot extend the claim.
  const stamp=await digest(JSON.stringify(plan.chunks.map(selectionKey)))
  const done=JSON.parse(current.progress),next=[...new Set(chunks.map(x=>x.index))].sort((a,b)=>a-b)
  if(current.plan&&current.plan!==stamp||next.length<=done.length||done.some(i=>!next.includes(i)))
    return bad('Finish another chunk of the same centre before renewing.',409)
  const now=Date.now(),expires=now+term
  const r=await q(`UPDATE city_reservations SET plan=?,progress=?,expires=?
    WHERE city=? AND uid=? AND expires>? AND plan=? AND progress=? AND expires=?`,
    stamp,JSON.stringify(next),expires,city,uid,now,current.plan,current.progress,current.expires).run()
  return r.meta.changes?json({city,expires,completed:next.length}):bad('Reservation changed. Refresh the city.',409)
}
async function publish(ctx,checked){
  const {q,uid,batch,snapshots,occupied,metadata}=ctx
  const {city,scale,name,chunks,links}=checked
  // A connected city remains a unit. Grant the regional projection only
  // if every server-validated member fits the same licensed field.
  const regional=chunks.every(c=>regionalFootprint(c.site))
  const ids=chunks.map(()=>crypto.randomUUID())
  if(ctx.guest)ids[0]=ctx.guest.target
  const id=ids[0]
  if(ctx.guest){
    // If the original acknowledgement was lost, replay only its receipt.
    // Every validated member and the complete city must still be identical.
    const committed=await q('SELECT uid,city,scale,name FROM city_builds WHERE id=?',id).first()
    if(committed){
      const parts=await ctx.rows(`SELECT t.id,t.ordinal,v.body FROM city_parts t JOIN playable_versions v ON v.id=t.id
        WHERE t.batch=? AND v.uid=? AND v.rev=1 ORDER BY t.ordinal`,id,uid)
      if(committed.uid===uid&&committed.city===city&&committed.scale===scale&&committed.name===name&&
         parts.length===chunks.length&&parts.every((p,i)=>p.ordinal===i&&p.body===JSON.stringify(chunks[i].package)))
        return json({id,ids:parts.map(p=>p.id),rev:1,href:'/?build='+id})
      return bad('This publishing key already belongs to another submission. Keep your file and check the map.',409)
    }
  }
  const {seq}=await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()
  const current=await snapshots()
  const holds=(await activeAreas(ctx)).filter(h=>!(h.centre&&h.city===city&&h.own&&scale==='centre'))
  for(const {site} of chunks){
    if(site.units)return bad('Use one geographic package for this selection.')
    if(holds.some(h=>intersectsPlace(h,site)))return bad('This area is reserved. Your draft is safe.',409)
    const conflict=occupied(site,current)
    if(conflict)return bad('Already built · '+conflict.name+'. Rebase the plan to preserve this place.',409)
  }
  // Group and immutable links are separate from the revisioned records.
  // Existing game routes load individual normal packages by stable ID.
  const now=Date.now()
  const statements=[q('INSERT INTO city_builds(id,city,scale,name,uid,created,seq) VALUES(?,?,?,?,?,?,?)',id,city,scale,name,uid,now,seq)]
  const neighbours=chunks.map(()=>[])
  for(const {a,b,ll} of links){
    neighbours[a].push({id:ids[b],ll})
    neighbours[b].push({id:ids[a],ll})
  }
  for(const [i,{site,package:pkg,play}] of chunks.entries()){
    if(pkg.update)return bad('Start a new place without an update stamp.')
    const meta=metadata(site,pkg,play)
    if(regional)meta.regional=true
    statements.push(
      q("INSERT INTO creator_versions (id,rev,uid,created,category,meta,body) VALUES(?,1,?,?,'area',?,?)",
        ids[i],uid,now,JSON.stringify(meta),JSON.stringify(pkg)),
      q('INSERT INTO city_parts(id,batch,ordinal,links) VALUES(?,?,?,?)',ids[i],id,i,JSON.stringify(neighbours[i]))
    )
  }
  if(scale==='centre')statements.push(q('DELETE FROM city_reservations WHERE city=?',city))
  try{await batch(statements)}catch(e){
    if(/city map changed|UNIQUE constraint failed/i.test(String(e)))return bad('The map changed. Refresh and check your seams before publishing.',409)
    if(/city reserved/i.test(String(e)))return bad('Another builder has reserved this centre.',409)
    return publicationError(e)
  }
  return json({id,ids,rev:1,href:'/?build='+id})
}
export async function cityApi(ctx){
  const {action,uid,write,request,assets,raw,atlas,q}=ctx
  if(write&&!uid)return bad('Sign in with ChatGPT first.',401)
  const owner=ctx.guest?null:await original(ctx)
  if(action==='builder')return builder(ctx,owner)
  if(action==='cities'&&!write)return cities(ctx,owner)
  if(!write||action==='cities')return bad('Unsupported method.',405)
  const index=new Map((await cityIndex(assets)).map(c=>[c.id,c]))
  if(action==='reserve'||action==='release')return claim(ctx,action,index)
  const partial=action==='renew'
  if(!partial&&!ctx.guest&&!await member(q,uid))return bad('Choose a public display name before publishing.',403)
  let checked
  try{
    const body=await raw(request,maxCityBytes+2048)
    checked=await checkCityPackage(body.package,await atlas(),{partial})
  }catch(e){return bad(String(e.message||'Check your combined package.').slice(0,200))}
  const {city,scale,chunks}=checked,record=index.get(city)
  if(!record||!['centre','district'].includes(scale)||!chunks.length)return bad('Check the selected city and scale.')
  if(scale==='centre'&&originals.includes(city))return bad('This centre is already playable.',409)
  // Validate ALL claimed footprints, including the unfinished ones on a
  // renewal. City coordinates come exclusively from the server gazetteer.
  const distances=checked.plan.chunks.map(({lon,lat})=>mDist(record.ll,[lon,lat]))
  if(!distances.every(n=>n<(scale==='centre'?1800:16000))||scale==='centre'&&Math.min(...distances)>800)
    return bad('This footprint is outside the proposed city or too far from the centre.')
  if(partial&&scale!=='centre')return bad('Only a city centre can renew a reservation.')
  return partial?renew(ctx,checked):publish(ctx,checked)
}
