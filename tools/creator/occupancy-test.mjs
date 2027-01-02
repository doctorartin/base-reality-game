import {portable} from './portable.mjs'
// Synthetic practice street. Use a new private directory to keep the ZIP
// and byte-identical upload. --viewer requires a matching preview build.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync as file,writeFileSync as save} from 'node:fs'
import {registerHooks} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Group,Raycaster,Scene,Vector3} from 'three'
import {setup} from './env.mjs'
import {survey} from './district-sample.mjs'
import {siteFor} from '../../src/creator/site.js'
import {checkPackage} from '../../src/creator/contract.js'
import {sampleSelections,template} from '../../src/creator/examples.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {creatorBuildings} from '../../src/creator/occupancy.js'
import {makeNavigation,acceptsBuild,readBuildUrl} from '../../src/creator/delivery-protocol.js'
import {engines,makeKit,viewerSnapshot,interiorMap} from '../../src/creator/kit.js'
import {canBuildInterior,streetInterior,interiorEdit} from '../../src/creator/buildings.js'
import {kitNames} from '../../src/creator/brief.js'

const {atlas,db,req,env,send:sourceSend}=setup()
const args=process.argv.slice(2),viewer=args.includes('--viewer')
const out=args.find(s=>!s.startsWith('--'))
const cwd=out||mkdtempSync(join(tmpdir(),'br-occupancy-'))
if(out)mkdirSync(out)
const read=name=>JSON.parse(file(join(cwd,name)))
const source=portable
let core={source,license:file('LICENSE','utf8')},snapshot,send=sourceSend
globalThis.fetch=async()=>{throw Error('Network disabled for this test')}
if(viewer){
  const {default:worker}=await import('../../dist/server/index.js')
  send=async(...args)=>{
    const r=await worker.fetch(req(...args),env)
    return [r.status,await r.json()]
  }
  globalThis.fetch=path=>{
    assert(path.startsWith('/api/creator/'))
    return worker.fetch(new Request('https://playtest.invalid'+path),env)
  }
  core=await (await fetch('/api/creator/core')).json()
  assert(core.source===source&&['src/creator/construction.js','src/creator/window-rows.js','src/rooms/deformation.js','src/rooms/balconies.js','src/play/line-range.js','src/creator/occupancy.js','src/game.js','src/rooms/walk-in.js','src/rooms/level-plan.js',
    'src/rooms/shoulder-camera.js','src/lift-picker.js','src/ledges.js','src/parapets.js','src/creator/decks.js','src/play/roof-pickups.js',
    'src/rooms/surfaces.js','src/rooms/fragments.js','src/rooms/fracture.js','src/rooms/surface-cuts.js','src/rooms/contacts.js','src/rooms/strike-ray.js','docs/creator-occupancy.md'].every(k=>core.reference[k]===file(k,'utf8')),
    'Rebuild the guest Worker and client first')
  snapshot=await viewerSnapshot(core)
}
const site=siteFor(atlas,{...sampleSelections.husavik,lon:-17.34557,size:36})
const name='Connected entrances · practice',names=kitNames(name)
const map={source:'Fictional practice geometry only',lookup:'regional',vectors:[
  {geometry:'building outline',points:[[-8,-10],[8,-10],[8,5],[-8,5]],tags:{render_height:10.2}}]}
