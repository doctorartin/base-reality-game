// Optional, encrypted-at-rest drop box. Never call publication, ownership,
// campaign, analytics or account handlers here. A sender can write one exact
// new area. It cannot retrieve anything, inspect status or grant other rights.
import {bounded} from './scene.js'
import {sequence,guardGeography} from './geography.js'
import {databaseBytes} from './replays.js'
import {siteFor,intersectsPlace} from '../src/creator/site.js'
import {checkPackage,currentFormat} from '../src/creator/contract.js'
import {binding,correctBasis,fingerprint,pilot,recipient,seal,signedReceipt,returnWindow,packetLimit,returnStages} from '../src/creator/delivery-protocol.js'

const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
const reply=(body,status=200)=>Response.json(body,{status,headers})
const fail=(error,status=400)=>reply({error},status)
const denied=()=>fail('This pass is invalid or expired. Use manual upload or request a new pass.',403)
const conflict=()=>fail('This return conflicts with a build or a newer selection. Keep the file and upload manually.',409)
const full=()=>fail('Private delivery is busy. Keep the file and use manual upload.',429)
const done=()=>reply({ok:true})
const exact=(d,keys)=>!!d&&typeof d==='object'&&Object.keys(d).length===keys.split(' ').length&&keys.split(' ').every(k=>Object.hasOwn(d,k))
const read=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
const minute=60000,day=86400000
const admission=320000000
const validKey=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)&&!/^([a-f0-9])\1+$/.test(s)
const whereCurrent='(SELECT COALESCE(MAX(seq),0) FROM map_revision)=?'
const debit=`INSERT INTO creator_inbox_budget VALUES(?,?,1,?,1)
 ON CONFLICT(bucket) DO UPDATE SET count=iif(day=excluded.day,count+1,1),
 recent=iif(minute=excluded.minute,recent+1,1),minute=excluded.minute,day=excluded.day
 WHERE (day<>excluded.day OR count<?) AND (minute<>excluded.minute OR recent<?)`

