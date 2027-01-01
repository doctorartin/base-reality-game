import {bounded} from './scene.js'
import {token} from '../src/play-events.js'
import {validateChunk} from '../src/replay/wire.js'
import {summarize,projection} from '../src/replay/evidence.js'
import {generation,advance,verifyErasure} from './replay-guard.js'

// D1 is shared with saves and creator data. Failure or uncertainty closes
// replay admission only. These limits and write charges match 0008_replays.
const day=86400000,ttl=7*day,windowMs=1800000,slot=300000
const cap=100000000,dbCeiling=350000000,daily=12000,burst=1800
const maxPart=48,maxBytes=512000,compressed=32768,inflated=131072,exitBytes=20480
const encoder=new TextEncoder()
const decode=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
const releaseId=s=>/^[a-f0-9]{64}$/.test(s)?s.slice(0,12):null
const visit=s=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)
const decimal=s=>/^(0|[1-9]\d{0,15})$/.test(s)&&Number.isSafeInteger(+s)
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const fields=(o,list)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k))
const utc=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&
  new Date(s).toISOString().slice(0,10)===s?Date.parse(s):NaN

// Reads always enforce the cutoff, even before this bounded cleanup runs.
// No periodic writes to a clock table, no activity records for maintenance.
export async function replaySweep(db,now=Date.now()){
  try{
    await db.batch([
      db.prepare(`DELETE FROM replay_sessions WHERE cursor IN
        (SELECT cursor FROM replay_sessions WHERE started<=? ORDER BY started,cursor LIMIT 12)`).bind(now-ttl),
      db.prepare(`DELETE FROM replay_permits WHERE code IN
        (SELECT code FROM replay_permits WHERE session IS NULL AND issued<=? ORDER BY issued LIMIT 64)`).bind(now-windowMs)
    ])
    return true
  }catch{return false}
}

export async function databaseBytes(q,meta){
  // Native D1 reports the file allocation. In-memory test databases and
  // other SQLite bindings can expose the same high-water mark via PRAGMAs.
  if(Number.isSafeInteger(meta?.size_after)&&meta.size_after>0)return meta.size_after
  try{
    const page=(await q('PRAGMA page_size').first())?.page_size
    const count=(await q('PRAGMA page_count').first())?.page_count
    if(integer(page,512,4096)&&integer(count,1,1e9))return page*count
  }catch{}
  return null
}

// The migration is schema-only. A new binding with no data can report
// its reserve without creating a row. Never reset charges if data exists.
const empty=`NOT EXISTS(SELECT 1 FROM replay_permits)
  AND NOT EXISTS(SELECT 1 FROM replay_sessions) AND NOT EXISTS(SELECT 1 FROM replay_chunks)`
async function storage({q,now}){
  const {results:[row],meta}=await q(`SELECT used,day,spent,slot,burst,
    (SELECT min(started) FROM replay_sessions) AS oldest,1 AS initialized FROM replay_meter WHERE id=1
    UNION ALL SELECT 262144,0,0,0,0,NULL,0 WHERE NOT EXISTS(SELECT 1 FROM replay_meter) AND ${empty}`).all()
  if(!row)throw Error('Missing replay meter')
  return {initialized:!!row.initialized,used:row.used,cap,dbBytes:await databaseBytes(q,meta),dbCeiling,days:7,
    spent:row.day<Math.floor(now/day)?0:row.spent,daily,
    recent:row.slot<Math.floor(now/slot)?0:row.burst,burst,oldest:row.oldest}
}

// Preflight only after authentication and full validation. Recheck inside
// the serialized mutation. No retries can overrun the meter's CHECKs.
const fits=`EXISTS (SELECT 1 FROM replay_meter WHERE id=1 AND used+?<=100000000
  AND (day<? OR spent+?<=12000) AND (slot<? OR burst+?<=1800))`
