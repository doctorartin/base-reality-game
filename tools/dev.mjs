// Desktop preview for the Sites runner. All test writes stay in memory.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:'),store=new Map()
for(const {tag} of JSON.parse(readFileSync('dist/drizzle/meta/_journal.json','utf8')).entries)db.exec(readFileSync('dist/drizzle/'+tag+'.sql','utf8'))
function prepare(sql,args=[]){
 const stmt=db.prepare(sql)
 return {bind:(...params)=>prepare(sql,params),first:()=>stmt.get(...args)||null,all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}
}
const env={DB:{prepare,batch:stmts=>stmts.map(stmt=>stmt.run())},BUCKET:{get:file=>store.has(file)?{body:store.get(file)}:null,put:(file,b)=>store.set(file,b),delete:file=>store.delete(file)}}
const arg=process.argv.indexOf('--port')
createServer(async(req,res)=>{
 try{
  const url='http://'+req.headers.host+req.url
  const headers=new Headers(req.headers)
  for(const name of headers.keys())if(name.startsWith('oai-'))headers.delete(name)
  const response=await worker.fetch(new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),env)
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch{res.writeHead(500);res.end()}
}).listen(Number(arg<0?process.env.PORT||4173:process.argv[arg+1]),'0.0.0.0')