assert.equal((await send('creator/notice',null,{selection:site.selection}))[0],200)
const zip=makeKit({site,atlas,core,map,snapshot,engine:engines[0],name,deadline:'practice'})
save(join(cwd,names.kit),zip)
execFileSync('python3',['-m','zipfile','-e',names.kit,'.'],{cwd})
assert.match(file(join(cwd,'BUILD.md'),'utf8'),/shared game interiors/)
assert.equal(read('assets.json').street.occupancy.version,1)
const rules=read('assets.json').street.occupancy.surfaces
assert.deepEqual(rules.contacts,['strike','gun','pulse','vehicle'])
assert.equal(rules.entranceRequired,false)
assert.match(rules.response.glass,/partial for blasts/)
assert.match(rules.response.pulse,/irregular blast/)
assert.match(rules.response.vehicle,/low and wide/)
assert.equal(rules.generated.ground,'protected')
assert.equal(rules.generated.upperFloors,'shared')
assert.equal(rules.generated.roofs,'shared')
assert.match(rules.generated.access,/roof hatch/)
assert.match(rules.generated.access,/double tap to choose floor/)
assert.match(file(join(cwd,'FORMAT.md'),'utf8'),/Keep the hatch landing clear/)
assert.equal(rules.grapple.metres,(await import('../../src/play/line-range.js')).lineReach)
assert.match(file(join(cwd,'FORMAT.md'),'utf8'),/grapple reaches 18 m per leg/)
assert.match(file(join(cwd,'FORMAT.md'),'utf8'),/shatters a whole pane/)
assert.match(file(join(cwd,'FORMAT.md'),'utf8'),/steps through a roof hatch/)
assert.match(file(join(cwd,'FORMAT.md'),'utf8'),/pulse rockets/)
assert.match(file(join(cwd,'BUILD.md'),'utf8'),/even on a house without a door/)
const starter=read('work.json'),example=read('examples/wing.json')
assert.deepEqual(starter.selection,example.selection)
assert.equal(starter.street.houses[0].occupancy.version,1)
checkPackage(starter,site,false)
// Test the kit's own source of truth independently of the unmodified
// example below. A bare house and an explicitly configured wing use
// exactly the same package and upload path.
const options=read('examples/building.json')
const list=read('buildings.json')
assert.equal(list.version,1)
assert.equal(list.houses.length,starter.street.houses.length)
assert.equal(starter.street.houses[0].construction.deformation,'auto')
assert.deepEqual(list.construction,read('assets.json').street.construction)
assert.equal(list.shared.grapple.metres,18)
assert.deepEqual(list.houses[0].form.ring,starter.street.houses[0].ring)
assert.match(file(join(cwd,'BUILD.md'),'utf8'),/buildings.json/)
const custom=structuredClone(starter)
custom.street.houses[0]=options
checkPackage(custom,site,false)
for(const reverse of [false,true]){
  const sample=structuredClone(custom),wing=sample.street.houses[0]
  wing.construction.windows[1].edge=1
  const neighbour={ring:[[8,-5],[16,-5],[16,5],[8,5]],levels:4,height:13.6,wall:'brick',roof:'flat'}
  sample.street.houses=reverse?[neighbour,wing]:[wing,neighbour]
  assert.throws(()=>checkPackage(sample,site,false),/balcony into another wing/)
  delete wing.construction.windows[1].balconies
  checkPackage(sample,site,false)
}
save(join(cwd,'specified.json'),JSON.stringify(custom))
execFileSync(process.execPath,['finish.mjs','specified.json'],{cwd})
const configured=read('place.br.json')
assert.deepEqual(configured,custom)
const [review]=read('buildings.review.json')
assert.equal(review.thickness,.22)
assert.match(review.description,/inferred/)
assert.equal(review.deformation,'brick')
assert.equal(review.resolved[0].windows,4,'keep the centred entrance clear')
assert.equal(review.resolved[1].balconies,3)
assert.equal(review.resolved.at(-1).windows,0)
save(join(cwd,'specified.br.json'),file(join(cwd,'place.br.json')))
console.log('PASS kit schedule, versioned wing finish, reserved door and detailed window and balcony counts')
// A deterministic fixture edit *before* running the ZIP's own checker.
for(const key of ['street','meshes','objects','credit'])starter[key]=example[key]
save(join(cwd,'work.json'),JSON.stringify(starter,null,2))
execFileSync(process.execPath,['finish.mjs'],{cwd})
const bytes=file(join(cwd,'place.br.json')),pkg=JSON.parse(bytes)
assert.deepEqual(pkg,starter)
assert.equal(JSON.stringify(checkPackage(pkg,site,false).package),bytes.toString())
save(join(cwd,names.package),bytes)
console.log('PASS',viewer?'full offline client':'source checker only',join(cwd,names.package),
  createHash('sha256').update(bytes).digest('hex'))