export async function deliverySweep(db,now){
  // Deny reads immediately at expiry even between opportunistic sweeps.
  const due=await db.prepare('SELECT expires FROM creator_inbox ORDER BY expires LIMIT 1').first()
  if(due&&due.expires<=now)await db.prepare('DELETE FROM creator_inbox WHERE expires<=?').bind(now).run()
  const date=Math.floor(now/day)
  const old=await db.prepare('SELECT 1 FROM creator_inbox_budget WHERE day<? LIMIT 1').bind(date).first()
  if(old)await db.prepare('DELETE FROM creator_inbox_budget WHERE day<?').bind(date).run()
}
async function capacity(q){
  const {meta,results:[{n}]}=await q('SELECT count(*) n FROM creator_inbox').all()
  const bytes=await databaseBytes(q,meta)
  return {n,safe:bytes>0&&bytes<admission}
}
async function available(ctx,site,reader){
  const live=await ctx.snapshots()
  if(live.some(p=>intersectsPlace(site,p)))return false
  return !await guardGeography({...ctx,account:null,ignoreDelivery:reader},await ctx.atlas(),site,live,{claim:true})
}
async function open(ctx,request,reader,data){
  const {q,now,assets,testing,visitor}=ctx
  // A disabled pilot never prevents collection, revocation or manual
  // uploads. QA uses the same limits and can neither reserve nor publish.
  if(!ctx.returnsOn&&!testing)return denied()
  if(!exact(data,'action basis pin publicKey selection writer')||!validKey(data.writer)||data.writer===reader||
    !correctBasis(data.basis,assets.kit?.basis)||!exact(data.basis,'renderer schema source'))return denied()
  // Separate from the visitor/analytics store. Daily and minute limits use a
  // day-scoped one-way digest of the edge address, falling back only to the
  // existing site visit nonce. Neither the address nor nonce is persisted.
  const edge=request.headers.get('cf-connecting-ip')||visitor
  if(!edge)return denied()
  const date=Math.floor(now/day),slot=Math.floor(now/minute)
  const key=await fingerprint('br-inbox-1|'+date+'|'+edge)
  await q('DELETE FROM creator_inbox WHERE expires<=?',now).run()
  const {n,safe}=await capacity(q)
  if(n>=24||!safe)return full()
  if(!(await q(debit,'all',date,slot,128,16).run()).meta.changes||
     !(await q(debit,key,date,slot,16,4).run()).meta.changes)return full()
  await q('DELETE FROM creator_inbox_budget WHERE day<?',date).run()
  let site
  try{
    site=siteFor(await ctx.atlas(),data.selection)
    if(!pilot(site)||site.pin!==data.pin)return conflict()
    await recipient(data.publicKey)
  }catch{return denied()}
  if(!await available(ctx,site))return conflict()
  const {selection,pin,basis}=data
  const scope=await binding(site,basis)
  const expires=now+returnWindow
  const saved=await q(`INSERT OR IGNORE INTO creator_inbox
    (reader,writer,scope,public_key,target,expires,opened,updated,quiet)
    SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM creator_inbox)<24`,
    reader,data.writer,scope,data.publicKey,JSON.stringify({selection,pin,basis}),expires,now,now,testing?1:0).run()
  return saved.meta.changes?reply({scope,expires,now}):full()
}
async function manage(ctx,request,reader){
  const {q,now}=ctx
  let data
  try{data=read(await bounded(request.body,24576))}catch{return denied()}
  if(data?.action==='open')return open(ctx,request,reader,data)
  if(!exact(data,'action'))return denied()
  if(data.action==='revoke'){
    // Idempotent. Include expired records in deletion. Never disclose
    // whether a different reader exists.
    await q('DELETE FROM creator_inbox WHERE reader=?',reader).run()
    return done()
  }
  if(!['check','take'].includes(data.action))return denied()
  const slot=Math.floor(now/minute)
  const code=await q(`UPDATE creator_inbox SET pulls=iif(minute=?,pulls+1,1),minute=?
     WHERE reader=? AND expires>? AND (minute<>? OR pulls<10)`,slot,slot,reader,now,slot).run()
  if(!code.meta.changes){
    if(await q('SELECT 1 FROM creator_inbox WHERE reader=? AND expires>?',reader,now).first())
      return fail('Wait a minute before checking again.',429)
    return denied()
  }
  const fields=data.action==='take'?',packet,checksum':''
  const row=await q('SELECT state,scope,opened,updated,started,checking,expires'+fields+
    ' FROM creator_inbox WHERE reader=? AND expires>?',reader,now).first()
  if(!row)return denied()
  return reply({...row,state:returnStages[row.state],now})
}

