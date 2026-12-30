// D1 Time Travel rewinds local tombstones along with the data. This single
// opaque generation lives outside D1. It carries no user or session data.
// Erasure and early eviction advance it. A restored generation
// must never be adopted just because the D1 side exists.
const key='internal/replay/erasure-v1'
const valid=x=>typeof x==='string'&&/^[id][a-f0-9]{32}$/.test(x)
const next=prefix=>prefix+crypto.randomUUID().replaceAll('-','')
const refuse=()=>{throw Error('Replay verification unavailable')}
const local=({q})=>q('SELECT generation,previous FROM replay_guard WHERE id=1').first()
async function head(bucket){
  const result=await bucket.head(key)
  if(!result)return null
  const stamp=result.customMetadata?.generation
  if(!valid(stamp)||!result.etag)refuse()
  return {stamp,etag:result.etag}
}
async function commit(bucket,stamp,old){
  // Include the generation in the body so a new object has a fresh ETag.
  // R2 conditional writes compare the body ETag, not custom metadata.
  const onlyIf=old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}
  await bucket.put(key,new TextEncoder().encode(stamp),{onlyIf,customMetadata:{generation:stamp}})
  return head(bucket)
}
export async function generation(ctx,create=false){
  const {q,bucket}=ctx
  const row=await local(ctx)
  let marker=await head(bucket)
  if(!row){
    // Bootstrap only a genuinely empty store. A restore before the first
    // deletion has no right to reset a durable deletion marker.
    if(!create||marker&&marker.stamp[0]!=='i')refuse()
    const blank=await q('SELECT NOT EXISTS(SELECT 1 FROM replay_meter) AND NOT EXISTS(SELECT 1 FROM replay_sessions) AND NOT EXISTS(SELECT 1 FROM replay_permits) AND NOT EXISTS(SELECT 1 FROM replay_chunks) AS ok').first()
    if(!blank.ok)refuse()
    if(!marker)marker=await commit(bucket,next('i'),null)
    if(marker?.stamp?.[0]!=='i')refuse()
    await q('INSERT OR IGNORE INTO replay_guard(id,generation) VALUES(1,?)',marker.stamp).run()
    if((await local(ctx))?.generation!==marker.stamp)refuse()
    return marker.stamp
  }
  if(!marker||!valid(row.generation))refuse()
  if(marker.stamp!==row.generation){
    // Only retry an interrupted one-way transition from the exact previous
    // value. A D1 rollback to any *earlier* generation cannot satisfy this.
    if(marker.stamp!==row.previous||row.generation[0]!=='d')refuse()
    marker=await commit(bucket,row.generation,marker)
    if(marker?.stamp!==row.generation||(await local(ctx))?.generation!==row.generation)refuse()
  }
  return row.generation
}

export function advance({q},expected){
  // The NOT NULL constraint rolls back the entire batch on a stale writer.
  // The transition must commit in the same transaction as the live erasure.
  return q('UPDATE replay_guard SET previous=generation,generation=CASE WHEN generation=? THEN ? END WHERE id=1',expected,next('d'))
}
export async function verifyErasure(ctx){
  // A just-created object or several deletions in sequence can encounter
  // R2's same-key write throttle. The browser keeps its receipt on failure.
  try{await generation(ctx)}
  catch{
    await new Promise(resolve=>setTimeout(resolve,1110))
    await generation(ctx)
  }
}
