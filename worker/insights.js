import {privateBuildText} from '../src/creator/feedback-privacy.js'
import {bounded} from './scene.js'
import {excluded} from '../src/moment-catalog.js'
import {places} from '../src/play-places.js'
import {campaign,schema,limits,token,age,decode,platforms,cities,campaigns,tag,statuses,validProgress,categories,entries} from '../src/play-events.js'
const day=86400000
const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x)
const fields=(x,list)=>isObject(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k))
const keys='schema run part cleared detail platform city source campaign creative previous elapsed status progress events'.split(' ')
const part=n=>Number.isSafeInteger(n)&&n>=0&&n<=limits.parts
export function validPacket(p){
  if(!fields(p,keys)||p.schema!==schema||!token(p.run)||!p.part||!part(p.part)||!part(p.cleared)||p.cleared>=p.part||
    typeof p.detail!=='boolean'||typeof p.previous!=='boolean'||!platforms(p.platform)||!cities(p.city)||
    !campaigns(p.source)||!tag(p.campaign)||!tag(p.creative)||!age(p.elapsed)||!statuses(p.status)||
    !validProgress(p.progress)||!Array.isArray(p.events)||p.events.length>(p.detail?limits.rows:0)||
    (!p.detail&&p.progress.places.length)||p.progress.places.some(k=>typeof k!=='string'||!Object.hasOwn(places,k))||
    Object.values(p.progress.kits).some(t=>t>p.elapsed)||Object.values(p.progress.marks).some(t=>t>p.elapsed))return false
  let n=0,t=0
  for(const row of p.events){
    const e=decode(row)
    if(!e||e.n<=n||e.t<t||e.t>p.elapsed)return false
    n=e.n;t=e.t
  }
  return true
}
const utc=s=>/^\d{4}-\d\d-\d\d$/.test(s)?Date.parse(s+'T00:00:00Z'):NaN
export async function insightsApi(request,{admin,visitor,device,now,url,path,write,id,q,rows,digest,batch,json,bad,testing}){
  const start=now-30*day,inbox=now-90*day
  // Bound maintenance work. Expired records are immediately excluded from
  // every read, including direct packet requests, even on quiet days.
  const prune=()=>[
    q('DELETE FROM campaign_landings WHERE hour<?',start),
    q('DELETE FROM journey_invites WHERE link IN (SELECT link FROM journey_invites WHERE created<? LIMIT 128)',start),
    q('DELETE FROM journey_runs WHERE id IN (SELECT id FROM journey_runs WHERE started<? LIMIT 12)',start),
    q('DELETE FROM feedback_inbox WHERE rowid IN (SELECT rowid FROM feedback_inbox WHERE created<? LIMIT 64)',inbox)]
  if(!write){
    if(!admin)return bad('Owner access required.',403)
    const arg=k=>url.searchParams.get(k)||''
    if(path==='replay'){
      const after=Number(arg('after'))
      if(!token(id)||!part(after))return bad('Invalid session')
      const run=await q("SELECT cleared FROM journey_runs WHERE id=? AND player<>'' AND started>=?",id,start).first()
      if(!run)return bad('Session unavailable',404)
      // Recheck the consent boundary in the read, in case a player just opted out.
      const packets=await rows(`SELECT p.part,p.data FROM journey_packets p JOIN journey_runs r ON r.id=p.session
        WHERE p.session=? AND p.part>? AND p.part>r.cleared AND r.player<>'' AND r.started>=? ORDER BY p.part LIMIT 20`,id,after,start)
      const events=packets.flatMap(p=>JSON.parse(p.data).map(decode))
      return json({events,after:packets.length===20?packets.at(-1).part:null})
    }
    if(!['feedback','insights'].includes(path))return bad('Unknown report',404)
    const before=Number(arg('before')||Number.MAX_SAFE_INTEGER)
    if(!Number.isSafeInteger(before)||before<1)return bad('Invalid page')
    if(!arg('before'))await batch(prune())
    if(path==='feedback'){
      const messages=await rows(`SELECT rowid AS cursor,created,CASE WHEN builder_kind IS NULL THEN source ELSE 'builder-help' END source,
        COALESCE(builder_kind,category) category,body FROM feedback_inbox WHERE created>=? AND rowid<? ORDER BY rowid DESC LIMIT 50`,inbox,before)
      return json({messages,before:messages.length===50?messages.at(-1).cursor:null})
    }
    const from=arg('from')?Math.max(start,utc(arg('from'))):start,to=arg('to')?utc(arg('to'))+day:now+1
    if(!Number.isFinite(from+to))return bad('Invalid date')
    const runs=await rows(`SELECT rowid AS cursor,id,player,started,updated,platform,city,source,campaign,creative,previous,
      elapsed,status,progress FROM journey_runs WHERE started>=? AND started<? AND rowid<? ORDER BY rowid DESC LIMIT 200`,from,to,before)
    for(const run of runs)run.progress=JSON.parse(run.progress)
    const referred=arg('before')?undefined:await inviteResults(rows,from,to)
    const invites=referred?.filter(r=>r.placement!=='all')
    const reach=referred?.filter(r=>r.placement==='all')
    const landings=arg('before')?undefined:await rows(`SELECT source,campaign,creative,sum(hits) AS hits
      FROM campaign_landings WHERE hour>=? AND hour<? GROUP BY source,campaign,creative ORDER BY hits DESC`,from,to)
    return json({runs,before:runs.length===200?runs.at(-1).cursor:null,now,invites,reach,landings,places:arg('before')?undefined:places})
  }
  if(!['journey','feedback'].includes(path))return bad('Read only',405)
  // Never fall back to a signed-in identity. Guest and signed-in traffic
  // use the same path. X-Junction and the origin were checked in api.js.
  if(!visitor||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(device)||url.search||
    !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return bad('Invalid submission')
  let payload
  try{
    const bytes=await bounded(request.body,path==='feedback'?8192:limits.bytes)
    payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  }catch{return bad('Invalid submission')}
  if(path==='feedback'){
    const builder=payload?.source==='builder-help'
    if(!fields(payload,['id','category','source','text'])||!(categories(payload.category)||builder&&payload.category==='bug')||
       !(builder||entries(payload.source))||
       !token(payload.id)||typeof payload.text!=='string'||!payload.text.trim()||payload.text.length>1200||payload.text.includes('\0'))return bad('Enter up to 1,200 characters.')
    const kind=builder?payload.category:null,source=builder?'help':payload.source
    const category=kind==='bug'?'feedback':payload.category,body=payload.text.trim()
    if(builder&&privateBuildText(body))
      return bad('Remove private links or credentials before sending.')
    const message=await digest('message:'+visitor+':'+payload.id)
    const quota=await digest('feedback:'+Math.floor(now/day)+':'+visitor)
    await batch([q(`INSERT OR IGNORE INTO feedback_inbox(id,created,quota,category,source,body,builder_kind)
      SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM feedback_inbox WHERE quota=?)<20`,message,now,quota,category,source,body,kind,quota),...prune()])
    // Duplicate POSTs are harmless even after the last daily slot.
    const saved=await q('SELECT source,category,body,builder_kind FROM feedback_inbox WHERE id=?',message).first()
    if(!saved)return bad('Message limit reached. Try tomorrow.',429)
    if(saved.builder_kind!==kind||saved.source!==source||saved.category!==category||saved.body!==body)return bad('Submission already used.',409)
    return json({ok:true})
  }
  if(!validPacket(payload))return bad('Invalid packet')
  if(testing)return json({ok:true,excluded:true})
  // V59 reads and removals remain available for the original retention
  // window. This endpoint can no longer write event packets or player IDs.
  if(payload.detail)return bad('This trace format has retired. Reload to choose replay sharing.',403)
  const {run,part:index,cleared,platform,city,source,campaign,creative,previous,elapsed,status,progress}=payload
  const session=(await digest('session:'+visitor+':'+run)).slice(0,32)
  const statements=[q(`INSERT INTO journey_runs
    (id,started,updated,player,platform,city,source,campaign,creative,previous,elapsed,status,part,cleared,progress)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET updated=excluded.updated,player=excluded.player,
      elapsed=excluded.elapsed,status=excluded.status,part=excluded.part,
      cleared=max(journey_runs.cleared,excluded.cleared),progress=excluded.progress
    WHERE excluded.part>journey_runs.part`,
    session,now-elapsed,now,'',platform,city,source,campaign,creative,+previous,elapsed,status,index,cleared,JSON.stringify(progress))]
  if(cleared)statements.push(q('DELETE FROM journey_packets WHERE session=? AND part<=?',session,cleared))
  if(index===1)statements.push(...prune())
  await batch(statements)
  return json({ok:true})
}

// Never use a sheet return as evidence of delivery. Deduplicate links before
// counting them, even if they reach a group or the recipient reloads a tab.
function inviteResults(rows,from,to){
  return rows(`WITH attributed AS (
    SELECT i.link,i.source,i.campaign,i.creative,t.source AS placement,
      a.visitor AS guest,a.fresh,a.run, r.seq AS ready,
      min(e.seq) AS played, max(next.seq) AS shared
    FROM journey_invites i JOIN loop_steps t ON t.link=i.link AND t.step='tap'
    LEFT JOIN loop_steps a ON a.link=t.link AND a.link<>'' AND a.step='arrival' AND a.arm<>'fallback'
      AND a.moment=t.moment AND a.visitor<>t.visitor
    LEFT JOIN loop_steps r ON r.visitor=a.visitor AND r.run=a.run AND r.step='ready' AND r.seq>a.seq
    LEFT JOIN loop_steps e ON e.visitor=a.visitor AND e.run=a.run AND e.seq>r.seq AND e.step IN ('move','action')
    LEFT JOIN loop_steps next ON next.visitor=a.visitor AND next.run=a.run AND next.seq>e.seq AND next.step='tap'
    WHERE i.created>=? AND i.created<? GROUP BY i.link,a.visitor,a.run
  ), grouped AS (
    SELECT * FROM attributed UNION ALL
    SELECT link,source,campaign,creative,'all',guest,fresh,run,ready,played,shared FROM attributed
  ) SELECT source,campaign,creative,placement,count(DISTINCT link) AS tapped,
    count(DISTINCT CASE WHEN guest IS NOT NULL THEN link END) AS opened,
    count(DISTINCT CASE WHEN ready IS NOT NULL THEN guest END) AS loaded,
    count(DISTINCT CASE WHEN played IS NOT NULL THEN guest END) AS played,
    count(DISTINCT CASE WHEN played IS NOT NULL AND fresh=1 THEN guest END) AS fresh,
    count(DISTINCT CASE WHEN shared IS NOT NULL THEN guest END) AS shared
    FROM grouped GROUP BY source,campaign,creative,placement ORDER BY played DESC,tapped DESC`,from,to)
}

// Run independently of the HTML response and only for tagged campaigns.
// This measures requests, not distinct humans. Keep the denominator separate
// because preloading, cached pages and bots can move the two in either direction.
export async function countLanding(request,db){
  if(request.method!=='GET')return
  const query=new URL(request.url).searchParams,h=request.headers
  if(!query.get('utm_source')||excluded(query)||query.get('via')==='friend'||
    /prefetch|prerender/i.test((h.get('purpose')||'')+(h.get('sec-purpose')||''))||
    /bot\b|spider|crawler|headless|preview|lighthouse|prerender|facebookexternalhit/i.test(h.get('user-agent')||'')||
    h.has('sec-fetch-dest')&&!['document','iframe'].includes(h.get('sec-fetch-dest')))return
  const {source,campaign:label,creative}=campaign(query)
  await db.prepare(`INSERT INTO campaign_landings(hour,source,campaign,creative,hits) VALUES(?,?,?,?,1)
    ON CONFLICT(hour,source,campaign,creative) DO UPDATE SET hits=hits+1`)
    .bind(Math.floor(Date.now()/3600000)*3600000,source,label,creative).run()
}
