import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {readFileSync as file,mkdtempSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {localCandidates} from '../src/generation.js'
import {api} from '../worker/api.js'
import worker from '../dist/server/index.js'
import {readReach} from '../src/neptuni.js'
import {renderNeptuni} from '../src/neptuni-render.js'
import {objectActions} from '../src/art-actions.js'
import {landingHealth,lookout} from '../src/loft.js'
import {transfer,kick,land} from '../src/vehicle-air.js'
import {Driver} from '../src/control.js'
import {localZone} from '../src/world-atlas.js'
import {rundelen} from '../src/rundelen.js'
import {readDistrict,makeDistrict} from '../src/world-kits.js'
const db=new DatabaseSync(':memory:'),store=new Map()
for(const {tag} of JSON.parse(file('drizzle/meta/_journal.json','utf8')).entries)db.exec(file('drizzle/'+tag+'.sql','utf8'))
function prepare(sql,params=[]){
 const stmt=db.prepare(sql)
 return {bind:(...args)=>prepare(sql,args),first:()=>stmt.get(...params)||null,all:()=>({results:stmt.all(...params)}),run:()=>({meta:stmt.run(...params)})}
}
const env={DB:{prepare,batch:stmts=>stmts.map(stmt=>stmt.run())},BUCKET:{get:file=>store.has(file)?{body:store.get(file)}:null,put:(file,b)=>store.set(file,b),delete:file=>store.delete(file)}}
const owner=createHash('sha256').update('owner@example.invalid').digest('hex')
const spec=localZone(rundelen),area=spec.id
const state={owner,areas:{[area]:spec}}
const files=file('studio/neptunigatan/junction.zip')
const origin='https://test.invalid'
const visitor=crypto.randomUUID()
function fake(path,user,body,foreign){
 const headers={origin:foreign?'https://other.invalid':origin,'x-junction':'16','x-visit':visitor,'Content-Type':body instanceof Uint8Array?'application/zip':'application/json'}
 if(user){headers['oai-authenticated-user-id']=user;headers['oai-authenticated-user-email']=user+'@example.invalid'}
 return new Request(origin+'/api/'+path,{method:body?'POST':'GET',headers,body:body instanceof Uint8Array?body:JSON.stringify(body)})
}
const run=(path,user,body,foreign)=>api(fake(path,user,body,foreign),env,state)
assert.equal((await run('admin')).status,401)
assert.equal((await run('admin','guest')).status,403)
assert.equal((await run('moderate?id='+area,'guest',{status:'removed'})).status,403)
assert.equal((await run('profile','owner',{handle:'Alice',color:'mint'},true)).status,403)
assert.equal((await run('profile','creator',{handle:'Alice',color:'blue'})).status,200)
assert.equal((await run('profile','other',{handle:'alice',color:'mint'})).status,409)
assert.equal((await run('profile','creator',{handle:'<b>',color:'blue'})).status,400)
for(const kind of ['visit','ready','map','kit','upload','preview','shared','referral','drive','roof'])await run('event','creator',{kind})
for(let i=0;i<500;i++)await run('event','creator',{kind:'map'})
const dir=mkdtempSync(join(tmpdir(),'mj16-fixture-'))
let block
try {
 const path=join(dir,'fixture.zip')
 execFileSync(process.execPath,['tools/verify-original.mjs',path])
 block=file(path)
} finally {rmSync(dir,{recursive:true,force:true})}
assert.equal((await run('submit?id='+area,'creator',files)).status,400)
const infill=localCandidates(JSON.parse(gunzipSync(file('src/infill.gz'))))
for(const id of [infill.find(z=>z.optional).id,'W-LON-0','W-SE0-7']){
 const bad=await worker.fetch(fake('submit?id='+id,'creator',files),env)
 assert.equal(bad.status,400)
 assert.match((await bad.json()).error,/validation failed/i)
}
const request=()=>worker.fetch(fake('submit?id='+area,'creator',block),env)
const race=await Promise.all([request(),request(),request()])
assert.deepEqual(race.map(r=>r.status).sort(),[200,409,409])
assert.equal(store.size,1)
const list=await (await run('world','creator')).json()
assert.equal(list.places[0].status,'unverified')
assert.equal(list.profile.xp,135)
assert.equal(list.profile.color,'blue')
const {created}=list.places[0]
const get=await run('file?id='+area)
const merged=makeDistrict(await readDistrict(spec,new Uint8Array(await get.arrayBuffer())),0)
assert.deepEqual(merged.center,[443,-289])
assert(merged.corners.every((p,i)=>p.every((v,j)=>Math.abs(v-rundelen.rings[0][i][j])<.01)))
assert.equal((await run('moderate?id='+area,'owner',{status:'verified',created})).status,200)
const panel=await (await run('admin','owner')).json()
assert(panel.recent.some(row=>row.kind==='submitted'&&row.handle==='Alice'))
assert.equal(panel.stats.find(s=>s.kind==='map').people,1)
assert.equal(panel.stats.find(s=>s.kind==='map').total,501)
assert.equal(panel.places[0].status,'verified')
assert.equal(panel.funnel.submitted,1)
assert.equal((await run('moderate?id='+area,'owner',{status:'removed',created})).status,200)
assert.equal(store.size,0)
assert.equal((await run('file?id='+area)).status,404)
for(const url of ['/admin','/admin/','/admin.html','/admin.js','/admin-insights.js','/admin.css']){
 const r=await worker.fetch(new Request(origin+url),env)
 assert.equal(r.status,/css|js$/.test(url)?403:302,url)
 assert.equal((await worker.fetch(new Request(origin+url,{headers:fake('world','guest').headers}),env)).status,403)
}
assert.equal((await (await run('world','guest')).json()).account,'guest@example.invalid')
assert.equal((await (await run('world')).json()).account,null)
for(const url of ['/','/game.js','/style.css','/api/world','/api/file?id=MMA-REACH-NEPTUNIGATAN-1']){
 const r=await worker.fetch(new Request(origin+url),env);assert.equal(r.status,200,url);assert((await r.arrayBuffer()).byteLength>12)
}
console.log('PASS profile, permissions, 510 events, unique counts, 3 concurrent uploads, join, verify, remove and Worker routes')
const build=await readReach(files)
const signal=objectActions();signal.add(build.art)
const buttons=build.art.children.filter(m=>m.userData.rule?.tap==='request')
assert.equal(buttons.length,6)
const walk=build.art.children.find(m=>m.userData.signal==='walk')
for(let i=0;i<200;i++){
 signal.update(.05);assert(!walk.userData.lit)
 signal.play(buttons[i%6],true)
 for(let tick=0;tick<43;tick++)signal.update(.05)
 assert(walk.userData.lit)
 for(let tick=0;tick<157;tick++)signal.update(.05)
}
console.log('PASS 200 crossing requests')
for(let i=0;i<10000;i++){
 const a={vx:3+i%22,vz:0,bus:i%2===0},b={vx:0,vz:0,x:0,z:0,length:4,width:2,yawRate:0,bus:i%5===1,bike:i%5===3,rest:0,airTime:0,alt:0}
 const force=transfer(a,b,1,0,0,i%5-2)
 kick(b,force,1,.6)
 for(let j=0;j<240&&b.airTime;j++)land(b,1/100)
 assert(b.airTime===0&&b.alt===0&&b.vx>0&&Number.isFinite(b.yawRate))
}
const driver=new Driver();driver.scoped=true;driver.right={id:1,x:0,y:0};driver.move(1,0,900,20)
assert(Math.abs(.074-driver.pitch-Math.PI/2)<1e-6)
driver.move(1,0,-900,40);assert(Math.abs(.074-driver.pitch+Math.PI/2)<1e-6)
console.log('PASS 10000 mixed impacts, settling and both vertical extremes')
import {parkBus,doorPoint} from '../src/transit.js'
import {Group} from 'three'
const bus={x:22,z:17,mesh:new Group(),tail:new Group(),joint:new Group(),spans:Array.from({length:10},()=>({})),lift:0,roll:0,nose:0,pitch:0,spin:0}
for(let n=0;n<2000;n++){
 bus.angle=n*.01;bus.bend=Math.sin(n*.012)*.8
 parkBus(bus)
 assert(bus.spans.every(s=>Number.isFinite(s.x+s.z+s.w+s.d)&&s.w>0&&s.d>0))
 for(const u of [7.84,2.81,-3.08,-7.09]){
   const a=doorPoint(bus,u,1.34),b=doorPoint(bus,u,-1.34)
   assert(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-2.68)<1e-6)
 }
}
console.log('PASS 2000 articulated bus poses, collision spans and four doors')
