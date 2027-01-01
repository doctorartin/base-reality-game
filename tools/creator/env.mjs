// Isolated in-memory D1/R2 and fixture identities for automated checks only.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {api} from '../../worker/api.js'
export function setup({asyncRun=false}={}){
  const db=new DatabaseSync(':memory:')
  // D1 standalone writes return promises, including lifecycle cleanup in
  // waitUntil. SQLite still executes each batch in one synchronous transaction.
  const batchWrites=new WeakMap()
  for(const {tag} of JSON.parse(file('drizzle/meta/_journal.json')).entries)db.exec(file('drizzle/'+tag+'.sql','utf8'))
  const prep=(sql,args=[])=>{
    const stmt=db.prepare(sql)
    const execute=()=>({meta:stmt.run(...args)})
    const query={bind:(...params)=>prep(sql,params),first:async()=>stmt.get(...args)||null,all:async()=>({results:stmt.all(...args)}),run:asyncRun?async()=>execute():execute}
    if(asyncRun)batchWrites.set(query,execute)
    return query
  }
  const store=new Map(),metadata=new Map()
  const env={DB:{prepare:prep,batch(qs){
    db.exec('BEGIN')
    try{const changes=qs.map(q=>batchWrites.has(q)?batchWrites.get(q)():q.run());db.exec('COMMIT');return changes}
    catch(e){db.exec('ROLLBACK');throw e}
  }},BUCKET:{
    get:key=>store.has(key)?{body:store.get(key)}:null,
    head:key=>metadata.get(key)||null,
    async put(k,v,{onlyIf,customMetadata}={}){
      const old=metadata.get(k)
      if(onlyIf?.etagDoesNotMatch==='*'&&old||onlyIf?.etagMatches&&onlyIf.etagMatches!==old?.etag)return null
      const result={etag:createHash('sha256').update(v).digest('hex'),customMetadata}
      store.set(k,v.slice())
      metadata.set(k,result)
      return result
    },
    delete:k=>{metadata.delete(k);return store.delete(k)}
  }}
  const owner=createHash('sha256').update('curator@fixture.invalid').digest('hex')
  const assets=Object.fromEntries(['registry','context'].map(key=>[key,file('src/creator/'+key+'.gz').toString('base64')]))
  assets.geography=file('src/creator/geographic-guides.gz').toString('base64')
  const atlas=JSON.parse(gunzipSync(Buffer.from(assets.registry,'base64')))
  const state={atlas:assets,owner,areas:{}}
  const origin='https://playtest.invalid'
  function req(url,user,body,visitor){
    const headers={'x-junction':'16',origin,'x-visit':visitor||'10000000-0000-4000-8000-000000000001'}
    if(user)Object.assign(headers,{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@fixture.invalid'})
    return new Request(origin+'/api/'+url,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
  }
  async function send(action,user,body,visitor){
    const response=await api(req(action,user,body,visitor),env,state)
    return [response.status,await response.json()]
  }
  return {db,env,atlas,req,send,state}
}
