import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {library} from '../../src/creator/library.js'
import {prefabs} from '../../src/creator/contract.js'
import {setup} from './env.mjs'
import {siteFor,geoOverlap,selectionKey,project,local,blockSelection} from '../../src/creator/site.js'
import {checkPackage,strip} from '../../src/creator/contract.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {sampleSelections,template} from '../../src/creator/examples.js'
import {legacyGuard} from '../../worker/creator.js'
const {db,env,state,atlas,send}=setup()
const A=crypto.randomUUID(),B=crypto.randomUUID(),C=crypto.randomUUID()
const alice='maker1',bob='maker2'
const samples=Object.fromEntries(Object.entries(sampleSelections).map(([id,v])=>[id,siteFor(atlas,v)]))
const join=samples.pildammsvagen,room=samples['turning-torso'],standalone=samples.husavik,pad=samples['garden-radio']
const report=(a,b)=>console.log('PASS',a,b||'')
async function ask(expected,op,user,body,visitor){
  const [code,value]=await send('creator/'+op,user,body,visitor)
  assert.equal(code,expected,op+': '+JSON.stringify(value).slice(0,460))
  return value
}
for(const [name,mesh] of Object.entries(library())){
  const cost=mesh.parts.reduce((n,p)=>n+({drum:48,box:12,orb:80,gable:8})[p.shape],0)
  assert(cost<=mesh.triangles,name+' triangles')
  assert.equal(mesh.parts.length,prefabs[name][4],name+' parts')
  for(const p of mesh.parts)if(p.bone)assert(mesh.rig[p.bone],name+' bone '+p.bone)
}
report('all prefab parts, rigs and geometry costs')
for(const [city,c] of Object.entries(atlas.cities)){
  let n=0
  for(const key of Object.keys(c.extensions)){
    const s=siteFor(atlas,{kind:'extension',city,key})
    const t=checkPackage(template(s),s)
    const street=nativePlan(s,{},'Connected street')
    assert.deepEqual(checkPackage(street,s,false).repairs,[])
    if(s.joins.some(j=>j.kind==='road'&&Math.abs(j.x-8*j.dx/j.dz+2.02*j.dx)<s.bounds[2])){
      assert.throws(()=>checkPackage({...street,street:{...street.street,lanes:[]}},s,false),/Continue/)
    }
    for(const j of t.package.joins){
      for(const [x,z] of strip(j))assert.ok(Math.abs(x)<s.bounds[2]+.01&&z<=0&&z>=-8)
      const [x,z]=project(s.game,[j.x,j.z])
      const [u,v]=c.connections[j.id.split('.')[1]].xz
      assert(Math.hypot(x-u,z-v)<.002)
      const p=local(s.geo,project(s.geo,[1,-3]))
      assert(Math.hypot(p[0]-1,p[1]+3)<.00001)
      n++
    }
  }
  report(city+' snapped street endpoints / eligible sites',n+' / '+Object.keys(c.extensions).length)
}
for(const size of [36,60,96,120]){
  const site=siteFor(atlas,{kind:'area',lon:-1.84,lat:53,size})
  checkPackage(template(site),site)
}
for(const site of Object.values(samples))assert(checkPackage(template(site),site).stats.walkable>14)
const kiosk=template(join)
kiosk.joins[0].x+=.14
const fixed=checkPackage(kiosk,join)
assert(fixed.repairs.length===1)
assert.equal(kiosk.joins[0].x,.14)
assert.deepEqual(fixed.package,template(join))
assert.equal(checkPackage(fixed.package,join,false).repairs.length,0)
const deny=(s,fn,re)=>{
  const upload=structuredClone(template(s))
  fn(upload)
  assert.throws(()=>checkPackage(upload,s),re)
}
deny(join,p=>p.joins[0].x+=.161,/cannot be joined/)
deny(join,p=>p.joins[0].level+=.2,/cannot be joined/)
deny(join,p=>p.joins[0].grade=.7,/cannot be joined/)
deny(join,p=>p.joins[0].width+=1,/cannot be joined/)
deny(join,p=>p.joins[0].dx=-1,/cannot be joined/)
deny(join,p=>p.joins.pop(),/connections/)
deny(join,p=>p.objects[0].z=-4,/approach/)
deny(room,p=>Object.assign(p.objects[0],{x:0,z:1.55}),/entry aisle/)
deny(room,p=>Object.assign(p.objects[0],{x:-1.41,z:-1.4}),/stairs/)
deny(room,p=>Object.assign(p.objects[0],{x:1.63,z:-2.42}),/lift/)
deny(room,p=>p.objects[0].primary.onTap='run()' ,/unsupported/)
deny(room,p=>p.objects[0].x=7,/valid/)
deny(room,p=>p.objects[0].color='url(test)',/color/)
deny(room,p=>p.objects[0].primary.label='<svg>',/short verb/)
deny(room,p=>p.objects[0].mesh='constructor',/unknown mesh/)
deny(room,p=>p.objects[0].mesh='__proto__',/unknown mesh/)
deny(pad,p=>p.objects[0].script='fetch()' ,/unsupported/)
deny(room,p=>p.meshes[0].parts[0].center=[0,5e5,1],/rest/)
deny(room,p=>p.objects=Array.from({length:22},()=>p.objects[0]),/Use 1/)
deny(room,p=>Object.assign(p.objects[0],{x:-1.9,z:.45}),/touches/)
{
 const free=template(standalone)
 for(const o of free.objects)if(o.primary)delete o.primary.leadsTo
 assert.equal(checkPackage(free,standalone).stats.links,0)
}
deny(standalone,p=>p.objects[0].primary.leadsTo='absent',/different reachable/)
deny(standalone,p=>{
  // A solid wall across the site. No object overlaps or leaves the polygon.
  // The target behind it can only fail the reachability test.
  p.meshes.push({id:'fence',parts:[{shape:'box',size:[14.7,1.8,.4],center:[0,.9,0],color:'#cccccc'}]})
  p.objects=p.objects.slice(0,4)
  for(const [i,x] of [-22.3,-7.43,7.43,22.3].entries())
    p.objects.push({id:'f'+i,mesh:'fence',x,z:6,turn:0})
},/No clear path to beacon/)
const one=template(room)
one.objects.length=1;delete one.objects[0].primary.leadsTo
assert.equal(checkPackage(one,room).stats.actions,1)
report('small repair rechecked, fixed door/aisle, limits, typed meshes, script rejection, one-action studio')
assert.throws(()=>siteFor(atlas,{kind:'area',lon:12.99891,lat:55.60888,size:36}),/Inside/)
assert.throws(()=>siteFor(atlas,{kind:'area',lon:18.065,lat:59.3325,size:60}),/Inside/)
assert.throws(()=>siteFor(atlas,{kind:'infill',city:'malmo',key:'0_0'}),/empty/)
assert.throws(()=>siteFor(atlas,{kind:'interior',city:'malmo',key:'__proto__'}),/eligible/)
const remote=(lon,lat,size=36)=>siteFor(atlas,{kind:'area',lon,lat,size})
assert(geoOverlap(remote(-179.99995,19).ring,remote(179.99995,19).ring))
assert(!geoOverlap(remote(-150,19).ring,remote(150,19).ring))
assert(!geoOverlap(remote(0,19).ring,remote(179.9999,19).ring))
report('protected outlines, dateline, invalid slot and empty-site checks')
const notice={selection:standalone.selection}
const n=await ask(200,'notice',null,notice,A)
assert.equal(n.until,null)
assert.equal((await ask(200,'notice',null,notice,A)).until,n.until)
assert.equal((await ask(200,'notice',null,{selection:remote(standalone.mark[0],standalone.mark[1],36).selection},B)).warning,undefined)
assert.equal((await ask(200,'catalog',null,null,A)).notices.length,0)
assert.equal((await ask(200,'catalog',null,null,B)).notices.length,0)
assert.equal(db.prepare("SELECT count(*) n FROM creator_kits WHERE footprint != '{}' OR length(selection) != 64").get().n,0)
assert.equal(db.prepare("SELECT count(*) n FROM geographic_reservations").get().n,0)
db.exec('UPDATE creator_kits SET issued=issued-86400001')
assert.equal((await ask(200,'catalog',null,null,B)).notices.length,0)
const old=await ask(200,'notice',null,notice,A)
assert.equal(old.until,null)
const d=await ask(200,'notice',null,notice,B)
assert(!d.warning)
await ask(200,'notice',null,{...notice,acknowledge:true},C)
report('guest kit without claim, raw boundary or public notice, old issuance preserved')
const candidate={package:template(standalone)}
await ask(401,'publish',null,candidate,A)
await ask(403,'publish',alice,candidate,A)
assert.equal((await send('profile',alice,{handle:'BayMaker',color:'mint'},A))[0],200)
assert.equal((await send('profile',bob,{handle:'KlaraArt',color:'blue'},B))[0],200)
await ask(400,'publish',alice,{package:kiosk},A)
await ask(400,'publish',alice,{package:{...one,script:'x'}},A)
const race=await Promise.all([send('creator/publish',alice,candidate,A),send('creator/publish',bob,{package:template(remote(standalone.mark[0]+.00008,standalone.mark[1]))},B)])
assert.deepEqual(race.map(r=>r[0]).sort(),[200,409])
const [user,other,id]=race[0][0]===200?[alice,bob,race[0][1].id]:[bob,alice,race[1][1].id]
const read='play?id='+id,revise='publish?id='+id
const f=await ask(200,read)
assert.equal(f.place.own,false)
assert.equal(f.place.detail,'approximate')
assert.equal(f.place.rev,1);assert(!('uid' in f.place));assert(!('email' in f.place))
assert((await ask(200,read,user)).place.own)
await ask(403,revise,other,{revision:1,package:f.package},B)
await ask(409,revise,user,{revision:1,package:one},A)
await ask(400,revise,user,{revision:1,package:{...f.package,objects:[]}},A)
assert.equal((await ask(200,read)).place.rev,1)
const update={id,revision:1}
const carried={...f.package,name:'Revision 2',update}
await ask(409,'publish',user,{package:carried},C)
await ask(409,revise,user,{revision:1,package:{...carried,update:{id:'another',revision:1}}},C)
await ask(403,revise,other,{revision:1,package:carried},C)
const edit=await ask(200,revise,user,{revision:1,package:carried},C)
assert(!('update' in (await ask(200,read)).package))
await ask(409,revise,user,{revision:2,package:carried},A)
report('portable updates preserve the source revision, ownership and original link')
assert.equal(edit.href,'/?build='+id)
assert.equal((await ask(200,read)).place.name,'Revision 2')
await ask(409,revise,user,{revision:1,package:f.package},A)
await ask(403,'history?id='+id,other)
assert.equal((await ask(200,'history?id='+id,user)).versions.length,2)
const rollback='rollback?id='+id
await ask(403,rollback,other,{revision:2,to:1},B)
assert.equal((await ask(200,rollback,user,{revision:2,to:1},A)).rev,3)
assert.equal((await ask(200,read)).place.name,f.package.name)
await ask(200,'report?id='+id,null,{reason:'Obstruction',rev:3},B)
await ask(200,'report?id='+id,null,{reason:'Obstruction',rev:3},B)
await ask(200,'upload',null,{category:'area'},A)
await ask(200,'upload',null,{category:'interior'},A)
report('first valid overlapping write wins, sign-in boundary, anonymous play, stable update, previous version, rollback, report')
const [street,infill,inside]=await Promise.all([fixed.package,template(pad),one].map(pkg=>ask(200,'publish',alice,{package:pkg},A)))
assert.equal((await ask(200,'play?id='+inside.id)).package.selection.key,room.key)
await ask(409,'publish',bob,{package:template(room)},B)
assert.equal((await ask(200,'catalog',null,null,C)).places.length,4)
const q=env.DB.prepare,rows=async s=>q(s).all().then(r=>r.results)
const legacy={id:'X',label:'Earlier workshop',ll:standalone.mark,boundary:[[-20,-20],[20,-20],[20,20],[-20,20]]}
state.areas.X=legacy
assert((await legacyGuard(q,rows,state.areas,'X')).conflict)
assert((await legacyGuard(q,rows,state.areas,'MMA-REACH-NEPTUNIGATAN-1',[{place:{kind:'interior',key:'MMA-REACH-NEPTUNIGATAN-1.entry.0'}}])).conflict)
const legacy2={...legacy,id:'Y',ll:[21.32,61]}
state.areas.Y=legacy2
db.exec("INSERT INTO places VALUES('Y','Earlier workshop','existing','filename',2,'verified',2000)")
await ask(409,'publish',alice,{package:template(remote(...legacy2.ll))},A)
const normal=state.owner
state.owner='preview:'+createHash('sha256').update('br-preview:'+normal).digest('hex')
assert.equal((await send('admin',null))[0],401)
assert.equal((await send('admin',alice))[0],403)
const metrics=(await send('admin','curator'))[1].creator
state.owner=normal
assert.equal(metrics.groups[0].published,3)
assert.equal(metrics.groups[1].published,1)
assert.equal(metrics.groups[0].updates,1)
assert.equal(metrics.groups[0].rollbacks,1)
assert.equal(metrics.groups[1].uploads,1)
assert.equal(metrics.reports.length,1)
report('parallel non-overlap, earlier projects protected both ways, dashboard',metrics.groups)
const postal='MMA-REACH-NEPTUNIGATAN-1',parcel={kind:'interior',city:'malmo',key:postal+'.entry.0'}
assert(!Object.hasOwn(atlas.cities.malmo.doors,'mma.443868.-2047.-15013'))
const postKit=template(siteFor(atlas,parcel))
db.exec("INSERT INTO places VALUES('"+postal+"','Previous entry','existing','',0,'removed',0)")
await ask(409,'publish',alice,{package:postKit},A)
db.exec("DELETE FROM places WHERE id='"+postal+"'")
await ask(200,'publish',alice,{package:postKit},A)
assert((await legacyGuard(q,rows,state.areas,postal)).conflict)
assert.equal((await send('moderate?id='+postal,'curator',{status:'removed',created:0}))[0],409)
report('mounted kit doors replace hidden doors and protect the owning street in both directions')