// Use the same write boundary as a publication with a disposable DB.
const owner='tester',publish=p=>send('creator/publish',owner,{package:p})
assert.equal((await send('creator/publish',null,{package:pkg}))[0],401)
assert.equal((await send('profile',owner,{handle:'Trialmaker',color:'mint'}))[0],200)
for(const [change,error] of [
  [h=>{delete h.id;delete h.terrace},/stable house/],[h=>{delete h.doors;delete h.terrace},/existing entry/],
  [h=>h.construction={version:2},/version/],
  [h=>h.construction={version:1,deformation:'unbreakable'},/breakage material/],
  [h=>h.construction={version:1,script:'doSomething'},/unsupported/],
  [h=>h.construction={version:1,thickness:2},/thickness/],
  [h=>h.construction={version:1,description:'https://invalid.invalid'},/description/],
  [h=>h.construction={version:1,windows:[{...options.construction.windows[0],count:22}]},/overlap/],
  [h=>h.construction={version:1,windows:[{...options.construction.windows[0],edge:8}]},/valid outer ring/],
  [h=>h.construction={version:1,windows:[{...options.construction.windows[0],sill:2.9}]},/head trim/],
  [h=>h.construction={version:1,windows:[{...options.construction.windows[0],balconies:'each'}]},/above ground/],
  [h=>h.construction={version:1,windows:Array(2).fill(options.construction.windows[0])},/overlaps another/],
  [(h,o)=>o.version=2,/version/],[(h,o)=>o.damage=1,/true or false/],
  [h=>{h.roof='clay';delete h.terrace},/pitched/],[(h,o)=>o.roof=false,/walkable terrace/],
  [(h,o)=>o.rooms.push(o.rooms[0]),/distinct entrance/],
  [(h,o)=>o.rooms=Array(5).fill(o.rooms[0]),/at most 4/],
  [(h,o)=>o.rooms[0].entrance=3,/distinct entrance/],
  [(h,o)=>o.rooms[0].slot='city.0.0',/unsupported/],
  [(h,o)=>o.rooms[0].objects[0].script='bad',/unsupported/],
  [(h,o)=>o.rooms[0].objects[0].x=0,/entry aisle|spawn/],
  [(h,o)=>o.rooms[0].meshes[0].url='https://invalid.invalid',/unsupported/]
]){
  const p=structuredClone(pkg),h=p.street.houses[0]
  change(h,h.occupancy)
  assert.throws(()=>checkPackage(p,site,false),error)
  const [status,res]=await publish(p)
  assert.equal(status,400);assert.match(res.error,error)
}
const [status,saved]=await publish(pkg)
assert.equal(status,200)
const [,loaded]=await send('creator/play?id='+saved.id,null)
assert.equal(JSON.stringify(loaded.package),bytes.toString())
const update='creator/publish?id='+saved.id
const revised=structuredClone(pkg)
revised.update={id:saved.id,revision:1}
revised.street.houses[0].occupancy.damage=false
assert.equal((await send('profile','other',{handle:'AnotherTester',color:'mint'}))[0],200)
assert.equal((await send(update,'other',{package:revised,revision:1}))[0],403)
assert.equal((await send(update,owner,{package:revised,revision:1}))[0],200)
const [,latest]=await send('creator/play?id='+saved.id,null)
assert.deepEqual(latest.package.street.houses[0].occupancy.rooms,pkg.street.houses[0].occupancy.rooms)
assert.equal((await send('creator/rollback?id='+saved.id,owner,{revision:2,to:1}))[0],200)
assert.equal(JSON.stringify((await send('creator/play?id='+saved.id,null))[1].package),bytes.toString())
console.log('PASS isolated profile gate, local and server validation, unchanged readback, ownership and rollback')

