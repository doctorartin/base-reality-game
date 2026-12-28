import {bounded} from './scene.js'
import {publishedPlay} from './creator.js'
import {routes} from '../src/play/routes.js'
import {verifyRun} from '../src/play/rules.js'
import {advance,courseKey,prize} from '../src/play/economy.js'

const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
const bad=(error,status=400)=>json({error},status)
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)
const conflict=()=>bad('A newer save exists. Reopen the game to use it.',409)
const unpack=r=>r?{wallet:{cash:r.cash,karma:r.karma,small:r.small,big:r.big},
  revision:r.revision,collected:JSON.parse(r.collected),receipt:r.receipt}:null

async function commit(q,uid,state,input,now){
  if(!state)return bad('No active player profile.',403)
  const {revision,receipt,ops}=input
  if(!uuid(receipt)||!Array.isArray(ops)||!ops.length||ops.length>64)return bad('Invalid receipt.')
  if(receipt===state.receipt)return json({revision:state.revision,receipt,replayed:true})
  if(revision!==state.revision)return conflict()
  // A signed-in player who creates a handle during this run can take their
  // earned progress with them. Only verified pre-enrolment tickets qualify.
  const prior=ops.filter(op=>op?.type==='enroll')
  if(prior.some(op=>!uuid(op.ticket)))return bad('Invalid transfer.')
  const proofs={}
  if(prior.length){
    // Use one bounded query even when several challenges preceded sign-up.
    const marks=prior.map(()=>'?').join(',')
    const {results}=await q('SELECT r.ticket,r.reward FROM play_result r JOIN profiles p ON r.owner=p.uid WHERE r.ticket IN ('+marks+') AND r.owner=? AND r.finished<p.created',
      ...prior.map(op=>op.ticket),uid).all()
    for(const row of results)proofs[row.ticket]=row.reward
    if(prior.some(op=>!Object.hasOwn(proofs,op.ticket)))return bad('Unavailable receipt.')
  }
  const done=advance(state.wallet,ops,state.collected,proofs)
  if(!done)return bad('That action cannot be saved.')
  const {wallet:{cash,karma,small,big},collected}=done
  const result=await q('UPDATE play_wallet SET revision=revision+1,cash=?,karma=?,small=?,big=?,collected=?,receipt=?,updated=? WHERE uid=? AND revision=?',
    cash,karma,small,big,JSON.stringify(collected),receipt,now,uid,revision).run()
  if(!result.meta.changes)return conflict()
  return json({revision:revision+1,receipt})
}

// The ticket names a published course, never a path uploaded with the score.
// Continuous compatible creator updates retain IDs. A geometric change
// invalidates older tickets even if somebody reused an activity name.
async function resolve(input,ctx){
  if(!input||typeof input.route!=='string'||input.route.length>96||input.version!==1)return null
  let area
  if(input.city==='creator'){
    if(typeof input.place!=='string')return null
    area=await publishedPlay(ctx.q,ctx.assets,input.place)
    if(!area)return null
  }else if(!['malmo','stockholm'].includes(input.city)||input.place)return null
  const route=routes(input.city,area).find(r=>r.id===input.route&&r.version===input.version)
  if(!route)return null
  const course=courseKey(route)
  const fingerprint=await ctx.digest(JSON.stringify([course,route.kind,route.limit,route.rival,
    route.points.map(p=>[Math.round(p.x*100),Math.round(p.z*100),p.action])]))
  return {route,course,fingerprint,revision:area?.rev??0}
}

