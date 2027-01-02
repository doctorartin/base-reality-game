// Optional, encrypted-at-rest drop box. Never call publication, ownership,
// campaign, analytics or account handlers here. A sender can write one exact
// new area. It cannot retrieve anything, inspect status or grant other rights.
import {bounded} from './scene.js'
import {sequence,guardGeography} from './geography.js'
import {databaseBytes} from './replays.js'
import {recentWindow,activityCell,cellPoint} from '../src/creator/build-activity.js'
import {siteFor,intersectsPlace} from '../src/creator/site.js'
import {checkPackage,currentFormat} from '../src/creator/contract.js'
import {buildUrl,fileStamp,gameOrigin,makeNavigation,validNavigation,returnBinding,validReport,reportLimit,reportInterval,
  correctBasis,fingerprint,returnArea,recipient,seal,signedReceipt,returnDuration,packetLimit,returnStages} from '../src/creator/delivery-protocol.js'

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
  const {meta,results:[{n}]}=await q('SELECT count(*) n FROM creator_inbox WHERE state<3 OR packet IS NOT NULL').all()
  const bytes=await databaseBytes(q,meta)
  return {n,safe:bytes>0&&bytes<admission}
}
async function available(ctx,site){
  const live=await ctx.snapshots()
  if(live.some(p=>intersectsPlace(site,p)))return false
  return !await guardGeography({...ctx,account:null},await ctx.atlas(),site,live,{claim:true})
}
// Read only the coarse integer cells. Separate from map_revision, which
// controls conflict checks and world streaming. No tokens, timestamps,
// report values, names, counts or geometry in a public result.
export async function activityCells({rows,now}){
  const list=await rows(`SELECT DISTINCT json_extract(target,'$.signal[0]') AS x,
      json_extract(target,'$.signal[1]') AS y FROM creator_inbox
    WHERE quiet=0 AND silenced=0 AND state IN (1,2) AND started IS NOT NULL
      AND updated>? AND expires>? AND json_type(target,'$.signal')='array'
    ORDER BY y,x LIMIT 24`,now-recentWindow,now)
  return list.map(({x,y})=>[x,y]).filter(cellPoint)
}
async function open(ctx,request,reader,data){
  const {q,now,assets,testing,visitor}=ctx
  // Disabled issuance never prevents collection, revocation or manual
  // uploads. QA uses the same limits and can neither reserve nor publish.
  if(!ctx.returnsOn&&!testing)return denied()
  const fields='action basis pin publicKey selection writer navigation reporting'
  const requested=exact(data,fields+' signal')&&data.signal===true&&data.reporting===true
  const v2=requested||exact(data,fields)
  if(!(v2?validNavigation(data.navigation)&&typeof data.reporting==='boolean':
    exact(data,'action basis pin publicKey selection writer'))||!validKey(data.writer)||data.writer===reader||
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
    if(!returnArea(site)||site.pin!==data.pin)return conflict()
    await recipient(data.publicKey)
  }catch{return denied()}
  if(!await available(ctx,site))return conflict()
  const {selection,pin,basis,navigation,reporting}=data
  if(v2&&navigation!==await makeNavigation([site],basis,null,null,navigation.slice(0,32)))return conflict()
  const target={selection,pin,basis,...(v2?{navigation,reporting,origin:gameOrigin(new URL(request.url).origin)}:{})}
  // Legacy passes and owner checks stay private. Neither the sender nor
  // the player can choose an arbitrary marker coordinate or enable it later.
  if(requested&&!testing&&ctx.returnsOn){
    const cell=activityCell(site.mark)
    if(cell)target.signal=cell
  }
  const scope=await returnBinding(site,basis,target)
  const expires=now+returnDuration(site,v2)
  const saved=await q(`INSERT OR IGNORE INTO creator_inbox
    (reader,writer,scope,public_key,target,expires,opened,updated,quiet)
    SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM creator_inbox WHERE state<3 OR packet IS NOT NULL)<24`,
    reader,data.writer,scope,data.publicKey,JSON.stringify(target),expires,now,now,testing?1:0).run()
  return saved.meta.changes?reply({scope,expires,now,...(target.signal?{signal:true}:{})}):full()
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
  if(data.action==='hide'){
    const changed=await q("UPDATE creator_inbox SET target=json_remove(target,'$.signal') WHERE reader=? AND expires>?",
      reader,now).run()
    return changed.meta.changes?done():denied()
  }
  if(data.action==='silence'){
    // Disable further reports immediately, including requests already in flight.
    const muted=await q('UPDATE creator_inbox SET silenced=1,report=NULL WHERE reader=? AND expires>? AND state<3',
      reader,now).run()
    return muted.meta.changes?done():denied()
  }
  if(data.action==='collected'){
    // Only the reader can acknowledge a durable local commit. Keep a small
    // checksum receipt until expiry for an identical retry after a lost reply.
    const collected=await q('UPDATE creator_inbox SET packet=NULL,report=NULL,silenced=1 WHERE reader=? AND state=3 AND expires>?',
      reader,now).run()
    return collected.meta.changes?done():denied()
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
  const row=await q("SELECT state,scope,opened,updated,started,checking,expires,report,silenced,json_type(target,'$.signal') IS 'array' AS signal"+fields+
    ' FROM creator_inbox WHERE reader=? AND expires>?',reader,now).first()
  if(!row)return denied()
  return reply({...row,report:row.report?JSON.parse(row.report):null,state:returnStages[row.state],now})
}

async function report(ctx,row,writer,scope,data){
  const {q,now}=ctx
  if(!validReport(data))return fail('Invalid progress report.',422)
  const previous=row.report?JSON.parse(row.report):null
  const {at,elapsedSeconds,minutes,phase,percent,confidence}=data
  if(row.state===3||at<Math.max(row.opened-30000,now-5*minute)||at>now+30000||
     elapsedSeconds*1000>now-row.opened+minute)return conflict()
  const body=JSON.stringify({stage:'progress',phase,percent,minutes,elapsedSeconds,at,confidence})
  if(body===row.report)return done()
  if(previous&&(at<=previous.at||elapsedSeconds<previous.elapsedSeconds))return conflict()
  if(row.reports>=reportLimit||previous&&now-row.updated<reportInterval)return full()
  // Estimates can be revised after testing. Neither 100% nor a phase change
  // is a substitute for actually validating and storing an encrypted file.
  const checking=['validating','delivering'].includes(phase)
  const result=await q(`UPDATE creator_inbox SET updated=?,started=COALESCE(started,?),
      checking=COALESCE(checking,?),state=max(state,?),report=?,reports=reports+1
    WHERE reader=? AND writer=? AND scope=? AND expires>? AND state<3 AND reports=? AND silenced=0`,
    now,now,checking?now:null,checking?2:1,body,row.reader,writer,scope,now,row.reports).run()
  return result.meta.changes?done():conflict()
}

async function receive(ctx,request,writer){
  const {q,now}=ctx
  const headers=request.headers,stage=headers.get('x-br-stage'),scope=headers.get('x-br-scope')
  const delivery=stage==='deliver',reporting=stage==='progress'
  if(!['started','checking','progress','deliver'].includes(stage)||!validKey(scope))return denied()
  const maxBytes=delivery?packetLimit:reporting?256:128
  if(Number(headers.get('content-length'))>maxBytes)return fail('Use manual upload for larger files.',413)
  // Check an indexed, non-secret key fingerprint before parsing a file.
  // Never consume the holder's attempts for unsigned or altered requests.
  const row=await q(`SELECT reader,target,public_key,silenced,report,reports,state,updated,opened,started FROM creator_inbox
    WHERE writer=? AND scope=? AND expires>? AND retries<12`,writer,scope,now).first()
  if(!row)return denied()
  const target=JSON.parse(row.target)
  const {pin,selection,basis,navigation}=target
  const origin=gameOrigin(new URL(request.url).origin)
  if(navigation&&origin!==target.origin)return denied()
  if(!delivery&&(row.silenced||navigation&&!target.reporting||reporting&&!navigation))return denied()
  let raw,data
  try{raw=await bounded(request.body,maxBytes)}
  catch{return fail('Use manual upload for larger files.',413)}
  if(!await signedReceipt(headers.get('x-br-sender'),headers.get('x-br-signature'),
    new URL(request.url).origin,scope,stage,raw))return denied()
  // New senders pair their final percentage with delivery. A second proof
  // binds it to the exact bytes without changing a legacy file or receipt.
  // It can only commit with accepted storage, never as a standalone report.
  const completion=headers.get('x-br-completion')
  if(completion!==null&&(!delivery||!target.reporting||!/^100\.[A-Za-z0-9+/]{86}==$/.test(completion)||
    !await signedReceipt(headers.get('x-br-sender'),completion.slice(4),new URL(request.url).origin,scope,'complete-100',raw)))return denied()
  if(reporting){
    try{data=read(raw)}catch{return fail('Invalid progress report.',422)}
    return report(ctx,row,writer,scope,data)
  }
  const recorded=await q('UPDATE creator_inbox SET retries=retries+1 WHERE writer=? AND scope=? AND expires>? AND retries<12',
    writer,scope,now).run()
  if(!recorded.meta.changes)return denied()
  try{data=read(raw)}catch{return fail('Return a verified JSON package.',422)}
  if(!delivery&&(!exact(data,'stage')||data.stage!==stage))return denied()
  const checksum=delivery?await fingerprint(raw):null
  const receipt=async()=>!navigation||!delivery?done():reply({ok:true,version:2,status:'accepted',checksum,
    previewUrl:buildUrl(origin,navigation,await fileStamp(navigation,checksum)),homeUrl:origin+'/',
    requiresOriginalBrowser:true,published:false})
  const reader=row.reader
  const state=()=>q('SELECT state,checksum,expires FROM creator_inbox WHERE reader=? AND expires>?',reader,now).first()
  const previous=await state()
  if(!previous)return denied()
  if(delivery&&previous.state===3)return checksum===previous.checksum?receipt():conflict()
  let site
  try{site=siteFor(await ctx.atlas(),selection)}catch{return conflict()}
  if(pin!==site.pin||await returnBinding(site,basis,target)!==scope)return conflict()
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
  // Elapsed here is the observed interval from the first signed event.
  // Without a start there is no timing observation. Never fabricate one.
  const terminal=completion&&row.started&&!row.silenced?JSON.stringify({
    stage:'progress',phase:'delivering',percent:100,minutes:0,confidence:'high',at:now,
    elapsedSeconds:Math.max(0,Math.min(86400,Math.floor((now-row.started)/1000)))
  }):null
  for(let tries=0;tries<3;tries++){
    const seq=await sequence(q)
    const current=await state()
    if(!current)return denied()
    // Replies are acknowledgements only. Retries do not extend a lease.
    if(delivery&&current.state===3)return checksum===current.checksum?receipt():conflict()
    const next=delivery?3:returnStages.indexOf(stage)
    if(current.state===next)return done()
    if(next<current.state||next===2&&current.state!==1)return conflict()
    if(!await available(ctx,site))return conflict()
    // Neither delivery nor signed progress can reserve or publish a footprint.
    // Recheck the map fence atomically against independent public changes.
    const result=await q(`UPDATE creator_inbox SET state=?,updated=?,started=CASE WHEN ?=1 THEN ? ELSE started END,
      checking=CASE WHEN ?=2 THEN ? ELSE checking END,active_until=0,packet=?,checksum=?,
      report=CASE WHEN silenced=0 THEN COALESCE(?,report) ELSE NULL END
      WHERE reader=? AND writer=? AND state=? AND expires>? AND (?=3 OR silenced=0) AND `+whereCurrent,
      next,now,next,now,next,now,packet??null,checksum,terminal,reader,writer,current.state,now,next,seq).run()
    if(result.meta.changes)return receipt()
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