const budget=(now,bytes,cost)=>[bytes,Math.floor(now/day),cost,Math.floor(now/slot),cost]
async function room(ctx,bytes,cost,guard,...args){
  const {now,q,db}=ctx
  let m=await storage(ctx)
  if(m.oldest!==null&&m.oldest<=now-ttl){
    await replaySweep(db,now)
    m=await storage(ctx)
  }
  if(!m.dbBytes||m.dbBytes+bytes>dbCeiling)return {status:503}
  if(m.spent+cost>daily||m.recent+cost>burst)return {status:429}
  // Serialized with the first permit, including a refusal arriving first.
  // A competing initialization is harmless. A failed grant rolls back both.
  if(!m.initialized)return {trim:[q(`INSERT OR IGNORE INTO replay_meter(id,used,day,spent,slot,burst)
    SELECT 1,262144,0,0,0,0 WHERE ${empty}`)]}
  if(m.used+bytes<=cap)return {trim:[]}
  if(!guard)return {status:429}
  // The smallest retired row releases 24 KiB and the largest new charge
  // is 40 KiB. Evict inside the same transaction as the write. A duplicate,
  // revoked grant, exhausted write budget or abort cannot purge a bystander.
  const trim=Array.from({length:2},()=>q(`DELETE FROM replay_sessions WHERE cursor=(
    SELECT cursor FROM replay_sessions ORDER BY started,cursor LIMIT 1)
    AND (SELECT used FROM replay_meter WHERE id=1)+?>? AND ${fits} AND ${guard}`,
    bytes,cap,...budget(now,0,cost),...args))
  return {trim,evict:true}
}

const uncompress=async bytes=>decode(await bounded(new Blob([bytes]).stream()
  .pipeThrough(new DecompressionStream('gzip')),inflated))
