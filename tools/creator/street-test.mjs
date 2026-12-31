import {portable as compiledValidator} from './portable.mjs'
// Repeatable ZIP -> unedited first-party starter -> one upload.
// Deliberately no model invocation, user file, network, account or map write.
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync as file,rmSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync as run} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {localPoint,geographic} from '../../src/exterior.js'
import {Viewport} from '../../src/viewport.js'
import {exactCoordinates,registerRegionalMap,regionalMatches} from '../../src/creator/reference.js'
import {makeKit,engines,collectMap} from '../../src/creator/kit.js'
import {backdropFor} from '../../src/creator/street-plan.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {siteFor,project,precision,local} from '../../src/creator/site.js'
import {pinRing} from '../../src/creator/picker.js'
import {checkPackage,maxBytes,laneFinish} from '../../src/creator/contract.js'
import {template} from '../../src/creator/examples.js'
import {streetStudy} from './fixtures.mjs'

const cwd=mkdtempSync(join(tmpdir(),'br-bunkeflo-'))
try{
  const times={}
  let t=performance.now()
  function step(key){const end=performance.now();times[key]=+(end-t).toFixed(1);t=end}
  const inflate=p=>JSON.parse(gunzipSync(file('src/'+p+'.gz')))
  const core={source:compiledValidator,license:file('LICENSE','utf8')}
  const {roads,buildings}=inflate('malmo'),atlas=inflate('creator/registry')
  const title='Bunkeflo Kastanjeallén'
  const mark=exactCoordinates('55.5602497, 12.9229224')
  const sel={kind:'area',lat:mark[1],lon:mark[0],size:60}
  const site=siteFor(atlas,sel)
  // Use a simple read-only reference provider in place of the in-game R-tree.
  registerRegionalMap({roads,nearby:()=>[...roads,...buildings]})
  assert.deepEqual(geographic(localPoint(mark)).map(precision),mark)
  assert.deepEqual(site.ring,pinRing(mark,60))
  assert.equal(regionalMatches('kastanjeallen')[0].label,'Kastanjeallén · Malmö street')
  const street=roads.find(row=>row[0]===28274052)
  assert(street)
  for(const [w,h] of [[412,840],[1232,744]]){
    const v=new Viewport(w,h,mark,.23)
    assert.deepEqual(v.at(v.project(mark)).map(precision),mark)
    for(const p of street[3])assert.deepEqual(v.scene(p),v.project(geographic(p)))
  }
  step('fixtureSetup')
  const map=await collectMap(site,atlas,{},[],[])
  assert.equal(map.lookup,'regional')
  assert.equal(map.vectors.find(r=>r.way===28274052).name,'Kastanjeallén')
  assert(!street[3].some(p=>{
    const [x,z]=localPoint(mark)
    return Math.hypot(p[0]-x,p[1]-z)<36
  }))
  step('geometry')
  const zip=makeKit({site,atlas,core,map,engine:engines[0],deadline:'18:00',name:title})
  writeFileSync(join(cwd,'kit.zip'),zip)
  step('planAndPack')
  run('python3',['-m','zipfile','-e','kit.zip','.'],{cwd})
  const read=f=>JSON.parse(file(join(cwd,f)))
  const brief=file(join(cwd,'START.md'),'utf8')
  for(const part of ['60 × 60 m','60 minutes','GPT-6.3 Astra','55.5602497, 12.9229224','place.br.json','node finish.mjs','br/car@1','only'])assert(brief.includes(part),part)
  assert(brief.includes('Missing outlines do not establish that the land is empty'))
  assert.deepEqual(read('site.json').ring,site.ring)
  assert.equal(read('map.json').lookup,'regional')
  assert(read('references.json').limits.includes('estimates'))
  const evidence=read('coverage.json')
  assert.equal(evidence.lines,1)
  assert.equal(evidence.outlines,4)
  assert.equal(evidence.sections.length,3)
  assert.equal(evidence.sections[0].name,'Kastanjeallén')
  assert(evidence.sections.every(row=>row.ground==='unverified'))
  assert(evidence.leads.filter(row=>row.license==='CC0 1.0').length===2)
  for(const rule of ['player-eye-level render','rights-compatible street-level','Google Street View','inferred sections','python3 view-draft.py','No puzzle','br/walker@1','If rendering is unavailable','later authorized update'])assert(brief.includes(rule),rule)
  assert.equal(read('assets.json').street.installed['br/car@1'][5],'Drive')
  step('unzip')
  run(process.execPath,['finish.mjs','work.json'],{cwd})
  step('nodeCheckerAndExport')
  assert.deepEqual(readdirSync(cwd).filter(p=>p.endsWith('.br.json')),['place.br.json'])
  const pkg=read('place.br.json'),checked=checkPackage(pkg,site,false)
  assert.deepEqual(pkg,read('work.json'))
  if(pkg.street.version===3){
    const advice=read('street.review.json')
    assert.equal(advice.counts.buildings,pkg.street.houses.length)
    assert.equal(advice.counts.bytes,checked.stats.bytes)
    for(const id of ['shelter','umbrella','fence'])assert(read('assets.json').street.actions['br/'+id+'@1'].primary)
    assert(!JSON.stringify(pkg).includes('street.review'))
  }
  assert.equal(checked.repairs.length,0)
  assert.equal(pkg.detail,'approximate')
  assert.equal(pkg.street.houses.length,4)
  assert.equal(pkg.meshes.length,0)
  assert.equal(pkg.street.lanes.length,1)
  const [x,z,u,v,width]=pkg.street.lanes[0]
  assert.equal(width,5)
  assert.equal(z,30);assert.equal(v,-30)
  assert(Math.abs(Math.atan2(u-x,z-v)*180/Math.PI-6.72)<.01)
  // Independent linear interpolation on the original unsnapped through way.
  const [A,B]=street[3].slice(1,3).map(p=>local(site.geo,geographic(p)))
  const center=A[0]-A[1]*(B[0]-A[0])/(B[1]-A[1])
  assert(Math.abs((x+u)*.5-center)<.002)
  assert(Math.abs(center+.946)<.004)
  assert.deepEqual(project(site.geo,[0,0]),mark)
  assert.deepEqual(site.spawn,[0,26,0])
  assert.equal(checked.stats.links,0)
  assert(pkg.objects.some(o=>o.mesh==='br/walker@1'&&o.to))
  assert(pkg.objects.some(o=>o.mesh==='br/car@1'))
  assert(pkg.street.houses.some(h=>h.entry))
  assert(checked.stats.bytes<maxBytes)
  step('import')
  console.log('PASS deterministic ZIP replay (no model or edits)',{timesMs:times,zip:zip.length,upload:checked.stats,lanes:pkg.street.lanes})
  const original=streetStudy().package
  assert.equal(original.street.version,1)
  assert.deepEqual(original.street.lanes,pkg.street.lanes)
  assert.deepEqual(original.selection,pkg.selection)
  assert.equal(checkPackage(original,site,false).stats.actions,3)
  assert.equal(pkg.street.version,3)
  assert.doesNotThrow(()=>checkPackage(template(site,'Previous starter'),site,false))
  for(const [change,re] of [
    [o=>{o.street.version=1},/version/],
    [o=>{o.street.code='run()'},/unsupported/],
    [o=>{o.street.lanes[0][1]=33},/in-bounds/],
    [o=>{o.street.lanes[0][4]=99},/width/],
    [o=>{o.street.houses[0].roof='https://example.invalid'},/finish/],
    [o=>{o.street.houses[0].ring=[[23,1],[20,4],[23,5],[19,1]]},/crossing/],
    [o=>{o.street.houses[0].ring[0][0]=-60},/footprint/],
    [o=>{o.objects[0].url='https://example.invalid'},/unsupported/],
    [o=>{o.objects[0].primary={}},/unsupported/],
    [o=>{o.objects.find(v=>v.mesh==='br/walker@1').next='estate'},/unsupported/],
    [o=>{o.objects.find(v=>v.mesh==='br/car@1').turn=0},/lane|arrival|spawn|touch/],
    [o=>{o.objects[1].mesh='br/panel@2'},/unknown|unsupported/],
    [o=>{o.objects[0].turn=NaN},/heading/],
    [o=>{delete o.street},/matching street version/]
  ]){
    const altered=structuredClone(pkg)
    change(altered)
    assert.throws(()=>checkPackage(altered,site,false),re)
  }
  const def=siteFor(atlas,{...sel,size:36})
  const small=makeKit({site:def,atlas,core,map:await collectMap(def,atlas,{},[],[]),engine:engines[0],deadline:'18:00',name:title})
  writeFileSync(join(cwd,'kit36.zip'),small)
  run('python3',['-m','zipfile','-e','kit36.zip','small'],{cwd})
  const compact=read('small/work.json')
  assert.equal(compact.street.version,3)
  assert.equal(compact.selection.size,36)
  assert.equal(read('small/site.json').plan.targetMinutes,60)
  assert.equal(checkPackage(compact,def,false).stats.links,0)
  assert(compact.objects.some(o=>o.mesh==='br/car@1'))
  console.log('PASS same geometry, pin, original 60 m, default 36 m, immutable claims, legacy validation and invalid/remote content rejected')

  // Independent street, normal small pin. The previously hard-coded
  // southern arrival here is in a building, and the car is diagonal.
  const other=siteFor(atlas,{kind:'area',size:36,lat:48.4115089,lon:15.610208})
  const study=await collectMap(other,atlas,{},[],[],inflate('city-maps'))
  assert.equal(study.lookup,'local')
  const replay=(label,map)=>{
    const zip=makeKit({site:other,atlas,core,map,engine:engines[0],deadline:'19:00',name:'Krems'})
    writeFileSync(join(cwd,label+'.zip'),zip)
    run('python3',['-m','zipfile','-e',label+'.zip',label],{cwd})
    const base=join(cwd,label),read=p=>JSON.parse(file(join(base,p)))
    run(process.execPath,['finish.mjs','work.json'],{cwd:base})
    const pkg=read('place.br.json'),checked=checkPackage(pkg,other,false)
    assert.deepEqual(pkg,read('work.json'))
    assert.deepEqual(checked.arrival,read('references.json').approach)
    assert.deepEqual(pkg.selection,other.selection)
    assert(checked.arrival[0]<-13&&checked.arrival[2]<-1)
    assert.equal(checked.stats.links,0)
    assert(pkg.objects.some(o=>o.mesh==='br/walker@1'))
    assert(!checked.repairs.length)
    return {pkg,refs:read('references.json'),bytes:checked.stats.bytes}
  }
  const ext=replay('bundled',study)
  assert.deepEqual(ext.pkg.street.lanes,[[-18,6.879,18,-6.871,6]])
  assert.equal(ext.refs.coverage.sourceOutlines,6) // Includes the tiny corner of one lot with all four vertices outside.
  assert.equal(ext.refs.coverage.modeledOutlines,ext.pkg.street.houses.length)
  assert(ext.pkg.street.houses.length>=3)
  console.log('PASS second ordinary 36 m off-city ZIP, unedited starter, orientation, exact pin, fresh approach and bindings',ext.bytes)
  // Map the same local reference into decoded provider form to exercise
  // bounded scenery and heights without claiming an external network test.
  const decoded={...study,lookup:'openfreemap',vectors:study.vectors.map(({geometry,name,lonLat,width})=>
    ({geometry,lonLat,tags:width?{name,'class':'minor'}:{render_height:12.6}}))}
  const projected=replay('decoded',decoded)
  const check=p=>checkPackage(p,other,false)
  const portable=projected.pkg.street.context
  assert(portable.features.some(p=>p.kind==='roof'&&p.height===12.6))
  assert(portable.features.some(p=>p.kind==='street'))
  // Keep the older continuation checks in addition to version 3 polygons.
  const ctx=backdropFor(other,decoded)
  assert(ctx.roofs.length>0&&ctx.roads.length>=2)
  assert.equal(ctx.heights.length,ctx.roofs.length)
  assert(ctx.heights.every(h=>h===12.6))
  const paved=structuredClone(projected.pkg)
  paved.street.paving=paved.street.lanes.map(()=> 'brick')
  assert.deepEqual(check(paved).package.street.paving,paved.street.paving)
  const foot=nativePlan(other,{lookup:'openfreemap',vectors:[{
    geometry:'street centreline',points:[[-20,0],[20,0]],tags:{class:'pedestrian',surface:'bricks'}
  }]},'Foot street')
  check(foot)
  assert.deepEqual(foot.street.paving,['brick'])
  assert(!foot.objects.some(o=>o.mesh==='br/car@1'))
  assert(foot.objects.some(o=>o.mesh==='br/walker@1'))
  foot.street.ground='cobble'
  assert.equal(laneFinish(foot,0),'brick')
  delete foot.street.paving
  assert.equal(laneFinish(foot,0),'cobble')
  assert.equal(laneFinish(ext.pkg,0),'road')
  assert(projected.pkg.street.houses.some(q=>q.levels===4&&q.roof==='flat'))
  for(const [alter,err] of [
    [p=>p.street.houses[0].levels=19,/storeys/],
    [p=>p.street.paving=[],/finish per lane/],
    [p=>p.street.paving=p.street.lanes.map(()=>'https://example.invalid'),/finish per lane/],
    [p=>{p.street.context={...structuredClone(ctx)};p.street.context.heights[0]=-1},/height hint/],
    [p=>p.street.context.features.find(q=>q.kind==='roof').height=-1,/roof mass/],
    [p=>p.street.houses[0].levels='3',/storeys/],
    [p=>p.street.context.roads=[[0,0,2,0,3]],/continuation/],
    [p=>p.street.context.roofs=[[[1,1],[3,1],[3,4]]],/outside/],
    [p=>p.street.context.roofs=[[[25,0],[29,4],[26,4],[28,0]]],/crossing/],
    [p=>p.street.context.roads=Array(17).fill([55,45,56,55,6]),/at most/],
    [p=>p.street.context.props=[],/unsupported/],
    [p=>p.street.context.roads=[[35,50,760,50,5]],/continuation/]
  ]){
    const p=structuredClone(projected.pkg);alter(p);assert.throws(()=>check(p),err)
  }
  console.log('PASS decoded provider fixture only, bounded non-playable backdrop, storeys and invalid fields',projected.bytes)

}finally{rmSync(cwd,{recursive:true,force:true})}
