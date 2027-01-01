// Playwright routes requests directly to this checkout's compiled Worker
// and throwaway SQLite database. Nothing is bound to a network interface.
import {createInterface} from 'node:readline'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import worker from '../../dist/server/index.js'
console.info=console.log=console.error
// Hosted map sources are independent fixtures. Never make external
// requests from the compiled Worker while running browser regressions.
globalThis.fetch=async()=>{throw Error('No external network during isolated tests')}
const {env,state,req:fixtureRequest}=setup()
for await(const line of createInterface({input:process.stdin})){
  try{
    const {url,method,headers,body,fixture}=JSON.parse(line)
    if(!['https://playtest.invalid','https://base-reality-hud.claynoodle64.chatgpt.site'].includes(new URL(url).origin))
      throw Error('Local test origin only')
    if(fixture==='author'||fixture==='rival')Object.assign(headers,{'oai-authenticated-user-id':fixture,'oai-authenticated-user-email':fixture+'@fixture.invalid'})
    const req=new Request(url,{method,headers,body:body?Buffer.from(body,'base64'):undefined})
    // Read only the throwaway fixture DB as its synthetic owner. This
    // identity belongs to env.mjs, never to a compiled/hosted account.
    const response=fixture==='test-report'&&method==='GET'&&url.startsWith('https://playtest.invalid/api/')?
      await api(fixtureRequest(url.slice('https://playtest.invalid/api/'.length),'curator'),env,state):
      await worker.fetch(req,env)
    const result=Buffer.from(await response.arrayBuffer()).toString('base64')
    process.stdout.write(JSON.stringify({status:response.status,headers:Object.fromEntries(response.headers),data:result})+'\n')
  }catch(e){console.error('Isolated request failed');process.stdout.write('{"error":true}\n')}
}
