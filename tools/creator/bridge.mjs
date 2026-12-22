// Playwright routes requests directly to this checkout's compiled Worker
// and throwaway SQLite database. Nothing is bound to a network interface.
import {createInterface} from 'node:readline'
import {setup} from './env.mjs'
import worker from '../../dist/server/index.js'
console.info=console.log=console.error
const {env}=setup()
for await(const line of createInterface({input:process.stdin})){
  try{
    const {url,method,headers,body,fixture}=JSON.parse(line)
    if(new URL(url).origin!=='https://playtest.invalid')throw Error('Local test origin only')
    if(fixture==='author'||fixture==='rival')Object.assign(headers,{'oai-authenticated-user-id':fixture,'oai-authenticated-user-email':fixture+'@fixture.invalid'})
    const req=new Request(url,{method,headers,body:body?Buffer.from(body,'base64'):undefined})
    const response=await worker.fetch(req,env)
    const result=Buffer.from(await response.arrayBuffer()).toString('base64')
    process.stdout.write(JSON.stringify({status:response.status,headers:Object.fromEntries(response.headers),data:result})+'\n')
  }catch(e){console.error(e);process.stdout.write('{"error":true}\n')}
}