// Use the ZIP's own checker on an opted-in copy, without a second viewer.
async function roomKit(site,room,edit=null){
  const {pkg:original}=room,prior=JSON.stringify(original),map=interiorMap(site,room)
  const dir=mkdtempSync(join(cwd,'room-'))
  const navigation=await makeNavigation([site],original.basis,edit||original.update,room)
  const zip=makeKit({site,atlas,core:{source,license:core.license},map,engine:engines[0],navigation,
    name:original.name,deadline:'practice',original,edit})
  assert.equal(JSON.stringify(original),prior)
  save(join(dir,'room.zip'),zip)
  execFileSync('python3',['-m','zipfile','-e','room.zip','.'],{cwd:dir})
  const get=path=>JSON.parse(file(join(dir,path)))
  const {roomTask:t}=get('site.json')
  assert.equal(t.house,room.house);assert.equal(t.entrance,room.entrance)
  assert.deepEqual(t.at,(original.street.houses[t.house].doors||[original.street.houses[t.house].entry])[t.entrance])
  assert.match(file(join(dir,'BUILD.md'),'utf8'),/Build true interior for the selected door only/)
  assert.equal(get('coverage.json').status,'doorway')
  assert.deepEqual(get('coverage.json').leads,[])
  const refs=get('references.json')
  assert.equal(refs.coordinates,t.mark[1].toFixed(7)+', '+t.mark[0].toFixed(7))
  assert(!refs.map&&!refs.imagery)
  assert(!JSON.stringify(get('map.json')).includes(room.place.id))
  const manifest=get('manifest.json')
  assert.equal(manifest.mode,'room')
  assert.deepEqual(manifest.parts[0].roomTask,t)
  assert(execFileSync(process.execPath,['start.mjs','finish'],{cwd:dir,encoding:'utf8'}).includes('Checked attachment'))
  assert(file(join(dir,'place.br.json')).equals(file(join(dir,manifest.output))))
  const output=get('place.br.json')
  assert.equal(manifest.delivery.enabled,false)
  const route=readBuildUrl(new URL(manifest.delivery.importUrl).hash)
  assert.equal(route.navigation,navigation)
  assert(await acceptsBuild(route,output))
  assert(!await acceptsBuild(route,original),'missing new entrance')
  if(edit)assert(!await acceptsBuild(route,{...output,update:{id:edit.id,revision:edit.rev+1}}),'wrong public version')
  assert.deepEqual(output,get('work.json'))
  assert.deepEqual(output,checkPackage(output,site,false).package)
  assert.deepEqual(output.selection,original.selection)
  assert.deepEqual(output.joins,original.joins)
  assert.equal(output.street.houses[t.house].occupancy.rooms[t.index].entrance,t.entrance)
  if(t.index){
    const changed=structuredClone(output),rooms=changed.street.houses[t.house].occupancy.rooms
    rooms[0].objects[0].primary.label='Accidental edit'
    checkPackage(changed,site,false) // Valid street, out of scope for this task.
    save(join(dir,'changed.json'),JSON.stringify(changed))
    assert.throws(()=>execFileSync(process.execPath,['finish.mjs','changed.json'],{cwd:dir,stdio:'pipe'}),/authored rooms unchanged/)
    rooms[0]=original.street.houses[t.house].occupancy.rooms[0]
    rooms.pop()
    save(join(dir,'changed.json'),JSON.stringify(changed))
    assert.throws(()=>execFileSync(process.execPath,['finish.mjs','changed.json'],{cwd:dir,stdio:'pipe'}),/Restore the selected interior/)
  }
  return output
}

// Real asset, geometry, door, NPC and scene binding. No renderer or pixels.
const paint=()=>{},gradient=()=>({addColorStop:paint})
function canvas(){
  const c={style:{}},image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  const ctx=new Proxy({canvas:c,createImageData:image,getImageData:(x,y,w,h)=>image(w,h),
    createLinearGradient:gradient,createRadialGradient:gradient,measureText:s=>({width:s.length*10})},
    {get:(o,k)=>k in o?o[k]:paint})
  c.getContext=()=>ctx
  return c
}
Object.assign(globalThis,{window:globalThis,location:new URL('https://playtest.invalid/'),
  matchMedia:()=>({matches:false}),Path2D:class{moveTo(){}lineTo(){}closePath(){}},Image:class{},
  document:{body:{dataset:{}},getElementById:canvas,createElement:canvas,querySelector:()=>null}})
