// Exercise the built Worker locally. Never contact production or use player records.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync as file,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import worker from '../dist/server/index.js'
import {api} from '../worker/api.js'
import {readScene} from '../worker/scene.js'
import {localZone} from '../src/world-atlas.js'
import {rundelen} from '../src/rundelen.js'
import {storeZip} from '../src/world-kits.js'

const origin='https://test.invalid'
const db=new DatabaseSync(':memory:'),store=new Map()
for(const {tag} of JSON.parse(file('drizzle/meta/_journal.json','utf8')).entries)db.exec(file('drizzle/'+tag+'.sql','utf8'))
function prepare(sql,args=[]){
 const stmt=db.prepare(sql)
 return {bind:(...params)=>prepare(sql,params),first:()=>stmt.get(...args)||null,all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}
}
const env={DB:{prepare,batch(stmts){
 db.exec('BEGIN')
 try{const changes=stmts.map(stmt=>stmt.run());db.exec('COMMIT');return changes}
 catch(e){db.exec('ROLLBACK');throw e}
}},BUCKET:{get:key=>store.has(key)?{body:store.get(key)}:null,async put(key,b){
 // Model delayed writes so independent submitters can overlap.
 await new Promise(resolve=>setTimeout(resolve,12));store.set(key,b.slice())
},delete:key=>store.delete(key)}}
const owner=createHash('sha256').update('owner@example.invalid').digest('hex')
const spec=localZone(rundelen),area=spec.id
const state={owner,areas:{[area]:spec}}
// The Worker reuses the built-in zip inside game.js. Verify bytes on the
// actual API, independent of the client-side package decoder.
{
 const r=await worker.fetch(new Request(origin+'/api/file?id=MMA-REACH-NEPTUNIGATAN-1'),env)
 assert.equal(r.status,200)
 assert.equal(r.headers.get('content-type'),'application/zip')
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),file('studio/neptunigatan/junction.zip'))
 console.log('PASS built-in Neptunigatan package matches the original zip')
}
{
 const r=await worker.fetch(new Request(origin+'/regions/streets-1.gz'),env)
 assert.equal(r.status,200)
 assert.equal(r.headers.get('content-type'),'application/gzip')
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),file('src/malmo/street-offers.gz'))
 console.log('PASS lazy regional street index matches the offline audit')
}
const timings=[]
async function request(path,browser,body,expected=200,extra={},custom=false){
 const headers={origin,'x-junction':'16','x-visit':browser.id,...extra}
 if(browser.user){
   headers['oai-authenticated-user-id']=browser.user
   headers['oai-authenticated-user-email']=browser.user+'@example.invalid'
 }
 if(body)headers['content-type']=body instanceof Uint8Array?'application/zip':'application/json'
 const req=new Request(origin+path,{headers,method:body?'POST':'GET',body:body instanceof Uint8Array?body:body?JSON.stringify(body):undefined})
 const start=performance.now()
 const r=await (custom?api(req,env,state):worker.fetch(req,env))
 const bytes=await r.arrayBuffer()
 timings.push(performance.now()-start)
 assert([expected].flat().includes(r.status),path+' '+r.status+' expected '+expected)
 return {status:r.status,tag:r.headers.get('etag'),size:bytes.byteLength,
   json:r.headers.get('content-type')?.includes('application/json')?JSON.parse(new TextDecoder().decode(bytes)):null}
}
const readers=Array.from({length:24},(_,i)=>({id:crypto.randomUUID(),user:i%3===0?'user'+i:null,handle:'Tester'+i}))
const admin={id:crypto.randomUUID(),user:'owner'}
for(const path of ["/robots.txt","/sitemap.xml"])await request(path,readers[1])
const entry=await (await worker.fetch(new Request(origin+'/'),env)).text()
assert.match(entry,/Base Reality/)
assert(!entry.includes('/source.zip'))
assert(entry.includes('<source media="(orientation: portrait)" srcset="/api/loading?shape=tall"><img src="/api/loading?shape=wide"'))
const shapes=['wide','tall']
for(const shape of shapes){
 const response=await worker.fetch(new Request(origin+'/api/loading?shape='+shape),env)
 assert.equal(response.status,200)
 if(response.headers.get('content-type')==='image/webp')assert.deepEqual(Buffer.from(await response.arrayBuffer()),file('covers/'+shape+'.webp'))
 else assert.equal(response.headers.get('content-type'),'image/gif')
}
console.log('PASS responsive title and loading routes')
const check=await worker.fetch(new Request(origin+'/session-active'),{})
assert.equal(check.headers.get('cache-control'),'no-store')
assert.equal(await check.text(),JSON.parse(file('package.json','utf8')).version)
console.log('PASS next launch release check without database or cookies')
const source=await worker.fetch(new Request(origin+'/source.zip'),env)
const zipped=Buffer.from(await source.arrayBuffer())
assert.equal(source.headers.get('etag'),'"'+createHash('sha256').update(zipped).digest('hex')+'"')
execFileSync('python3',['-c',`import io,sys,zipfile,pathlib
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
files=pathlib.Path('tools/source-files.txt').read_text().splitlines()
assert z.namelist()==['malmo-junction/'+f for f in files]
for f in files:
 assert z.read('malmo-junction/'+f)==pathlib.Path(f).read_bytes()
assert not any(f.startswith(('.openai/', 'dist/', 'covers/')) or f.endswith(('photo-review.json','owner.sha256')) for f in files)
`],{input:zipped})
console.log('PASS source archive matches public files',zipped.length)
const panel=async()=> (await request('/api/admin',admin,null,200,{},true)).json
await Promise.all(readers.filter(p=>p.user).map(p=>request('/api/profile',p,{handle:p.handle,color:'blue'})))
await request('/api/admin',readers[0],null,403)
await request('/api/admin',readers[1],null,401)
let cold=0,repeat=0
for(let round=0;round<3;round++){
 await Promise.all(readers.map(async(p,i)=>{
   const page=await request('/',p)
   assert(page.size>1000)
   const [js,css]=await Promise.all(['/game.js','/style.css'].map(path=>request(path,p,null,[200,304],p[path]?{'if-none-match':p[path]}:{})))
   if(round===0){assert(js.size>1000000);cold+=js.size+css.size}
   else repeat+=js.size+css.size
   p['/game.js']=js.tag;p['/style.css']=css.tag
   const [w]=await Promise.all([request('/api/world',p),request('/api/event',p,{kind:'visit'})])
   assert.equal(w.json.profile?.handle,p.user?p.handle:undefined)
   assert.equal(w.json.admin,false)
   const actions=['ready','map','drive',...(i%2===0?['kit']:[]),...(i%4===0?['upload','preview','shared']:[])]
   await Promise.all(actions.map(kind=>request('/api/event',p,{kind})))
 }))
}
await request('/api/live',readers[0],null,403)
await request('/api/live',readers[1],null,401)
for(const p of readers.slice(0,3))await request('/api/event',p,{kind:'presence'})
await request('/api/event',{id:readers[0].id},{kind:'presence'})
for(let i=0;i<4;i++)await request('/api/event',readers[0],{kind:'playing'})
await request('/api/event',readers[1],{kind:'found_roof'})
await request('/api/event',readers[3],{kind:'found_roof'})
await request('/api/event',readers[0],{kind:'health_frame',area:'v28.0.0.tall.street.draw.RangeError.L4135.C12'})
await request('/api/event',readers[0],{kind:'health_frame',area:'v28.0.0.tall.street.draw.arbitrary'},400)
await request('/api/event',readers[0],{kind:'health_gap',area:'v27.0.0.wide.aim'})
await request('/api/event',readers[1],{kind:'health_error',area:'unexpected'},400)
const live=async()=> (await request('/api/live',admin,null,200,{},true)).json.browsers
assert.equal(await live(),3)
db.exec("UPDATE activity SET last=last-76000 WHERE kind='presence'")
assert.equal(await live(),0)
const stats=await panel()
assert.equal(stats.engagement.players,3)
assert.equal(stats.engagement.minute,1)
assert.equal(stats.engagement.ticks,4)
assert.equal(stats.discovery[0].people,1)
for(const key of ['health_gap','health_frame'])assert(stats.health.some(e=>e.kind===key))
console.log('PASS owner-only live count, expiry, engagement, discovery and health')
assert.equal(stats.stats.find(r=>r.kind==='visit').total,72)
assert.equal(stats.stats.find(r=>r.kind==='shared').people,6)
assert.deepEqual(['visitors','ready','map','kit','upload','preview'].map(k=>stats.funnel[k]),[24,24,24,12,6,6])
for(const p of readers.filter(p=>p.user))assert.equal((await request('/api/world',p)).json.profile.xp,30)
console.log('PASS 24 concurrent browser IDs, three waves, 8 signed-in profiles, 72 visits, deduplicated analytics and XP')
console.log('Static bytes, wave one and both repeat waves',cold,repeat)
const dir=mkdtempSync(join(tmpdir(),'junction-launch-'))
let bytes
try{
 const html=join(dir,'stockholm.html')
 execFileSync(process.execPath,['tools/standalone.mjs',html,'--stockholm'])
 const single=file(html,'utf8')
 assert(!entry.includes('data-preview-area'))
 assert(single.includes('<body data-preview-area="STO-SERGELS-TORG">'))
 assert(single.includes('<script>'+file('dist/game.js','utf8').replace(/<\/script/gi,m=>'<\\/'+m.slice(2))+'</script>'))
 assert(!single.includes('/api/loading?shape='))
 console.log('PASS standalone Stockholm entry uses the same game and leaves the hosted landing unchanged')
 const path=join(dir,'fixture.zip')
 execFileSync(process.execPath,['tools/verify-original.mjs',path])
 bytes=file(path)
}finally{rmSync(dir,{recursive:true,force:true})}
const creators=readers.filter(p=>p.user)
const claims=await Promise.all(creators.map(p=>request('/api/submit?id='+area,p,bytes,[200,409])))
assert.equal(claims.filter(r=>r.status===200).length,1)
assert.equal(store.size,1)
const url='/api/file?id='+area
await Promise.all(readers.map(async p=>{const f=await request(url,p);assert.equal(f.size,bytes.length);p.fileTag=f.tag}))
assert(readers[1].fileTag)
await request(url,readers[1],null,304,{'if-none-match':readers[1].fileTag})
const first=(await panel()).places[0]
assert.equal(first.status,'unverified')
assert.equal(first.handle,creators[claims.findIndex(r=>r.status===200)].handle)
const moderate=status=>request('/api/moderate?id='+area,admin,{created:first.created,status},200,{},true)
await moderate('verified')
await moderate('removed')
await request(url,readers[1],null,404,{'if-none-match':readers[1].fileTag||'*'})
assert.equal(store.size,0)
console.log('PASS 8 creators, one winner, 7 conflicts, 24 readers, verification, removal and storage cleanup')
const fixture=await readScene(new Request(origin,{method:'POST',headers:{'Content-Type':'application/zip'},body:bytes}),true)
// The winner of the earlier claim is nondeterministic. Its removed submission
// still consumes one daily slot. Check both cases regardless of claim order.
for(const [status,available] of [[409,5],[200,4]]){
 const author=creators[claims.findIndex(r=>r.status===status)]
 const before=store.size
 const quota=await Promise.all(Array.from({length:7},(_,i)=>{
   const id='test-'+status+'-'+i
   state.areas[id]={...spec,id}
   const body=storeZip({'scene.json':JSON.stringify({...fixture,area:id})})
   return request('/api/submit?id='+id,author,body,[200,429],{},true)
 }))
 assert.equal(quota.filter(q=>q.status===200).length,available)
 assert.equal(store.size,before+available)
 console.log('PASS concurrent submissions with',available,'slots left')
}
assert.equal(repeat,0,'Repeat visits downloaded the static bundles again')
console.log('PASS',timings.length,'local requests, p95',timings.sort((a,b)=>a-b)[Math.floor(timings.length*.95)].toFixed(1),'ms, including body reads, excluding network')
// Exercise both sides of the owner gate, an atomic replacement, and failed updates.
// A short mock VP8 header is enough for the container checks in this unit test.
function cover(w,h){
 const frame=Buffer.alloc(32)
 frame.write('RIFF');frame.writeUInt32LE(24,4);frame.write('WEBPVP8 ',8)
 frame.writeUInt32LE(12,16);frame.set([157,1,42],23)
 frame.writeUInt16LE(w,26);frame.writeUInt16LE(h,28)
 return frame
}
const wide=cover(1672,941),tall=cover(941,1672)
function pair(a,b){
 const header=Buffer.alloc(4);header.writeUInt32BE(a.length)
 return Buffer.concat([header,a,b])
}
function extended(frame){
 const extra=Buffer.alloc(30)
 extra.write('VP8X');extra.writeUInt32LE(10,4);extra[8]=32
 extra.writeUIntLE(frame.readUInt16LE(26)-1,12,3)
 extra.writeUIntLE(frame.readUInt16LE(28)-1,15,3)
 extra.write('ICCP',18);extra.writeUInt32LE(3,22)
 const bytes=Buffer.concat([frame.subarray(0,12),extra,frame.subarray(12)])
 bytes.writeUInt32LE(bytes.length-8,4);return bytes
}
const send=(bytes,asOwner=true,site=origin)=>api(new Request(origin+'/api/loading',{method:'POST',headers:{origin:site,'x-junction':'16','content-type':'application/octet-stream','oai-authenticated-user-id':'member','oai-authenticated-user-email':asOwner?'owner@example.invalid':'other@example.invalid'},body:bytes}),env,state)
assert.equal((await send(pair(wide,tall),false)).status,403)
assert.equal((await send(pair(wide,tall),true,'https://other.invalid')).status,403)
assert.equal((await send(pair(wide,tall))).status,200)
const extendedWide=extended(wide),extendedTall=extended(tall)
assert.equal((await send(pair(extendedWide,extendedTall))).status,200)
const mismatch=extended(tall);mismatch[24]^=1
assert.equal((await send(pair(wide,mismatch))).status,400)
assert.equal((await send(pair(tall,wide))).status,400)
assert.equal((await send(pair(tall,tall))).status,400)
assert.equal((await send(pair(wide,tall).subarray(0,39))).status,400)
for(const [shape,expected] of [['wide',extendedWide],['tall',extendedTall]]){
 const res=await worker.fetch(new Request(origin+'/api/loading?shape='+shape),env)
 assert.equal(res.headers.get('content-type'),'image/webp')
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),expected)
}
console.log('PASS owner-only image publishing, no partial updates, matching orientation')
{
 // A desktop touch screen and a mobile keyboard must stay on their original
 // platforms. Exercise repeated activity and sign-in on the same browser ID.
 const desk={id:crypto.randomUUID()},phone={id:crypto.randomUUID()}
 const signal=(browser,platform,input,kind)=>request('/api/event',browser,{platform,input,kind})
 const deskEvent=(kind,input='keyboard')=>signal(desk,'desktop',input,kind)
 const phoneEvent=(kind,input='touch')=>signal(phone,'mobile',input,kind)
 for(const b of [desk,phone]){
   for(const body of [{kind:'map',platform:'desktop'},{kind:'map',input:'touch'},
     {kind:'map',area:'ui.desktop.keyboard'},{kind:'input_used',platform:'device123',input:'mouse'},
     {kind:'first_move',platform:'desktop',input:'W'},
     {kind:'spawn',platform:'mobile',input:'touch',area:'core'},
     {kind:'help',area:'core',platform:'desktop',input:'keyboard'}])
      await request('/api/event',b,body,400)
 }
 await deskEvent('visit','unknown')
 await deskEvent('input_used','keyboard')
 await deskEvent('map','mouse')
 await deskEvent('first_move')
 await deskEvent('playing')
 await deskEvent('help','touch')
 await deskEvent('expand','mouse')
 await signal({...desk,user:'formerGuest'},'desktop','mouse','map')
 for(const kind of ['visit','ready','map','help','expand','first_move','playing','playing'])
   await phoneEvent(kind,kind==='visit'?'unknown':'touch')
 await phoneEvent('map','keyboard')
 const {controls,recent}=await panel()
 const lookup=(axis,name)=>controls.find(r=>r.dimension===axis&&r.bucket===name)
 const values=(axis,name)=>{
   const {browsers,moved,maps,expands,helps,activeSeconds}=lookup(axis,name)
   return [browsers,moved,maps,expands,helps,activeSeconds]
 }
 assert.deepEqual(values('platform','desktop'),[1,1,1,1,1,15])
 assert.deepEqual(values('platform','mobile'),[1,1,1,1,1,30])
 assert.deepEqual(values('input','mouse'),[1,0,1,1,0,0])
 assert.deepEqual(values('input','keyboard'),[2,1,1,0,0,15])
 assert.deepEqual(values('input','touch'),[2,1,1,1,2,30])
 assert(lookup('platform','unknown')?.browsers>0) // old clients
 assert(!lookup('input','unknown'))
 assert(!recent.some(r=>r.area.startsWith('ui.')))
 const empty=await request('/api/admin?from=2001-01-01&to=2001-01-01',admin,null,200,{},true)
 assert.deepEqual(empty.json.controls,[])
 console.log('PASS dashboard deduplicates browser IDs across sign-in, separates platform and input, validates enums and accepts older clients')
}
db.close()