export async function playApi(request,ctx){
  const {q,rows,uid,profile,visitor,now,event,id,write,path}=ctx
  if(!visitor)return bad('A browser key is needed.')
  const owner=uid||'g:'+visitor
  const action=path.slice(5)
  const readWallet=async()=>uid?unpack(await q('SELECT * FROM play_wallet WHERE uid=?',uid).first()):null
  const ready=async()=>{
    if(!uid)return null
    const saved=await readWallet()
    if(saved||!await profile())return saved
    await q('INSERT OR IGNORE INTO play_wallet(uid,updated) VALUES(?,?)',uid,now).run()
    return readWallet()
  }
  if(action==='state'&&!write){
    const scores=await rows('SELECT course,score,share FROM play_best WHERE owner=? ORDER BY updated DESC LIMIT 200',owner)
    const state=await ready()
    if(state)state.tag=(await ctx.digest('save:'+uid)).slice(0,24)
    return json({state,scores})
  }
  if(action==='invite'&&!write||action==='moved'&&write){
    if(!uuid(id))return bad('Check this challenge link.')
    const row=await q('SELECT * FROM play_result WHERE share=?',id).first()
    const live=row&&await resolve(row,ctx)
    if(!live||live.fingerprint!==row.fingerprint)return bad('This course has changed. Choose a current run on the map.',404)
    if(action==='invite')return json({id:row.route,version:row.version,city:row.city,place:row.place,
      score:row.score,share:id})
    let distance
    try{distance=JSON.parse(new TextDecoder().decode(await bounded(request.body,128))).distance}catch{}
    if(!Number.isFinite(distance)||distance<2||distance>160)return bad('Move from the starting point.')
    if(!ctx.testing&&!row.browser.startsWith('test:')&&owner!==row.owner&&visitor!==row.browser){
      const recorded=await q('INSERT OR IGNORE INTO play_arrival VALUES(?,?,?)',id,visitor,now).run()
      if(recorded.meta.changes)await event('challenge_friend_moved',live.route.kind).run()
    }
    return json({ok:true})
  }
  if(!write||!['commit','start','finish'].includes(action))return bad('Unknown play action.',404)
  let body
  try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(request.body,action==='finish'?65536:12288)))}
  catch{return bad('Invalid game record.')}
  if(!body||typeof body!=='object'||Array.isArray(body))return bad('Invalid game record.')
  if(action==='commit')return commit(q,uid,await readWallet(),body,now)
  const live=await resolve(body,ctx)
  if(!live)return bad('Choose an active public course.',404)
  const {route,course,fingerprint,revision}=live
  const readBest=()=>q('SELECT score,share FROM play_best WHERE owner=? AND course=?',owner,course).first()
  const attempt=await q('SELECT * FROM play_attempt WHERE owner=?',owner).first()
  if(action==='start'){
    const ticket=crypto.randomUUID(),best=await readBest()
    const retry=body.retry===true&&(attempt?.course===course||!!best)
    await ready()
    await q('INSERT INTO play_attempt VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET ticket=excluded.ticket,course=excluded.course,fingerprint=excluded.fingerprint,started=excluded.started',
      owner,ticket,course,fingerprint,now).run()
    if(retry)await event('challenge_retry',route.kind).run()
    return json({ticket,best:best?.score||null,share:best?.share||null})
  }
  const {events,ticket}=body
  if(!uuid(ticket)||'score' in body||'reward' in body||!Array.isArray(events)||events.length>720)return bad('Invalid run.')
  const paid=async()=>{
    const row=await q('SELECT score,elapsed,first_win,bonus,reward,share FROM play_result WHERE owner=? AND ticket=? AND course=?',owner,ticket,course).first()
    if(!row)return bad('This run has expired. Retry to start a new one.',409)
    const best=await readBest()
    return json({score:row.score,elapsed:row.elapsed,first:!!row.first_win,bonus:row.bonus,reward:row.reward,
      best:best.score,share:row.share,bestShare:best.share,state:await readWallet(),verified:true})
  }
  if(!attempt||attempt.ticket!==ticket||attempt.course!==course||attempt.fingerprint!==fingerprint)return paid()
  let verified
  try{verified=verifyRun(route,events)}catch{}
  const age=now-attempt.started
  if(!verified||!Number.isSafeInteger(verified.score)||verified.score<=0||!Number.isSafeInteger(verified.elapsed)||
     verified.elapsed<0||verified.elapsed>age+2500||age>Math.max(900000,route.limit*4000))return bad('The course or timing could not be verified.',422)
  const {score,elapsed}=verified
  const prior=await readBest()
  const {first,bonus,reward}=prize(route.kind,score,prior?.score)
  const place=route.place||''
  const result=await q('INSERT INTO play_result SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM play_attempt WHERE owner=? AND ticket=? AND fingerprint=?) AND (?=0 OR ?=(SELECT MAX(rev) FROM creator_versions WHERE id=?)) ON CONFLICT(ticket) DO NOTHING',
    crypto.randomUUID(),ticket,owner,course,route.id,route.city,place,route.version,fingerprint,score,elapsed,+first,bonus,reward,now,ctx.testing?'test:'+visitor:visitor,
    owner,ticket,fingerprint,revision,revision,place).run()
  if(result.meta.changes)await event('challenge_complete',route.kind).run()
  return paid()
}

// Mature return = another active day 24–48 hours after a browser's first
// completed run. Exclude cohorts still inside the observation window.
export async function playReport(q,from,to,now){
  return q("SELECT count(*) eligible,count(returned) returned FROM play_cohort WHERE browser NOT LIKE 'test:%' AND first_finish BETWEEN ? AND ?",
    Date.parse(from+'T00:00:00Z'),Math.min(Date.parse(to+'T23:59:59.999Z'),now-172800000)).first()
}