async function receive(ctx,request,writer){
  const {q,now}=ctx
  const headers=request.headers,stage=headers.get('x-br-stage'),scope=headers.get('x-br-scope')
  const delivery=stage==='deliver'
  if(!['started','checking','deliver'].includes(stage)||!validKey(scope))return denied()
  if(Number(headers.get('content-length'))>(delivery?packetLimit:128))return fail('Use manual upload for larger files.',413)
  // Check an indexed, non-secret key fingerprint before parsing a file.
  // Never consume the holder's attempts for unsigned or altered requests.
  if(!await q('SELECT 1 FROM creator_inbox WHERE writer=? AND scope=? AND expires>? AND retries<12',
    writer,scope,now).first())return denied()
  let raw,data
  try{raw=await bounded(request.body,delivery?packetLimit:128)}
  catch{return fail('Use manual upload for larger files.',413)}
  if(!await signedReceipt(headers.get('x-br-sender'),headers.get('x-br-signature'),
    new URL(request.url).origin,scope,stage,raw))return denied()
  const recorded=await q('UPDATE creator_inbox SET retries=retries+1 WHERE writer=? AND scope=? AND expires>? AND retries<12',
    writer,scope,now).run()
  if(!recorded.meta.changes)return denied()
  try{data=read(raw)}catch{return fail('Return a verified JSON package.',422)}
  if(!delivery&&(!exact(data,'stage')||data.stage!==stage))return denied()
  const row=await q(`SELECT reader,target,public_key,quiet FROM creator_inbox
    WHERE writer=? AND scope=? AND expires>?`,writer,scope,now).first()
  if(!row)return denied()
  const {pin,selection,basis}=JSON.parse(row.target)
  const checksum=delivery?await fingerprint(raw):null
  const reader=row.reader
  const state=()=>q('SELECT state,checksum,expires FROM creator_inbox WHERE reader=? AND expires>?',reader,now).first()
  const previous=await state()
  if(!previous)return denied()
  if(delivery&&previous.state===3)return checksum===previous.checksum?done():conflict()
  let site
  try{site=siteFor(await ctx.atlas(),selection)}catch{return conflict()}
  if(pin!==site.pin||await binding(site,basis)!==scope)return conflict()
  let packet
  if(delivery){
    if(!correctBasis(data?.basis,basis)||data?.pin!==pin||data?.selection?.block!==selection.block||'update' in data)return conflict()
    try{
      if(data.format!==currentFormat||data.play?.autoActivities!==false)throw Error()
      checkPackage(data,site,false)
    }catch{return fail('Run node start.mjs finish and return the checked file.',422)}
    if(!(await capacity(q)).safe)return full()
    packet=await seal(raw,row.public_key,scope)
  }
  for(let tries=0;tries<3;tries++){
    const seq=await sequence(q)
    const current=await state()
    if(!current)return denied()
    // Replies are acknowledgements only. Retries do not extend a lease.
    if(delivery&&current.state===3)return checksum===current.checksum?done():conflict()
    const next=delivery?3:returnStages.indexOf(stage)
    if(current.state===next)return done()
    if(next<current.state||next===2&&current.state!==1)return conflict()
    if(!await available(ctx,site,reader))return conflict()
    // Compare both stage and map revision in the same statement. A completed
    // file releases the short claim. It remains private until the user acts.
    const until=delivery||row.quiet?0:Math.min(now+10*minute,current.expires)
    const result=await q(`UPDATE creator_inbox SET state=?,updated=?,started=CASE WHEN ?=1 THEN ? ELSE started END,
      checking=CASE WHEN ?=2 THEN ? ELSE checking END,active_until=?,packet=?,checksum=? WHERE reader=? AND writer=? AND state=? AND expires>? AND `+whereCurrent,
      next,now,next,now,next,now,until,packet??null,checksum,reader,writer,current.state,now,seq).run()
    if(result.meta.changes)return done()
  }
  return conflict()
}

export async function deliveryApi(ctx,request,writing){
  const url=new URL(request.url),h=request.headers
  if(url.protocol!=='https:'||url.search||request.method!=='POST'||h.get('content-type')!=='application/json'||
    h.has('x-br-edit')||h.has('x-br-rights')||h.has('content-encoding')||
    (writing?(h.has('authorization')||h.has('cookie')||h.has('origin')||h.has('x-visit')||h.has('x-junction')||
      h.has('oai-authenticated-user-id')||h.has('oai-authenticated-user-email')):
      (h.get('origin')!==url.origin||h.get('x-junction')!=='16'||h.has('x-br-stage')||h.has('x-br-scope')||
       h.has('x-br-sender')||h.has('x-br-signature'))))return denied()
  const auth=h.get('authorization')||'',sender=h.get('x-br-sender')||''
  if(writing?sender.length!==88||h.get('x-br-signature')?.length!==88:
     !auth.startsWith('Bearer brr_')||!validKey(auth.slice(11)))return denied()
  const digest=await fingerprint(writing?sender:auth.slice(7))
  try{return await (writing?receive(ctx,request,digest):manage(ctx,request,digest))}
  catch{return fail('Private return unavailable. Keep the file and upload manually.',503)}
}
