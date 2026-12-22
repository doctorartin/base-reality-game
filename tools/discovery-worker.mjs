// Private in-memory fixture for discovery-check.py. No server, cookies or external calls.
// Dispatch gameplay requests to the built Worker and read its rows with the same admin API.
// The local dashboard uses a fixture owner, never the deployed owner identity.
import {DatabaseSync} from 'node:sqlite'
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import worker from '../dist/server/index.js'
import {api} from '../worker/api.js'

const origin='https://game.invalid'
// Keep Worker diagnostics (including the optional artwork fallback) off the pipe.
console.info=console.log=console.error
const db=new DatabaseSync(':memory:')
for(const {tag} of JSON.parse(readFileSync('drizzle/meta/_journal.json','utf8')).entries)db.exec(readFileSync('drizzle/'+tag+'.sql','utf8'))
function prepare(sql,values=[]){
  const stmt=db.prepare(sql)
  return {
    bind:(...args)=>prepare(sql,args),
    first:()=>stmt.get(...values)||null,
    all:()=>({results:stmt.all(...values)}),
    run:()=>({meta:stmt.run(...values)})
  }
}
const env={DB:{prepare,batch(batch){
  db.exec('BEGIN')
  try{const changes=batch.map(stmt=>stmt.run());db.exec('COMMIT');return changes}
  catch(e){db.exec('ROLLBACK');throw e}
}},BUCKET:{get:()=>null}}
const owner=createHash('sha256').update('owner@example.invalid').digest('hex')
for await (const line of createInterface({input:process.stdin})){
  const {path,headers,method,body}=JSON.parse(line)
  const dashboard=/^\/api\/(admin|live)(\?|$)/.test(path)
  if(dashboard){
    headers['oai-authenticated-user-id']='owner'
    headers['oai-authenticated-user-email']='owner@example.invalid'
  }
  const req=new Request(origin+path,{headers,method,body})
  const res=dashboard?await api(req,env,{owner,areas:{}}):await worker.fetch(req,env)
  const data=Buffer.from(await res.arrayBuffer()).toString('base64')
  process.stdout.write(JSON.stringify({status:res.status,mime:res.headers.get('content-type'),data})+'\n')
}
