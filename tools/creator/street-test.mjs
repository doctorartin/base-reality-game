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
import {drawSkyline,skylineLook} from '../../src/creator/views.js'
import {DirectDriver} from '../../src/direct.js'
import {orbit} from '../../src/motion.js'
import {PerspectiveCamera,Vector3,FogExp2} from 'three'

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
  const brief=file(join(cwd,'BUILD.md'),'utf8')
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
  // Full-height structures on real kit coordinates. Neither the portable
  // checker nor the runtime may shorten a valid tower. A high peak must
  // never weaken the claim boundary or give a room more collision space.
  {
    const assets=read('small/assets.json').street
    assert.equal(assets.maxExteriorHeight,10000)
    // Use a real right-thumb sweep and the chase boom, without scoped aim.
    // Check the narrowest walking vertical field of view in both orientations.
    for(const tall of [false,true]){
      const touch=new DirectDriver()
      if(tall)touch.lookCeiling=.074+skylineLook
      touch.press(7,310,510,390)
      touch.move(7,310,128)
      if(!tall){assert.equal(touch.pitch,.31);continue}
      for(const wide of [false,true]){
        const view=orbit({x:0,z:45},0,.074-touch.pitch,false,[],wide,0,true)
        assert(view.pitch+Math.PI/6>Math.atan2(330-view.y,view.z))
      }
    }
    for(const peak of [330,828,8848.86,10000]){
      const cam=new PerspectiveCamera(57,.6,.045,130)
      const outside={scene:{fog:new FogExp2(0xffffff,.0078)},sky:{scale:new Vector3(1,1,1)}}
      const tip=new Vector3(0,peak,-112)
      cam.position.set(0,1.65,0)
      cam.lookAt(tip);cam.updateMatrixWorld()
      const projection=cam.projectionMatrix.clone()
      assert(tip.clone().project(cam).z>1)
      const rendered=(_,scene,camera)=>{
        const ndc=tip.clone().project(camera)
        assert(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1)
        assert(camera.position.distanceTo(tip)<outside.sky.scale.x*129)
        assert(scene.fog.density*peak<.6)
      }
      drawSkyline(rendered,null,outside,cam,peak)
      assert.throws(()=>drawSkyline(()=>{throw Error('test interruption')},null,outside,cam,peak),/interruption/)
      assert.equal(cam.far,130)
      assert(projection.equals(cam.projectionMatrix))
      assert.deepEqual(outside.sky.scale.toArray(),[1,1,1])
      assert.equal(outside.scene.fog.density,.0078)
    }
    const street=structuredClone(compact)
    const tower={id:'lattice',pattern:'diamond',material:'metal',grid:[4,24],tint:'#79614c',
      net:[[[-6,4,-3],[6,4,-3]],[[-.5,330,-2],[.5,330,-2]]]}
    const office={id:'tower',ring:[[-14,-15],[-3,-15],[-3,-5],[-14,-5]],roof:'flat',wall:'brick',skin:'office',
      height:828,levels:163,entry:[2,.5]}
    street.street={version:3,ground:'pavement',lanes:[],houses:[office],panels:[tower]}
    street.meshes=[
      {id:'peak',vertices:[[-3,0,1,0,0],[3,0,1,1,0],[0,8848.86,-1,.5,1]],faces:[[0,1,2,'stone','#767a7e']]},
      {id:'mast',parts:[{shape:'drum',size:[1,330,1],center:[0,165,0],color:'#7999a3'}]}]
    street.objects=[{id:'seat',mesh:'br/bench@2',x:0,z:5,turn:0},
      {id:'summit',mesh:'peak',x:8,z:-6,turn:0},{id:'rod',mesh:'mast',x:-6,z:8,turn:0}]
    const base=join(cwd,'small')
    writeFileSync(join(base,'scale.json'),JSON.stringify(street))
    run(process.execPath,['finish.mjs','scale.json'],{cwd:base,stdio:'pipe'})
    assert.deepEqual(read('small/place.br.json'),street)
    assert.deepEqual(checkPackage(street,def,false).package,street)
    const panelHeight=y=>tower.net[1].forEach(v=>v[1]=y)
    panelHeight(10000)
    checkPackage(street,def,false)
    for(const h of [10000.01,Infinity,NaN]){
      panelHeight(h)
      assert.throws(()=>checkPackage(street,def,false),/control/)
    }
    panelHeight(330)
    for(const [change,re] of [
      [p=>p.street.panels[0].net[1][0][0]=-90,/control/],
      [p=>p.street.panels[0].net[0][0][1]=2,/clearance/],
      [p=>p.street.houses[0].levels=1,/storey/],
      [p=>p.street.houses[0].levels=321,/storeys/],
      [p=>p.objects[1].scale=1.5,/too large/],
      [p=>p.meshes[0].vertices[2][1]=10001,/finite/],
      [p=>p.meshes[1].parts[0].size[0]=33,/solid/]
    ]){
      const bad=structuredClone(street)
      change(bad)
      assert.throws(()=>checkPackage(bad,def,false),re)
    }
    console.log('PASS portable and in-game checks preserve 330 m panels and solids, 828 m high-rise and 8848.86 m peak, reject excessive scale, unsafe geometry and claims')
  }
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
  // The automatic starter must not lose height before the author even
  // receives the kit. A tall survey uses the bounded repeating facade.
  const high=nativePlan(other,{lookup:'openfreemap',vectors:[{
    geometry:'building outline',tags:{render_height:828},points:[[-14,-15],[-3,-15],[-3,-5],[-14,-5]]
  }]},'Tower')
  check(high)
  assert(high.street.houses.some(h=>h.height===828&&h.skin&&h.levels>18))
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
    [p=>p.street.houses[0].levels=19,/storey/], // Existing eave height cannot fit this many floors.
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