registerHooks({load(url,ctx,next){
  if(/\.(webp|svg|md)$/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
  if(/\.(gz|zip)$/.test(url))return {format:'module',shortCircuit:true,
    source:"import {readFileSync} from 'node:fs';export default readFileSync(new URL(import.meta.url))"}
  return next(url,ctx)
}})
const {sharedMap}=await import('../../src/creator/runtime.js')
const {assignPortals,facade,passage}=await import('../../src/rooms/facade.js')
const {floorPlan,streamLevels}=await import('../../src/rooms/levels.js')
const {surfaces}=await import('../../src/rooms/surfaces.js')
const outside={scene:new Scene(),people:[],sky:{material:{}}}
const actor={x:18000,z:18014,level:0}
const play=sharedMap(outside,actor,paint)
const asset=play.load({site,pkg:loaded.package,place:loaded.place})
const [building]=creatorBuildings(asset)
assert.deepEqual(building.ring,pkg.street.houses[0].ring.map(p=>asset.world(...p)))
assert.deepEqual([building.top,building.floors,building.roof,building.lift,building.damage],[10.2,3,true,true,true])
const [a,b,c]=asset.street.doors
assert.equal(building.doors[0],a);assert.equal(building.doors[1],b)
assert.deepEqual(building.authored,[c])
assert.deepEqual([a,b,c].map(d=>!!play.roomKey(d.slot)),[false,false,true])
assert.deepEqual([a,b,c].map(canBuildInterior),[true,true,false])
assert.throws(()=>interiorEdit(streetInterior(a),[loaded.place]),/original street creator/)
assert.equal(streetInterior({...a}),undefined)
const placed=assignPortals(building,play.roomKey),plan=floorPlan(placed)
assert(placed.doors.length===2&&placed.authored.length===1&&plan?.lift&&plan.roof)
for(const d of [a,b])assert(plan.approach(d).length>1)
// A real cut must agree with the shell's triangle ray and the walking
// query. Keep the authored west door protected throughout the edits.
const group=new Group(),surface=surfaces(outside.scene)
outside.scene.add(group)
const panels=surface.mount(placed,group),live=streamLevels(placed,plan,group,panels)
const ground=facade(placed,plan,0,panels,placed)
panels.roofCuts(live.cutouts)
const tick=(n=1)=>{
  for(let i=0;i<n;++i)panels.update(.048,actor)
  outside.scene.updateMatrixWorld(true)
}
function crossing(p,free){
  const start=new Vector3(p.x+p.nx*1.35,1.3,p.z+p.nz*1.35)
  const ray=new Raycaster(start,new Vector3(-p.nx,0,-p.nz),0,2.4)
  assert.equal(!ray.intersectObject(asset.group).length,free,p.slot||p.id)
  assert.equal(passage(ground,p.x,p.z,0,.337,1.8)&&!panels.blocked(p.x,p.z,0),free)
}
tick()
for(const d of placed.doors){
  const door=ground.portals.find(q=>q.slot===d.slot)
  crossing(door,false);assert(panels.toggle(door,actor));tick(10);crossing(door,true)
}
const wall=ground.portals.find(q=>q.kind==='wall'&&!q.locked)
crossing(wall,false);assert(panels.hit(wall,1));tick();crossing(wall,true)
crossing(placed.authored[0],false)
surface.reset();tick();crossing(wall,false)
live.dispose();surface.dispose();group.removeFromParent()
console.log('PASS imported shell triangle and collision cuts, protected authored door and reset')
assert.equal(asset.clear(...asset.world(0,0)),false)
assert.equal(asset.roomClear(...asset.world(0,0),0),true)
assert.equal(asset.roomClear(...asset.world(0,0),1),false)
assert.equal(asset.roomClear(...asset.world(17.9,0),0),false)
const walker=outside.people[0]
assert.equal(walker.streetClear(...asset.world(0,0)),false)
asset.roomStep=(x,z,u,v)=>u===walker.x&&v===walker.z&&asset.roomClear(x,z,0)
assert.equal(walker.streetClear(...asset.world(0,0)),true)
asset.roomStep=()=>false
assert.equal(walker.streetClear(...asset.world(0,12)),false)
const chamber=play.furnish(await play.room(c.slot),{scene:new Scene()})
assert.equal(chamber.site.key,c.slot)
assert.equal(chamber.actors[0].o.primary.label,'Tune the radio')
assert.equal(chamber.place,asset.place)
play.furnish(null)
asset.detach()
assert(!play.roomKey(c.slot))
assert(!canBuildInterior(a))
{
  const w=play.load({site,pkg:configured,place:{id:'configured',draft:true}})
  const [shell]=creatorBuildings(w)
  const block=assignPortals(shell,play.roomKey),plan=floorPlan(block)
  assert(plan?.hatch&&plan.lift)
  const view=new Group(),finish=surfaces(outside.scene)
  const cells=finish.mount(block,view)
  const parts=facade(block,plan,1,cells,block).parts
  const windows=parts.filter(p=>p.edge==='0.0'&&p.kind==='window')
  assert.equal(windows.length,5)
  for(const p of windows){
    assert.equal(p.pane.w,1.48)
    assert.equal(p.pane.h,1.86)
    assert.equal(p.pane.sill,.8)
    assert.equal(p.deformation,'brick')
    assert.equal(p.thickness,.22)
  }
  assert(parts.every(p=>p.edge!=='0.3'||p.kind==='wall'))
  const hit=windows[1],point=new Vector3(hit.x,hit.bottom+1.53,hit.z)
  const skin={kind:'wall',front:.04,depth:.04}
  assert(cells.hit(hit,1,point,skin,{source:'puff',parts}))
  assert.equal(hit.cuts[0].volume.deformation,'brick')
  assert(Math.abs(hit.cuts[0].volume.inner-.26)<1e-6)
  assert.deepEqual(w.pkg,custom)
  finish.dispose();w.detach()
  console.log('PASS renderer and hall share pane size, solid face, lining depth, material response, stairs, lift and hatch')
}
const [,own]=await send('creator/play?id='+saved.id,owner)
const owned=play.load({site,pkg:own.package,place:own.place})
const [,directory]=await send('creator/catalog',owner)
const target=streetInterior(owned.street.doors[1]),edit=interiorEdit(target,directory.places)
const notice={selection:site.selection,edit:edit.id}
assert.equal((await send('creator/notice','other',notice))[0],409)
assert.equal((await send('creator/notice',owner,notice))[0],200)
assert.throws(()=>interiorEdit(target,[{...own.place,rev:4}]),/changed/)
assert.throws(()=>interiorEdit({...target,full:true},[own.place]),/already has 4/)
const returned=await roomKit(site,target,edit)
assert.deepEqual(returned.update,{id:saved.id,revision:3})
assert.deepEqual(returned.street.houses[0].occupancy.rooms.map(q=>q.entrance),[2,1])
assert.deepEqual(returned.street.houses[0].occupancy.rooms[0],pkg.street.houses[0].occupancy.rooms[0])
assert.equal((await send(update,'other',{package:returned,revision:3}))[0],403)
assert.equal((await send(update,owner,{package:returned,revision:3}))[0],200)
assert.equal((await send(update,owner,{package:returned,revision:3}))[0],409)
db.close()
owned.detach()
const tested=play.load({site,pkg:returned,place:{id:'local-room-test',draft:true}})
assert.deepEqual(tested.street.doors.map(canBuildInterior),[true,false,false])
assert.deepEqual(tested.street.doors.map(d=>!!play.roomKey(d.slot)),[false,true,true])
assert.equal((await play.room(b.slot)).site.key,b.slot)
tested.detach()
console.log('PASS selected street door through ZIP, isolated owner update, stale revision, earlier room, other door and detach')
const [changed]=creatorBuildings(play.load({site,pkg:latest.package,place:latest.place}))
assert.equal(changed.id,building.id)
assert(changed.damage&&!changed.doorDamage)
assert.deepEqual(changed.doors.map(d=>d.slot),[a.slot,b.slot])
console.log('PASS two shared entrances, connected stairs, lift and roof plan, authored room and action, ground collision, walker hook, unmount')

const {site:oldSite,sample}=survey(),before=JSON.stringify(sample.package)
const legacy=play.load({site:oldSite,pkg:sample.package,place:sample.place})
const old=creatorBuildings(legacy)
assert.equal(old.length,2)
assert(old[0].plant.length>0)
assert.equal(new Set(old.map(h=>h.id)).size,2)
for(const [i,h] of old.entries()){
  assert.equal(h.doors.length,4)
  assert(h.damage)
  for(const [k,d] of h.doors.entries())assert.equal(d.slot,'place.'+i+'.'+k+'.'+oldSite.mark.join('.'))
}
assert.equal(JSON.stringify(sample.package),before)
assert(!legacy.street.doors.some(canBuildInterior)) // Read-only study.
const copy=play.load({site:oldSite,pkg:sample.package,place:{id:'practice-draft',draft:true}})
const last=streetInterior(copy.street.doors.at(-1))
assert.equal(interiorEdit(last,[]),null)
const newer=await roomKit(oldSite,last)
assert.equal(newer.street.version,3)
assert.equal(newer.update,undefined)
assert.deepEqual(newer.street.houses.map(h=>h.doors),sample.package.street.houses.map(h=>h.doors))
assert.equal(JSON.stringify(sample.package),before)
copy.detach()
console.log('PASS private draft room ZIP preserves original V2 source, all doors and street selection')
const first=template(site)
assert.deepEqual(checkPackage(first,site,false).package,first)
assert.deepEqual(creatorBuildings(play.load({site,pkg:first,place:{id:'early'}})),[])
for(const key of ['interior','pavilion']){
  const s=read('examples/'+key+'.site.json'),p=read('examples/'+key+'.json')
  const m=play.load({site:s,pkg:p,place:{id:key}})
  const homes=creatorBuildings(m)
  if(s.entry){
    assert.equal(homes.length,0)
    assert(play.roomKey(s.entry.slot))
  }else{
    const [west]=homes
    assert(m.street.doors[0].placeRoof())
    assert(west?.route&&west.plant.length===1)
    const b=assignPortals(west,()=>false),plan=floorPlan(b)
    assert.equal(b.doors.length,1)
    assert(plan?.roof&&plan?.hatch&&plan?.lift)
    const {walkIns}=await import('../../src/rooms/walk-in.js')
    const [x,z]=m.world(-7.61,-4)
    const person={x,z,level:6.5}
    const rooms=walkIns(outside,person,()=>false),detach=rooms.attach(m)
    rooms.update(.017,true,m)
    assert(rooms.inside?.b.route)
    let high
    function cross(u){
      const [x,z]=m.world(u,-4)
      const y=high?high.tread(x,z,person.level,.29):rooms.step(x,z,person.level)
      assert(Number.isFinite(y),'walk-in landing at '+u)
      Object.assign(person,{x,z,level:y})
      high=rooms.roofChange(high)
      rooms.update(.016,!high,m)
    }
    for(let i=0;i<=191;i++)cross(-7.6+.05*i)
    assert.equal(high.section(),'east')
    assert(Math.abs(person.level-7.072)<.005)
    for(let i=191;i>=0;i--)cross(-7.6+.05*i)
    assert(!high&&rooms.inside?.plan?.lift&&rooms.inside.plan.roof)
    assert(Math.abs(person.level-6.5)<.03)
    detach()
    assert.equal(rooms.active.size,0)
    console.log('PASS linked two-floor common lobby, raised bed, ramp out and back, no artificial parapet')
  }
}
console.log('PASS V1 scenery, unmodified V2 houses and door slots, original interior and linked roof routes')

// Negative winding and a court in rotated city coordinates. The collider
// exemption covers exactly one house and leaves the join and street intact.
const ext=siteFor(atlas,sampleSelections.pildammsvagen)
const street=nativePlan(ext,{},'Fictional extension')
const hall={id:'east-hall',ring:[[7,-37],[7,-14],[21,-14],[21,-37]],wall:'brick',roof:'flat',
  holes:[[[14,-28],[16,-28],[16,-25],[14,-25]]],entry:[0,.4],levels:3,height:9.6,
  occupancy:{version:1,damage:false,roof:false,lift:false}}
street.street.houses=[hall]
const wing=play.load({site:ext,pkg:street,place:{id:'rotated'}})
const [rotated]=creatorBuildings(wing)
assert.deepEqual(rotated.holes[0],hall.holes[0].map(p=>wing.world(...p)))
assert(rotated.damage&&!rotated.doorDamage&&!rotated.lift&&!rotated.roof)
assert.equal(rotated.doors[0].placeRoof(),null)
const [face]=assignPortals(rotated,play.roomKey).doors
const [x,z]=wing.here(face.x,face.z)
assert(Math.hypot(x-7,z+27.8)<1e-5)
const bin=street.objects.find(o=>o.id==='litter')
assert.equal(wing.roomClear(...wing.world(bin.x,bin.z),0),false)
assert.deepEqual(street.joins,ext.joins)
console.log('PASS rotated extension, courtyard, door projection, access flags, prop and seam')