// Two disjoint claims fit inside the same computation envelope. Only
// their actual footprints determine notices and ownership.
const custom=ring=>siteFor(atlas,blockSelection([4.75,52.4],ring))
const shape=custom([[-19,-18],[44,-18],[44,6],[9,6],[9,41],[-19,41]])
const pkgFor=site=>nativePlan(site,{lookup:'unavailable',vectors:[]},'Test block')
const saved=await ask(200,'publish',alice,{package:pkgFor(shape)},A)
const savedPlay='play?id='+saved.id
assert.deepEqual((await ask(200,savedPlay)).package.selection,shape.selection)
const pocket=siteFor(atlas,blockSelection(project(shape.geo,[26,23]),[[-12,-11],[13,-11],[13,11],[-12,11]]))
await ask(200,'publish',bob,{package:pkgFor(pocket)},B)
await ask(409,'publish',bob,{package:pkgFor(shape)},B)
const reshape=custom([[-19,-18],[44,-18],[44,6],[8,6],[8,41],[-19,41]])
await ask(409,'publish?id='+saved.id,alice,{revision:1,package:pkgFor(reshape)},A)
assert.deepEqual((await ask(200,savedPlay)).package.selection,shape.selection)
report('exact street claims, a clear pocket, overlap and update protection')
db.close()
