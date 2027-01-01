import {buildChecksApi} from './build-checks.js'
import {replayApi} from './replays.js'
import {insightsApi} from './insights.js'
import {testRequest} from '../src/test-traffic.js'
import {playApi,playReport} from './play.js'
import {creatorApi,creatorReport,legacyGuard} from './creator.js'
import {loopReport,recordStep} from './share-report.js'
import {loading} from './covers.js'
import {bounded} from './scene.js'
import {readDistrict} from '../src/world-kits.js'
import {readReach} from '../src/neptuni.js'
import {activityKinds,platforms,inputs} from '../src/input-context.js'
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const bad=(msg,status=400)=>json({error:msg},status)
const today=t=>new Date(t).toISOString().slice(0,10)
const kinds=[...activityKinds,'kit','upload','invalid','preview','signin','share_tap','shared','copied','referral','spawn','roof','interior','drive','failed_load']
kinds.push(...['map','hug','attack','dodge','shoot','aim','object','search','tag','pet','sit','bike','drive','interior','roof','vault'].map(k=>'found_'+k),
   ...['frame','audio','error','rejection','gpu','restored','stopped','gap','slow'].map(k=>'health_'+k))
for(const source of ['published','map','roof','player','guide','interaction','find','escape','knockout'])kinds.push('invite_'+source,'arrival_'+source)
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
const post='MMA-REACH-NEPTUNIGATAN-1'
export function unchanged(request,etag){
 return ['GET','HEAD'].includes(request.method)&&!!request.headers.get('if-none-match')?.split(',').some(t=>t.trim().replace(/^W\//,'')===etag)
}
export async function ownerAccess(request,owner){
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 if(!email||!request.headers.get('oai-authenticated-user-id')||!owner)return false
 const account=await digest(email)
 return owner.startsWith('preview:')?owner==='preview:'+await digest('br-preview:'+account):owner===account
}
export async function api(request,env,{owner,areas,stock,cover,atlas}){
 const url=new URL(request.url),path=url.pathname.slice(5),id=url.searchParams.get('id')||''
 const user=request.headers.get('oai-authenticated-user-id')
 const admin=await ownerAccess(request,owner)
 const write=request.method==='POST',now=Date.now()
 // This one write-only route requires a signed, scoped request and
 // rejects cookies, browser origins, authenticated identities and query data.
 if(write&&path!=='creator/receive'&&(request.headers.get('origin')!==url.origin||request.headers.get('x-junction')!=='16'))return bad('Open the game to submit.',403)
 if(!write&&request.method!=='GET')return bad('Unsupported method',405)
 const testing=!!testRequest(request,admin)
 // Owner checks suppress measurements, never ledger, identity or
 // publishing operations. No alternate way to gain account privileges.
 if(path==='loading')return loading(request,env,admin,cover)
 const q=(sql,...args)=>args.length?env.DB.prepare(sql).bind(...args):env.DB.prepare(sql)
 const rows=async(...a)=>(await q(...a).all()).results
 if(path==='build-checks')return buildChecksApi(request,{admin,testing,write,url,now,source:atlas?.kit?.basis?.source,
   q,rows,batch:items=>env.DB.batch(items),json,bad})
 const uid=user?await digest(user):null
 const device=request.headers.get('x-visit')||''
 const visitor=/^[a-f0-9-]{36}$/.test(device)?await digest(device):uid
 if(path==='journey'&&request.headers.has('x-br-replay')||path==='replay'&&url.searchParams.has('mode')){
   if(path==='journey'&&(!write||request.headers.get('x-br-replay')!=='1')||path==='replay'&&write)return bad('Invalid replay operation.')
   // Never log a payload, a capability or a database exception.
   try{
     return await replayApi(request,{admin,testing,visitor,device,now,url,write,id,q,rows,digest,
       batch:items=>env.DB.batch(items),json,bad,source:atlas?.kit?.basis?.source,db:env.DB,bucket:env.BUCKET})
   }catch{return bad('Replay unavailable.',503)}
 }
 // Keep the first 64 characters as the stable browser key, including
 // legacy rows. Only an authenticated request may add a profile suffix.
 const activityKey=uid?visitor+':'+uid:visitor
 const event=(kind,area='')=>testing?q('SELECT 1 AS excluded'):q('INSERT INTO activity VALUES(?,?,?,?,1,?) ON CONFLICT(day,visitor,kind,area) DO UPDATE SET hits=hits+1,last=excluded.last',today(now),activityKey,kind,area,now)
 const reward=(action,xp)=>q('INSERT OR IGNORE INTO rewards VALUES(?,?,?)',uid,action,xp)
 const profile=async()=>uid?await q('SELECT handle,color,(SELECT coalesce(sum(xp),0) FROM rewards WHERE uid=?) xp FROM profiles WHERE uid=?',uid,uid).first():null
 const listed="SELECT p.id,p.label,p.status,p.created,p.size,h.handle FROM places p LEFT JOIN profiles h ON p.uid=h.uid"
 const list=async()=>rows(listed+" ORDER BY p.created DESC")
 const data=async()=>JSON.parse(new TextDecoder().decode(await bounded(request.body,2048)))
 if(['journey','feedback','insights','replay'].includes(path))
   return insightsApi(request,{admin,visitor,device,now,url,path,write,id,q,rows,digest,batch:items=>env.DB.batch(items),json,bad,testing})
 if(path.startsWith('play/'))return playApi(request,{assets:atlas,q,rows,uid,profile,visitor,now,event,id,write,path,digest,testing})
 if(path.startsWith('creator/'))return creatorApi(request,{returnsOn:env.BR_PRIVATE_RETURN==='on',batch:items=>env.DB.batch(items),digest,assets:atlas,areas,q,rows,profile,uid,admin,visitor,now,event,id,write,path,testing})
 if(path==='world'&&!write)return json({signed:!!uid,account:uid?request.headers.get('oai-authenticated-user-email')||'Account '+uid.slice(0,8):null,admin,profile:await profile(),places:await rows(listed+" WHERE p.status!='removed' ORDER BY p.created DESC"),stockDisabled:!!(await q('SELECT id FROM places WHERE id=?',post).first())})
 if(path==='file'&&!write){
   const place=await q("SELECT file FROM places WHERE id=? AND status!='removed'",id).first()
   if(!place&&id===post&&!(await q('SELECT id FROM places WHERE id=?',post).first()))return stock()
   if(!place)return bad('Unknown area',404)
   // Validate against the current listing first so a removed or replaced
   // area never reuses a stale browser copy. Object keys are unique per build.
   const etag='"'+await digest(place.file)+'"'
   const cache={etag,'Cache-Control':'private, no-cache'}
   if(unchanged(request,etag))return new Response(null,{status:304,headers:cache})
   const obj=await env.BUCKET.get(place.file)
   return obj?new Response(obj.body,{headers:{'Content-Type':'application/zip',...cache,'Content-Disposition':'attachment; filename="3D-package.zip"'}}):bad('Missing package',404)
 }
 if(path==='loop'&&write){
   if(!visitor||!/^[a-f0-9-]{36}$/.test(device))return bad('Missing browser key')
   let entry
   try{entry=await data()}catch{return bad('Invalid step')}
   const valid=await recordStep(q,request,entry,visitor,today(now),now,testing)
   return valid?json({ok:true}):bad('Invalid step')
 }
 if(path==='event'&&write){
   if(!visitor)return bad('Missing visitor')
   const {kind,area='',platform,input}=await data()
   if(!kinds.includes(kind)||typeof area!=='string'||area.length>90||!/^[a-zA-Z0-9_.-]*$/.test(area))return bad('Invalid event')
   if(kind.startsWith('health_')&&!/^v[0-9.]+\.(wide|tall)\.(start|interior|vehicle|aim|roof|action|edge|street)(\.(input|motion|crowd|effects|camera|audio|focus|draw)\.(TypeError|RangeError|ReferenceError|Error))?(\.L\d+\.C\d+)?$/.test(area))return bad('Invalid report')
   // Only location-free signals can use this reserved aggregate key. Preserve
   // old, unclassified events and keep every real place ID and report intact.
   const tagged=platform!==undefined||input!==undefined
   if(area.startsWith('ui.')||tagged&&(!activityKinds.includes(kind)||area||
      !platforms.includes(platform)||!inputs.includes(input)))return bad('Invalid input context')
   const a=testing?[]:[event(kind,tagged?'ui.'+platform+'.'+input:area)]
   if(uid&&['ready','drive','roof','interior'].includes(kind))a.push(reward(kind+today(now),5))
   if(!a.length)return json({ok:true,excluded:true})
   await env.DB.batch(a)
   return json(a.length>(testing?0:1)?{ok:true,profile:await profile()}:{ok:true})
 }
 if(!uid)return bad('Sign in with ChatGPT first.',401)
 if(path==='profile'&&write){
   const {handle,color}=await data()
   if(!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(handle)||typeof handle!=='string'||!['mint','amber','blue','rose'].includes(color))return bad('Use 3–20 letters, numbers or underscores. Start with a letter.')
   try{await env.DB.batch([q('INSERT INTO profiles VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET handle=excluded.handle,color=excluded.color',uid,handle,color,now),event('profile'),reward('joined',20)])}
   catch(e){if(String(e).includes('UNIQUE'))return bad('Handle already taken.',409);throw e}
   return json(await profile())
 }
 if(path==='submit'&&write){
   if(!(await profile()))return bad('Set your handle first.',403)
   const spec=areas[id]
   if(!Object.hasOwn(areas,id)&&id!==post)return bad('Unknown area')
   if(request.headers.get('content-type')!=='application/zip')return bad('ZIP only.')
   const current=await q('SELECT status FROM places WHERE id=?',id).first()
   if(current?current.status!=='removed':id===post)return bad('This area already has a package.',409)
   if(!admin&&(await q('SELECT count(*) n FROM places WHERE uid=? AND created>?',uid,now-86400000).first()).n>=5)return bad('Daily submission limit reached.',429)
   let bytes
   try{
     bytes=await bounded(request.body,8388608)
     const pkg=id===post?await readReach(bytes):await readDistrict(spec,bytes)
     if(!pkg.art)throw Error('Missing art')
   }catch{return bad('Package validation failed. Export with the latest kit.')}
   let guard=await legacyGuard(q,rows,areas,id,atlas?.examples,atlas,now)
   if(guard.conflict)return bad('This area overlaps a shared place.',409)
   const file='projects/'+crypto.randomUUID()+'.zip'
   await env.BUCKET.put(file,bytes)
   let result
   // Repeat the quota check inside the claim. Several requests may have
   // passed the cheaper preflight while validating and writing their ZIPs.
   try{
     // A different legacy upload can advance the shared map revision,
     // even though its immutable historic slot is independent. Recheck
     // the current reservations and published map against the SAME bytes.
     // A competing winner at this slot or a full quota is definitive.
     for(let attempt=0;attempt<6;attempt++){
       result=await q("INSERT INTO places SELECT ?,?,?,?,?,'unverified',? WHERE (SELECT COALESCE(MAX(seq),0) FROM map_revision)=? AND (?=1 OR (SELECT COUNT(*) FROM places WHERE uid=? AND created>?)<5) ON CONFLICT(id) DO UPDATE SET label=excluded.label,uid=excluded.uid,file=excluded.file,size=excluded.size,created=excluded.created,status='unverified' WHERE places.status='removed'",id,spec?.label||'Neptunigatan',uid,file,bytes.length,now,guard.seq,Number(admin),uid,now-86400000).run()
       if(result.meta.changes)break
       if(await q("SELECT id FROM places WHERE id=? AND status!='removed'",id).first()){
         await env.BUCKET.delete(file)
         return bad('Another player just built this area.',409)
       }
       if((await q('SELECT COALESCE(MAX(seq),0) seq FROM map_revision').first()).seq===guard.seq)break
       if(attempt===5){
         await env.BUCKET.delete(file)
         return bad('The map changed. Check this location and try again.',409)
       }
       guard=await legacyGuard(q,rows,areas,id,atlas?.examples,atlas,now)
       if(guard.conflict){
         await env.BUCKET.delete(file)
         return bad('This area overlaps a shared place.',409)
       }
     }
   }catch(e){await env.BUCKET.delete(file);throw e}
   if(!result.meta.changes){
     await env.BUCKET.delete(file)
     return bad('Daily submission limit reached.',429)
   }
   await env.DB.batch([reward('build:'+id,100),event('submitted',id)])
   return json({ok:true,profile:await profile()})
 }
 if(!admin)return bad('Owner access required.',403)
 if(path==='moderate'&&write){
   const {status,created}=await data()
   if(!['verified','removed','unverified'].includes(status))return bad('Invalid change')
   const place=await q('SELECT * FROM places WHERE id=?',id).first()
   if(!place&&id===post&&status==='removed'&&created===0){
     if(atlas?.examples?.some(r=>r.place.kind==='interior'&&r.place.key.startsWith(post+'.entry.')))
       return bad('An example room uses this entrance. Keep the street installed.',409)
     const r=await q("INSERT INTO places SELECT ?, 'Neptunigatan', ?, '', 0, 'removed', 0 WHERE NOT EXISTS (SELECT 1 FROM creator_current WHERE category='interior' AND json_extract(meta,'$.key') LIKE ?)",post,uid,post+'.entry.%').run()
     if(!r.meta.changes)return bad('A published room uses this entrance. Keep the street installed.',409)
   }else{
     if(!place||place.created!==created||place.status==='removed')return bad('Refresh the list.',409)
     const r=await q("UPDATE places SET status=? WHERE id=? AND created=? AND status!='removed'",status,id,created).run()
     if(!r.meta.changes)return bad('Refresh the list.',409)
     if(status==='removed')await env.BUCKET.delete(place.file)
   }
   await event(status,id).run()
   return json({ok:true})
 }
 const live=()=>q("SELECT count(distinct substr(visitor,1,64)) browsers FROM activity WHERE day>=? AND kind='presence' AND last>=?",today(now-75000),now-75000).first()
 if(path==='live'&&!write)return json(await live())
 if(path==='admin'&&!write){
   const from=url.searchParams.get('from')||today(now-6*86400000),to=url.searchParams.get('to')||today(now)
   if(![from,to].every(v=>/^\d{4}-\d\d-\d\d$/.test(v))||to<from)return bad('Choose a valid date range.')
   const where=' FROM activity WHERE day BETWEEN ? AND ? '
   const stats=await rows('SELECT kind, count(distinct substr(visitor,1,64)) people,sum(hits) total'+where+'GROUP BY kind',from,to)
   const daily=await rows('SELECT day,kind,count(distinct substr(visitor,1,64)) people,sum(hits) total'+where+'GROUP BY day,kind ORDER BY day DESC LIMIT 1000',from,to)
   const recent=await rows("SELECT last,kind,CASE WHEN area GLOB 'ui.*' THEN '' ELSE area END area,hits,substr(visitor,1,8) browser,(SELECT handle FROM profiles WHERE uid=substr(activity.visitor,66)) handle"+where+"AND kind NOT IN ('presence','playing','input_used') ORDER BY last DESC LIMIT 80",from,to)
   const funnel=await rows("SELECT count(*) visitors,sum(ready) ready,sum(ready*m) map,sum(ready*m*k) kit,sum(ready*m*k*u) upload,sum(ready*m*k*u*p) preview,sum(ready*m*k*u*p*s) submitted FROM (SELECT substr(visitor,1,64) browser,max(kind='ready') ready,max(kind='map') m,max(kind='kit') k,max(kind='upload') u,max(kind='preview') p,max(kind='submitted') s"+where+"GROUP BY browser HAVING max(kind='visit')=1)",from,to)
   const engagement=await q(`WITH sessions AS (
     SELECT substr(visitor,1,64) browser,count(distinct case when kind='presence' then day end) days,
       sum(case when kind='playing' then hits else 0 end) ticks
     `+where+`AND kind IN ('presence','playing') GROUP BY browser)
     SELECT count(*) players,sum(ticks) ticks,sum(ticks>0) active,sum(ticks>=4) minute,sum(ticks>=20) five,sum(days>=2) repeatPlayers
     FROM sessions WHERE days>0`,from,to).first()
   const discovery=await rows(`WITH cohort AS (SELECT distinct substr(visitor,1,64) browser`+where+`AND kind='presence')
     SELECT kind,count(distinct substr(visitor,1,64)) people`+where+`AND kind GLOB 'found_*' AND substr(visitor,1,64) IN (SELECT browser FROM cohort) GROUP BY kind`,from,to,from,to)
   const health=await rows('SELECT kind,area,count(distinct substr(visitor,1,64)) people,sum(hits) total,max(last) latest'+where+"AND kind GLOB 'health_*' GROUP BY kind,area ORDER BY latest DESC LIMIT 80",from,to)
   const controls=await controlReport(rows,from,to)
   const loop=await loopReport(rows,from,to,now)
   return json({creator:await creatorReport(rows,from,to),play:await playReport(q,from,to,now),loop,live:await live(),engagement,discovery,health,stats,daily,recent,funnel:funnel[0],controls,places:await list(),from,to})
 }
 return bad('Not found',404)
}

// Each dimension deduplicates the same browser across days, sign-in changes
// and other inputs. A hybrid can appear once under each method it actually used.
function controlReport(rows,from,to){
  return rows(`WITH signals AS (
    SELECT substr(visitor,1,64) AS browser, kind, hits,
           CASE WHEN area GLOB 'ui.*.*' THEN substr(area,4,instr(substr(area,4),'.')-1) ELSE 'unknown' END AS platform,
           CASE WHEN area GLOB 'ui.*.*' THEN substr(area,4+instr(substr(area,4),'.')) ELSE 'unknown' END AS input
    FROM activity WHERE day BETWEEN ? AND ? AND kind IN (${activityKinds.map(()=>'?').join(',')})
  ), buckets AS (
    SELECT 'platform' AS dimension,platform AS bucket,browser,kind,hits FROM signals
    UNION ALL
    SELECT 'input',input,browser,kind,hits FROM signals WHERE input!='unknown'
  )
  SELECT dimension,bucket,count(DISTINCT browser) AS browsers,
         count(DISTINCT CASE WHEN kind='first_move' THEN browser END) AS moved,
         count(DISTINCT CASE WHEN kind='map' THEN browser END) AS maps,
         count(DISTINCT CASE WHEN kind='expand' THEN browser END) AS expands,
         count(DISTINCT CASE WHEN kind='help' THEN browser END) AS helps,
         sum(CASE WHEN kind='playing' THEN hits ELSE 0 END)*15 AS activeSeconds
  FROM buckets GROUP BY dimension,bucket`,from,to,...activityKinds)
}
