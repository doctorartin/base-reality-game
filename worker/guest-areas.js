// An editing capability is not an account. It can act for exactly one
// submission, never reserve a city, earn rewards or link to a public profile.
// Exclude the raw key, IP address and visitor from logs, responses and metrics.
const day=86400000
const bad=(error,status)=>Response.json({error},{status,headers:{'cache-control':'private, no-store'}})
export const guestUid=uid=>uid?.startsWith(':guest:')===true
export const publicationError=error=>{
  if(String(error).includes('guest capacity'))
    return bad('Anonymous publishing has reached its storage limit. Keep your package. Try later or contact the map owner.',429)
  throw error
}
export async function anonymous(request,ctx){
  const key=request.headers.get('x-br-edit')
  if(key===null)return null
  const {q,digest,batch,action,write,id,visitor,now}=ctx
  if(!/^[a-f0-9]{64}$/.test(key)||/^([0-9a-f])\1+$/.test(key))return bad('This browser does not have the editing key for this area.',403)
  const target='p-'+(await digest('area-link-v1:'+key)).slice(0,32)
  if(!['publish','publish-city','notice','history','rollback'].includes(action)||
    (action==='history'?write:!write)||action==='notice'&&id||action==='publish-city'&&id||
    action!=='notice'&&(id&&id!==target||!id&&['history','rollback'].includes(action)))
    return bad('This editing key cannot be used here.',403)
  const uid=':guest:'+await digest('area-owner-v1:'+key)
  if(write&&action!=='notice'){
    if(request.headers.get('x-br-rights')!=='confirmed')return bad('Confirm you have the rights to publish this area.',400)
    // The edge supplies the network address. Local test Workers also
    // support the existing visit key. Never trust a client-forwarded list.
    const network=request.headers.get('cf-connecting-ip')||visitor
    if(!network)return bad('Open the map before publishing.',403)
    const expires=(Math.floor(now/day)+1)*day
    const bucket='day:'+expires
    await batch([
      q('DELETE FROM guest_limits WHERE expires<=?',now),
      q("INSERT OR IGNORE INTO guest_limits VALUES(?,?,0,lower(hex(randomblob(24))))",bucket,expires)
    ])
    const row=await q('SELECT salt,attempts FROM guest_limits WHERE bucket=?',bucket).first()
    if(!row?.salt)return bad('The map changed. Retry publishing.',409)
    // Once the pool closes, a new network must not create another bucket.
    if(row.attempts>=600)return bad('Anonymous publishing is busy today. Keep your package and try tomorrow.',429)
    const group=await digest('group:'+row.salt+':'+network)
    const result=await q("INSERT INTO guest_limits VALUES(?,?,1,NULL) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<12",group,expires).run()
    if(!result.meta.changes)return bad('Daily guest limit reached. Your draft is safe. Try tomorrow.',429)
    // An already rate-limited caller cannot consume the remaining pool.
    const limit=await q('UPDATE guest_limits SET attempts=attempts+1 WHERE bucket=? AND attempts<600',bucket).run()
    if(!limit.meta.changes)return bad('Anonymous publishing is busy today. Keep your package and try tomorrow.',429)
  }
  return {uid,target}
}
