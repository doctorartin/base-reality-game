// Offline browser integration. No server and no site data. All guest
// requests exercise the compiled Worker. For authenticated routes the exact
// same entry point receives synthetic assets and the test owner's binding.
import {readFileSync as file,existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {build} from 'esbuild'
import {setup} from '../creator/env.mjs'
import worker from '../../dist/server/index.js'

const {env,state,db}=setup()
const origin='https://playtest.invalid'
const source=(await worker.fetch(new Request(origin+'/source.zip',{method:'HEAD'}),env))
  .headers.get('etag').slice(1,-1)
const assets={}
for(const name of ['admin.html','admin.js','admin-insights.js','admin-replay.js','admin-player.css','admin.css','index.html','game.js','style.css']){
  const mime=name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'text/css'
  assets['/'+name]=[mime,file('dist/'+name,'utf8'),'"fixture"']
}
const sample=process.env.BR_REPLAY_SAMPLE
if(sample&&existsSync(sample)){
  const {chunks,release:recorded}=JSON.parse(file(sample,'utf8'))
  const release=source.slice(0,12)
  if(recorded!==release)throw Error('Wrong test release')
  assets['/admin-replay-example.json']=['application/json',JSON.stringify({release,chunks,session:{
    v:1,part:chunks.length,start:chunks[0].start,end:chunks.at(-1).end,release}})]
}
globalThis.syntheticBinding={...state,assets,atlas:{...state.atlas,cityIndex:file('src/creator/cities.gz').toString('base64'),
  kit:{basis:{source}}},covers:{},stockData:'',source:{hash:source}}
const built=await build({entryPoints:['worker/index.js'],write:false,bundle:true,format:'esm',target:'es2022',
  plugins:[{name:'in-memory-fixture',setup(ctx){
    ctx.onResolve({filter:/generated\.js$/},()=>({path:'fixture',namespace:'local'}))
    ctx.onLoad({filter:/.*/,namespace:'local'},()=>({contents:'export const {owner,areas,assets,atlas,covers,stockData,source}=globalThis.syntheticBinding'}))
  }}]})
const simulated=(await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))).default
delete globalThis.syntheticBinding
console.info=console.log=console.error
function result(x){process.stdout.write(JSON.stringify(x)+'\n')}
for await(const line of createInterface({input:process.stdin})){
  try{
    const {url,method,headers,body,fixture,op}=JSON.parse(line)
    if(op==='report'){
      result({sessions:db.prepare('SELECT id,part,frames,events,bytes,lost,start,end,reserved FROM replay_sessions ORDER BY cursor').all(),
        journeys:db.prepare('SELECT id,progress FROM journey_runs').all(),
        legacy:db.prepare('SELECT count(*) n FROM journey_packets').get().n,
        checks:db.prepare('SELECT count(*) n FROM builder_checks').get().n})
      continue
    }
    if(new URL(url).origin!==origin)throw Error('Fixture origin only')
    const owner=fixture==='review'
    if(owner)Object.assign(headers,{'oai-authenticated-user-id':'curator','oai-authenticated-user-email':'curator@fixture.invalid'})
    if(fixture==='author')Object.assign(headers,{'oai-authenticated-user-id':'author','oai-authenticated-user-email':'author@fixture.invalid'})
    const req=new Request(url,{method,headers,body:body?Buffer.from(body,'base64'):undefined})
    const response=await (owner?simulated:worker).fetch(req,env)
    result({status:response.status,headers:Object.fromEntries(response.headers),
      data:Buffer.from(await response.arrayBuffer()).toString('base64')})
  }catch(e){console.error('Local Worker error',e.message.slice(0,95));result({status:500,headers:{},data:''})}
}
db.close()