const gzip=text=>bounded(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip')),compressed)
async function unpack(request){
  // A last, smaller keepalive can leave the page before CompressionStream
  // finishes. It follows exactly the same allowlist and storage path.
  let c
  if(request.headers.get('x-br-flush')==='1')c=decode(await bounded(request.body,exitBytes))
  else{
    const bytes=await bounded(request.body,compressed)
    // Check the declared size cheaply, then bound the actual stream too.
    if(bytes.length<18||new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
      .getUint32(bytes.length-4,true)>inflated)return
    c=await uncompress(bytes)
  }
  if(!fields(c,['v','start','end','frames','events','lost'])||c.v!==1||
    !integer(c.start,0,windowMs)||!integer(c.end,c.start,windowMs)||
    !integer(c.lost,0,1e6)||!Array.isArray(c.frames)||!Array.isArray(c.events)||
    !validateChunk(c))return
  return c
}

async function read(request,ctx){
  const {admin,now,url,id,json,bad,q,rows,source,db}=ctx
  if(!admin)return bad('Owner access required.',403)
  if(request.method!=='GET'||url.pathname!=='/api/replay')return bad('Read only.',405)
  // The dashboard can discard its whole snapshot if *any* grant was
  // removed, even while viewing a different session. No raw guard value,
  // receipt, per-player identifier or extra endpoint is needed.
  const revision=stamp=>ctx.digest('replay-access-v1:'+stamp)
  const arg=k=>url.searchParams.get(k),cut=now-ttl
  if(arg('mode')==='chunks'){
    const after=arg('after')??'0'
    if(!token(id)||!decimal(after)||+after>maxPart)return bad('Invalid session.')
    // Limit uncompressed bytes as well as D1 response size. Recheck the
    // live grant after decompression, including for the empty last page.
    const data=await rows(`SELECT c.part,c.data,(SELECT generation FROM replay_guard WHERE id=1) AS stamp FROM replay_chunks c
      JOIN replay_sessions s ON s.id=c.session JOIN replay_permits p ON p.session=s.id
      WHERE c.session=? AND c.part>? AND s.started>? ORDER BY c.part LIMIT 4`,id,+after,cut)
    const chunks=[]
    for(const row of data){
      const chunk=await uncompress(new Uint8Array(row.data))
      if(!validateChunk(chunk))return bad('Replay segment unavailable.',503)
      chunks.push({...chunk,part:row.part})
    }
    const live=await q(`SELECT s.release,s.part,s.started,(SELECT generation FROM replay_guard WHERE id=1) AS stamp FROM replay_sessions s
      JOIN replay_permits p ON p.session=s.id WHERE s.id=? AND s.started>?`,id,cut).first()
    if(!live)return bad('Session unavailable.',404)
    const stamp=await generation(ctx)
    if(live.stamp!==stamp||data.some(d=>d.stamp!==stamp)||live.started<=Date.now()-ttl)
      return bad('Session unavailable.',404)
    const last=chunks.at(-1)?.part
    return json({id,release:live.release,chunks,after:last&&last<live.part?last:null,access:await revision(stamp)})
  }
  if(arg('mode')!=='sessions')return bad('Unknown report.',404)
  const ownerTests=arg('audience')==='builder_test'
  const before=arg('before')??String(Number.MAX_SAFE_INTEGER),release=arg('release')||''
  const from=arg('from')?Math.max(cut+1,utc(arg('from'))):cut+1
  const to=arg('to')?Math.min(now+1,utc(arg('to'))+day):now+1
  if(!decimal(before)||!+before||release&&!/^[a-f0-9]{12}$/.test(release)||
    !Number.isFinite(from+to))return bad('Invalid report filter.')
  if(!arg('before'))await replaySweep(db,now)
  // Journey rows have no release. Do not present a release-specific rate
  // or imply that every recorded journey was offered optional sharing.
  const coverage=arg('before')?undefined:ownerTests?{from,to,ownerTests:true}:{from,to,allReleases:true,...await q(`SELECT count(*) runs,
    count(CASE WHEN platform='mobile' THEN 1 END) mobile,
    count(CASE WHEN platform='desktop' THEN 1 END) desktop
    FROM journey_runs WHERE started>=? AND started<?`,from,to).first()}
  const meter=await storage(ctx)
  // Read the current grants last so that earlier slow report queries
  // cannot leave a revoked summary waiting to be sent.
  const sessions=await rows(`SELECT s.cursor,s.id,s.v,s.release,s.platform,s.city,s.source,
    (SELECT generation FROM replay_guard WHERE id=1) AS stamp,
    prev.id AS prior,CASE WHEN prev.id IS NOT NULL THEN s.via END AS via,
    j.campaign,j.creative,s.started,s.updated,s.part,s.start,s.end,s.bytes,s.lost,s.frames,s.events,s.summary,
    json_extract(j.progress,'$.active') AS active,json_extract(j.progress,'$.fpsSamples') AS fpsSamples,
    json_extract(j.progress,'$.fpsSum') AS fpsSum,json_extract(j.progress,'$.slow') AS slow
    FROM replay_sessions s JOIN replay_permits p ON p.session=s.id
    ${ownerTests?'LEFT ':''}JOIN journey_runs j ON j.id=s.id LEFT JOIN replay_sessions prev ON prev.id=s.prior AND prev.started>=?
    WHERE s.started>=? AND s.started<? AND s.cursor<?
    AND ${ownerTests?"j.id IS NULL AND s.source='owner_qa'":"s.source<>'owner_qa'"}
    AND (?='' OR s.release=?) ORDER BY s.cursor DESC LIMIT 51`,from,from,to,+before,release,release)
  const next=sessions.length>50?sessions[49].cursor:null
  if(next)sessions.pop()
  let access
  if(sessions.length){
    const stamp=await generation(ctx)
    access=await revision(stamp)
    const expired=Date.now()-ttl
    for(const s of sessions){
      if(s.stamp!==stamp||s.started<=expired)return bad('Refresh the report.',503)
      delete s.stamp
      s.expires=s.started+ttl
      s.summary=JSON.parse(s.summary)
    }
  }
  return json({sessions,before:next,now,release:releaseId(source),coverage,storage:meter,access})
}

// A test gets no journey, visitor row, marketing attribution or builder
// counter. Separate the IDs too, so no handoff can cross those streams.
async function replayId(ctx,run){
  if(!ctx.visitor||!visit(ctx.device))return null
  const prefix=ctx.ownerTest?'owner-builder-test:':'session:'
  return (await ctx.digest(prefix+ctx.visitor+':'+run)).slice(0,32)
}
async function control(ctx,op,run,key,previous,via){
  const {visitor,device,digest,q,now,json,bad,batch,source}=ctx
  const id=await replayId(ctx,run)
  const code=await digest('replay-page-1:'+run),proof=await digest('replay-proof-1:'+run+':'+key)
  const current=await q(`SELECT p.session,p.proof,s.release,s.started,
    EXISTS(SELECT 1 FROM replay_meter WHERE id=1) AS metered FROM replay_permits p
    LEFT JOIN replay_sessions s ON s.id=p.session WHERE p.code=?`,code).first()
  if(op==='delete'){
    // Deletion survives an exclusion preference, browser ID change or a
    // new release. Never report a successful erasure for a wrong receipt.
    if(current?.session===null){
      await verifyErasure(ctx)
      return json({ok:true})
    }
    if(current&&current.proof!==proof)return bad('Invalid deletion receipt.',403)
    const statements=[]
    if(!current&&id){
      // Revoke may overtake a pending allow. Only a real, recent journey
      // may create a refusal. Never evict another recording to create one.
      const row=await q('SELECT 1 FROM journey_runs WHERE id=? AND started>?',id,now-windowMs).first()
      if(row){
        const {status,trim}=await room(ctx,8192,20)
        if(status)return bad('Retry deletion.',status)
        statements.push(...trim,q(`INSERT INTO replay_permits(code,issued)
          SELECT ?,? WHERE ${fits} ON CONFLICT(code) DO NOTHING`,code,now,...budget(now,8192,20)))
      }
    }
    if(!current&&!statements.length)return json({ok:true})
    const expected=await generation(ctx,true)
    statements.push(q(`DELETE FROM replay_sessions WHERE id=(
      SELECT session FROM replay_permits WHERE code=? AND proof=?)`,code,proof))
    statements.push(advance(ctx,expected))
    await batch(statements)
    await verifyErasure(ctx)
    if(!current){
      const result=await q('SELECT session FROM replay_permits WHERE code=?',code).first()
      if(!result)return bad('Retry deletion.',429)
      if(result.session!==null)return bad('Invalid deletion receipt.',403)
    }
    return json({ok:true})
  }
  const release=releaseId(source)
  if(!id)return bad('Invalid visit.',403)
  if(!release)return bad('Replay unavailable.',503)
  if(current){
    if(current.session!==id||current.proof!==proof||current.release!==release||
      current.started<=now-windowMs)return bad('Sharing unavailable for this page.',403)
    if(!current.metered)return bad('Replay unavailable.',503)
    await generation(ctx)
    return json({ok:true,release})
  }
  // Only an authenticated, explicitly opted-in owner test can use this
  // single virtual row. It still goes through every permit and quota gate.
  const origin=ctx.ownerTest?"(SELECT ? AS id,? AS started,? AS platform,'world' AS city,'owner_qa' AS source)":'journey_runs'
  const params=ctx.ownerTest?[id,now,ctx.ownerTest]:[]
  const journey=await q(`SELECT started FROM ${origin} WHERE id=?`,...params,id).first()
  if(!journey)return bad('Journey not ready.',409)
  if(journey.started<=now-windowMs||journey.started>now)return bad('Sharing unavailable for this page.',403)
  const {status,trim,evict}=await room(ctx,32768,20,`NOT EXISTS(SELECT 1 FROM replay_permits WHERE code=?)
    AND EXISTS(SELECT 1 FROM ${origin} WHERE id=? AND started>?)`,code,...params,id,now-windowMs)
  if(status)return bad('Replay budget unavailable.',status)
  const expected=await generation(ctx,true)
  // A player can request deletion after early eviction. Keep the evicted
  // data inaccessible across restores even once the refusal marker expires.
  if(evict)trim.push(advance(ctx,expected))
  // Re-derive the *other page's* ephemeral journey ID with this same
  // browser's existing salt. Never accept an arbitrary owner-visible ID.
  // A missing, revoked, competing or older page just means no link.
  const prior=previous?await replayId(ctx,previous):null
  await batch([...trim,
    q(`INSERT INTO replay_permits(code,issued,session,proof)
      SELECT ?,?,?,? FROM ${origin} WHERE id=? AND started>? AND ${fits}
      ON CONFLICT(code) DO NOTHING`,code,now,id,proof,...params,id,now-windowMs,...budget(now,32768,20)),
    q(`INSERT INTO replay_sessions(id,v,release,platform,city,source,started,updated,prior,via)
      SELECT j.id,1,?,j.platform,j.city,j.source,j.started,?,prev.id,CASE WHEN prev.id IS NOT NULL THEN ? END
      FROM ${origin} j JOIN replay_permits p ON p.session=j.id
      LEFT JOIN replay_sessions prev ON prev.id=? AND prev.v=1 AND prev.release=? AND prev.started>?
        AND prev.started<=j.started AND prev.id<>j.id
        AND NOT EXISTS(SELECT 1 FROM replay_sessions next WHERE next.prior=prev.id)
      WHERE j.id=? AND p.code=? AND p.proof=?
      ON CONFLICT(id) DO NOTHING`,release,now,via??null,...params,prior,release,now-windowMs,id,code,proof)
  ])
  if(evict)await verifyErasure(ctx)
  const saved=await q(`SELECT s.release FROM replay_sessions s JOIN replay_permits p ON s.id=p.session
    WHERE s.id=? AND p.code=? AND p.proof=?`,id,code,proof).first()
  if(!saved||saved.release!==release)return bad('Replay unavailable.',429)
  return json({ok:true,release})
}

async function append(request,ctx){
  const {q,batch,digest,now,bad,json,source,visitor,device}=ctx,h=request.headers
  const run=h.get('x-br-run'),key=h.get('x-br-key'),index=h.get('x-br-part'),release=releaseId(source)
  if(!release||h.get('x-br-release')!==release||!visitor||!visit(device)||!token(run)||!token(key))
    return bad('Missing current replay grant.',403)
  if(!decimal(index)||!integer(+index,1,maxPart))return bad('Invalid part.')
  const id=await replayId(ctx,run),part=+index
  const proof=await digest('replay-proof-1:'+run+':'+key)
  const prior=await q(`SELECT s.part,s.bytes,s.end,s.summary FROM replay_sessions s
    JOIN replay_permits p ON p.session=s.id WHERE s.id=? AND p.proof=?
    AND s.v=1 AND s.release=? AND s.started>?`,id,proof,release,now-windowMs).first()
  if(!prior)return bad('Missing current replay grant.',403)
  if(part>prior.part+1)return bad('Unexpected part.',409)
  const expected=await generation(ctx)
  let c
  try{c=await unpack(request)}catch{}
  if(!c)return bad('Invalid replay segment.')
  // Never persist an untrusted stream. Only encode schema-checked values.
  const text=JSON.stringify(c),fingerprint=await digest(text)
  const duplicate=async()=>!!await q(`SELECT 1 FROM replay_chunks WHERE session=? AND part=?
    AND fingerprint=?`,id,part,fingerprint).first()
  if(part<=prior.part)return await duplicate()?json({ok:true,part}):bad('Part already used.',409)
  if(c.start<prior.end)return bad('Out-of-order samples.',409)
  let data,summary,short
  try{
    const evidence=summarize(prior.part?JSON.parse(prior.summary):null,c)
    short=projection(evidence)
    summary=JSON.stringify(evidence)
    data=await gzip(text)
  }catch{return bad('Invalid replay segment.')}
  if(!summary||encoder.encode(summary).length>8192)return bad('Invalid summary.')
  if(prior.bytes+data.length>maxBytes)return bad('Replay full.',429)
  const bytes=8192+Math.ceil(data.length/4096)*4096
  const {status,trim,evict}=await room(ctx,bytes,6,`EXISTS(SELECT 1 FROM replay_sessions s
    JOIN replay_permits p ON p.session=s.id WHERE s.id=? AND s.part=? AND p.proof=?)`,id,part-1,proof)
  if(status)return bad('Replay budget unavailable.',status)
  if(evict)trim.push(advance(ctx,expected))
  // Immutable insert and monotone summary advance share one D1 transaction.
  // The guarded INSERT rechecks the current grant and budget after the
  // expensive work. A racing duplicate cannot advance the counters twice.
  const result=await batch([...trim,
    q(`INSERT INTO replay_chunks(session,part,fingerprint,data)
      SELECT s.id,?,?,? FROM replay_sessions s JOIN replay_permits p ON p.session=s.id
      WHERE s.id=? AND p.proof=? AND s.v=1 AND s.release=? AND s.started>?
      AND s.part=? AND s.bytes+?<=512000 AND ${fits}`,
      part,fingerprint,data.slice().buffer,id,proof,release,now-windowMs,part-1,data.length,...budget(now,bytes,6)),
    q(`UPDATE replay_sessions SET part=?,updated=max(updated,?),start=CASE WHEN part=0 THEN ? ELSE start END,
      end=?,bytes=bytes+?,lost=lost+?,frames=frames+?,events=events+?,stages=?,outline=?,summary=?,reserved=reserved+?
      WHERE id=? AND part=? AND EXISTS(SELECT 1 FROM replay_chunks
        WHERE session=? AND part=? AND fingerprint=?)`,part,now,c.start,c.end,data.length,c.lost,
      c.frames.length,c.events.length,short.stages,short.outline,summary,bytes,id,part-1,id,part,fingerprint)
  ])
  if(evict)await verifyErasure(ctx)
  if(!result.at(-1)?.meta?.changes&&!await duplicate())return bad('Replay not accepted.',409)
  return json({ok:true,part})
}

// api.js sends only versioned, opt-in journey POSTs and owner replay reads
// here. The legacy journey and feedback paths retain their own contracts.
export async function replayApi(request,ctx){
  const {write,admin,testing,url,bad,json}=ctx,h=request.headers
  try{
    if(!write)return await read(request,ctx)
    if(request.method!=='POST'||url.pathname!=='/api/journey'||url.search||
      h.get('origin')!==url.origin||h.get('x-junction')!=='16'||h.get('x-br-replay')!=='1')
      return bad('Open the game to submit.',403)
    const type=h.get('content-type'),binary=type==='application/octet-stream'
    const length=h.get('content-length'),flush=h.get('x-br-flush')
    if(flush!==null&&(!binary||flush!=='1')||h.has('content-encoding')||
      length!==null&&(!decimal(length)||!integer(+length,1,flush?exitBytes:binary?compressed:512)))
      return bad('Invalid replay request.')
    const channel=h.get('x-br-owner-replay')
    if(channel!==null){
      if(!admin||!testing||h.get('x-br-test')!=='1'||!['mobile','desktop','unknown'].includes(channel))
        return bad('Owner test access required.',403)
      ctx={...ctx,ownerTest:channel}
    }
    const excluded=(admin||testing)&&!ctx.ownerTest||h.get('dnt')==='1'||h.get('sec-gpc')==='1'
    if(binary)return excluded?json({ok:true,excluded:true}):await append(request,ctx)
    if(!/^application\/json(?:;|$)/i.test(type||'')||
      ['x-br-run','x-br-key','x-br-part','x-br-release'].some(k=>h.has(k)))return bad('Invalid replay request.')
    let data
    try{data=decode(await bounded(request.body,512))}catch{}
    const basic=['op','run','key','v']
    const builder=fields(data,[...basic,'previous','via'])&&data.op==='allow'&&token(data.previous)&&
      data.previous!==data.run&&['preview','signin','saved'].includes(data.via)
    if(!builder&&!fields(data,basic)||!['allow','delete'].includes(data.op)||
       data.v!==1||!token(data.run)||!token(data.key))return bad('Invalid replay request.')
    if(excluded&&data.op!=='delete')return json({ok:true,excluded:true})
    return await control(ctx,data.op,data.run,data.key,data.previous,data.via)
  }catch{
    // D1 may be unprovisioned, out of quota or temporarily unavailable.
    // Never log request bodies, tokens, exceptions or underlying SQL.
    return bad('Replay temporarily unavailable.',503)
  }
}
