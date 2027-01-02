import {portable} from './portable.mjs'
// The returned file is the only artifact a real creator needs to bring back.
import './test-map.mjs'
import './test-blocks.mjs'
import Pbf from 'pbf'
import {pinRing,pinChoices,buildingOf,opportunities,availableMarks,visitAt} from '../../src/creator/picker.js'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as file,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {gunzipSync as unpack} from 'node:zlib'
import {execFileSync as run} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeKit,engines,collectMap,viewerSnapshot} from '../../src/creator/kit.js'
import {siteFor} from '../../src/creator/site.js'
import {checkPackage} from '../../src/creator/contract.js'
import {sampleSelections} from '../../src/creator/examples.js'
import {library} from '../../src/creator/library.js'
const atlas=JSON.parse(unpack(file('src/creator/registry.gz'))),context=JSON.parse(unpack(file('src/creator/context.gz')))
const core={source:portable,license:file('LICENSE','utf8')}
for(const [id,m] of Object.entries(library())){
  const tri=m.parts.reduce((n,p)=>n+({box:12,orb:80,drum:48,gable:8})[p.shape],0)
  assert(tri<=m.triangles,id+' over budget')
}
const previous=globalThis.fetch
globalThis.fetch=()=>{throw Error('offline test')}
const cwd=mkdtempSync(join(tmpdir(),'br-kit-'))
try{
  // The Sites preview checks the session before the game Worker runs.
  // Model that gate and a public guest with no browser session, offline.
  const hash=s=>createHash('sha256').update(s).digest('hex')
  const files={'index.html':['<html>'],'style.css':['body{}'],'game.js':['start','()'],'registry':['{}']}
  const release={basis:{host:'restricted'},parts:{},sizes:{},hashes:{}},parts=new Map()
  for(const [name,chunks] of Object.entries(files)){
    const data=chunks.join('')
    release.sizes[name]=data.length
    release.hashes[name]=hash(data)
    let offset=0
    release.parts[name]=chunks.map((chunk,i)=>{
      const digest=hash(chunk)
      parts.set('/api/creator/bytes/'+digest+'/'+name+'/'+i,chunk)
      return [offset,offset+=chunk.length,chunk.length,digest]
    })
  }
  for(const status of [401,403]){
    let calls=0
    globalThis.fetch=async()=>{calls++;return new Response('private sign-in details',{status})}
    await assert.rejects(viewerSnapshot(release),e=>e.status===status&&/another tab.*sign in.*retry/i.test(e.message)&&!e.message.includes('private sign-in details'))
    assert.equal(calls,1)
  }
  const retries=[]
  globalThis.fetch=async(path,opts)=>{retries.push(opts.cache);return new Response('<htmX>')}
  await assert.rejects(viewerSnapshot(release),/index.html.*did not match/)
  assert.deepEqual(retries,['default','reload'])
  for(const host of ['restricted','public']){
    const requests=[]
    globalThis.fetch=async(path,opts)=>{
      const req=new Request(new URL(path,'https://'+host+'.invalid'),opts)
      requests.push(req)
      if(host==='restricted'&&req.credentials!=='same-origin')return new Response(null,{status:401})
      return new Response(parts.get(path))
    }
    const snapshot=await viewerSnapshot({...release,basis:{host}})
    assert.deepEqual(requests.map(r=>r.url),[...parts.keys()].map(path=>'https://'+host+'.invalid'+path))
    for(const req of requests){
      assert.equal(req.credentials,'same-origin')
      assert.equal(req.mode,'same-origin')
      assert.equal(req.redirect,'error')
      assert.equal(req.referrerPolicy,'no-referrer')
      assert(!req.headers.has('authorization')&&!req.headers.has('cookie'))
    }
    for(const [name,chunks] of Object.entries(files))
      assert.equal(unpack(snapshot['viewer/'+name+'.gz']).toString(),chunks.join(''))
  }
  globalThis.fetch=()=>{throw Error('offline test')}
  console.log('PASS restricted preview and public guest viewer bytes, sign-in recovery and integrity failures')
  const fallback=JSON.parse(unpack(file('src/city-maps.gz')))
  const [,,,lon,lat]=fallback.NYC.row
  const area=siteFor(atlas,{kind:'area',lon,lat,size:60})
  const map=await collectMap(area,atlas,context,[],[],fallback)
  assert(map.vectors.length>10&&map.vectors.some(v=>v.geometry==='street centreline')&&map.vectors.every(v=>v.extract==='NYC'))
  assert.equal(map.lookup,'local')
  // A tiny OpenMapTiles-format feature, including an unapproved tag. It is
  // deliberately a sparse response rather than a failed lookup.
  const p=new Pbf()
  p.writeMessage(3,(_,layer)=>{
    layer.writeVarintField(15,2);layer.writeStringField(1,'building')
    layer.writeMessage(2,(_,f)=>{
      f.writePackedVarint(2,[0,0,1,1])
      f.writeVarintField(3,3);f.writePackedVarint(4,[9,4096,4096,26,0,36,36,0,0,35,15])})
    layer.writeStringField(3,'name');layer.writeStringField(3,'private')
    for(const text of ['Library','excluded'])layer.writeMessage(4,(_,val)=>val.writeStringField(1,text))
    layer.writeVarintField(5,4096)
  })
  p.writeMessage(3,(_,layer)=>{
    layer.writeVarintField(15,2);layer.writeStringField(1,'poi')
    for(const [type,name] of [[0,1],[0,1],[2,3],[4,5]])layer.writeMessage(2,(_,f)=>{
      f.writePackedVarint(2,[0,type,1,name,2,6])
      f.writeVarintField(3,1);f.writePackedVarint(4,[9,type===4?10:4096,4096])
    })
    for(const k of ['subclass','name','private'])layer.writeStringField(3,k)
    for(const text of ['artwork','The fountain','dentist','excluded shop','statue','outside','private field'])
      layer.writeMessage(4,(_,val)=>val.writeStringField(1,text))
    layer.writeVarintField(5,4096)
  })
  const tile=p.finish(),x=4.5*360/16384-180,y=Math.atan(Math.sinh(Math.PI*(1-2*8192.5/16384)))*180/Math.PI
  const sample=siteFor(atlas,{kind:'area',lon:x,lat:y,size:36})
  globalThis.fetch=async(path,opts)=>{
    assert.equal(path,'https://tiles.openfreemap.org/planet/latest/14/4/8192.pbf')
    assert.equal(opts.referrerPolicy,'origin')
    assert.equal(opts.credentials,'omit')
    return new Response(tile)
  }
  const parsed=await collectMap(sample,atlas,context,[],[])
  assert.equal(parsed.lookup,'openfreemap')
  assert.equal(parsed.vectors.length,1)
  assert.equal(parsed.sparse,true)
  assert.equal(parsed.vectors[0].tags.name,'Library')
  assert.deepEqual(parsed.publicFeatures,[{kind:'artwork',name:'The fountain',lonLat:[+x.toFixed(7),+y.toFixed(7)]}])
  console.log('PASS public art lead from the existing vector request, deduplicated, bounded and stripped of other fields')
  assert(!JSON.stringify(parsed).includes('excluded'))
  for(const reply of [()=>Response.json({error:'invalid'}),()=>new Response(tile,{status:503}),()=>new Response(new Uint8Array([4])),
    ()=>new Response(null,{status:204}),()=>{throw Error('network')}]){
    globalThis.fetch=async()=>reply()
    const failed=await collectMap(sample,atlas,context,[],[])
    assert.equal(failed.lookup,'unavailable')
    assert.equal(failed.sparse,null)
    assert.equal(failed.vectors.length,0)
  }
  let requested=0
  globalThis.fetch=async()=>++requested===1?new Response(tile):new Response(null,{status:404})
  const partial=await collectMap(siteFor(atlas,{kind:'area',lon:0,lat:0,size:36}),atlas,context,[],[])
  assert.equal(requested,2)
  assert.equal(partial.lookup,'unavailable')
  assert.equal(partial.sparse,null)
  assert.equal(partial.vectors.length,0)
  globalThis.fetch=()=>{throw Error('offline test')}
  console.log('PASS local extract, real sparse vs failed geometry, incomplete tiles, data allowlist')
  const marks={extension:[],interior:[],infill:[]}
  for(const [city,c] of Object.entries(atlas.cities)){
    for(const [kind,records] of [['extension',c.extensions],['interior',c.doors],['infill',c.pads]]){
      for(const key of Object.keys(records)){
        const selection={city,key,kind}
        const site=siteFor(atlas,selection)
        marks[kind].push({selection,ll:kind==='extension'?site.geo[0]:site.mark})
      }
    }
  }
  for(const k of ['extension','interior'])assert.equal(pinChoices(atlas,marks,[],sample.mark,36,k).items.length,0)
  const remote=pinChoices(atlas,marks,[],sample.mark,36,'area').site
  assert.deepEqual(pinRing(sample.mark,36),remote.ring)
  assert.equal(remote.selection.size,36)
  assert(!pinChoices(atlas,marks,[remote],sample.mark,36,'area').site)
  for(const mark of marks.extension){
    const hit=pinChoices(atlas,marks,[],mark.ll,36,'extension')
    assert.deepEqual(hit.items[0].site.selection,mark.selection)
    assert(!pinChoices(atlas,marks,[hit.items[0].site],mark.ll,36,'extension').items.some(item=>item.d===0))
  }
  const building=siteFor(atlas,sampleSelections['turning-torso'])
  assert(buildingOf(building,context).length>3)
  assert.equal(pinChoices(atlas,marks,[],building.mark,36,'interior').items[0].site.entry.slot,building.entry.slot)
  const pad=siteFor(atlas,sampleSelections['garden-radio'])
  assert.equal(pinChoices(atlas,marks,[],pad.mark,36,'area').items[0].site.key,pad.key)
  // A 120 m square must search past the former 18 m limit and into
  // the corners. Search results never enlarge the surveyed build itself.
  const towerPin=[12.9760511,55.6131768]
  const {city,area:outsideArea,options:optionsAtTower}=opportunities(atlas,marks,[],towerPin,120)
  assert.equal(city,'malmo')
  assert(!outsideArea)
  const openSpace=optionsAtTower.infill[0],street=optionsAtTower.extension[0]
  assert.equal(Math.round(openSpace.d),40)
  assert(!openSpace.outside)
  assert.deepEqual(openSpace.site.bounds,[-4,-4,4,4])
  assert.equal(Math.round(street.d),348)
  assert(street.outside)
  assert.equal(optionsAtTower.interior[0].site.entry.slot,building.entry.slot)
  const arrival={cityKey:'malmo',label:'Turning Torso',ll:[12.97734,55.6127],id:'torso'}
  assert.equal(visitAt([arrival],city,towerPin,optionsAtTower.interior).id,'torso')
  const claims=[building,openSpace.site,street.site]
  const free=availableMarks(atlas,marks,claims)
  const occupied=opportunities(atlas,free,claims,towerPin,120)
  for(const kind of ['interior','extension','infill']){
    assert(!free[kind].some(m=>m.selection.key===optionsAtTower[kind][0].site.key&&m.selection.city===city))
    assert(!occupied.options[kind]?.some(i=>i.site.key===optionsAtTower[kind][0].site.key))
  }
  const small=opportunities(atlas,marks,[],[12.9762297,55.6133629],36)
  assert(!small.area&&!small.smaller&&small.options.infill[0].outside)
  assert(!opportunities(atlas,marks,[],towerPin,96).area)
  const fresh=opportunities(atlas,marks,[],sample.mark,36)
  assert(fresh.area&&!Object.keys(fresh.options).length)
  const blocked=opportunities(atlas,marks,[fresh.area],sample.mark,36)
  assert(!blocked.area&&blocked.built===fresh.area&&!blocked.smaller)
  const nearby=[sample.mark[0],sample.mark[1]+50/111320]
  const partly=opportunities(atlas,marks,[fresh.area],nearby,120)
  assert(!partly.area&&partly.smaller.selection.size===60)
  assert.deepEqual(partly.smaller.mark,nearby.map(v=>+v.toFixed(7)))
  const diagonal=[openSpace.site.mark[0]+54/(111320*Math.cos(towerPin[1]*Math.PI/180)),openSpace.site.mark[1]+54/111320]
  assert(pinChoices(atlas,marks,[],diagonal,120,'infill').items.some(i=>i.site.key===openSpace.site.key))
  console.log('PASS Turning Torso choices, protected small pin, occupied sites, smaller alternative and diagonal search')
  console.log('PASS exact pin footprint, occupied areas, no remote sites, all',marks.extension.length,'edges, real door and infill')
  for(const [name,selection] of Object.entries(sampleSelections)){
    const site=siteFor(atlas,selection)
    const map=await collectMap(site,atlas,context,[],[['Húsavík',-17.35,66.04]])
    if(site.city)assert(map.solids.length+map.roads.length>0)
    else assert(map.lookup==='unavailable'&&map.sparse===null&&map.towns.length)
    const bytes=makeKit({site,atlas,core,map,engine:engines[0],deadline:'22 Dec 2026 18:00',name})
    writeFileSync(join(cwd,'kit.zip'),bytes)
    run('python3',['-m','zipfile','-e','kit.zip','.'],{cwd})
    const instructions=file(join(cwd,'START.md'),'utf8')
    assert(instructions.includes('GPT-6.3 Astra')&&instructions.includes('node start.mjs finish'))
    assert(instructions.includes('reply immediately')&&instructions.includes('attachment'))
    assert(instructions.length<2500&&!/24-hour courtesy|aim to publish|scavenger|parkour/i.test(instructions))
    const start=(...args)=>run(process.execPath,['start.mjs',...args],{cwd,encoding:'utf8',stdio:'pipe'})
    assert(start().includes('Kit inputs agree'))
    const manifest=JSON.parse(file(join(cwd,'manifest.json')))
    assert(start('finish').includes('Checked attachment'))
    assert(file(join(cwd,'place.br.json')).equals(file(join(cwd,manifest.output))))
    assert.deepEqual(Object.keys(JSON.parse(file(join(cwd,'PLAY.json'))).activities),['race','delivery'])
    if(manifest.parts[0].explore){
      const built=JSON.parse(file(join(cwd,'place.br.json')))
      assert.equal(built.play?.autoActivities,false)
      assert.equal(checkPackage(built,site,false).play.routes.length,0)
    }
    const edit=structuredClone(manifest)
    edit.parts[0].mark[0]+=.001
    writeFileSync(join(cwd,'manifest.json'),JSON.stringify(edit))
    assert.throws(()=>start(),/Kit mismatch in site.json mark/)
    writeFileSync(join(cwd,'manifest.json'),JSON.stringify(manifest))
    assert.equal(file(join(cwd,'contract.mjs'),'utf8'),core.source)
    for(const id of ['street','interactive','interior','animation','play','work']){
      const p=id==='work'?['work.json']:['examples/'+id+'.json','examples/'+id+'.site.json']
      run(process.execPath,['finish.mjs',...p],{cwd})
      const read=f=>JSON.parse(file(join(cwd,f)))
      const verified=checkPackage(read('place.br.json'),id==='work'?site:read(p[1]),false)
      assert.equal(verified.repairs.length,0)
      if(id==='play'){
        assert.equal(read('PLAY.json').items.grapple.slot,'big')
        assert.equal(verified.play.shops[0].kind,'equipment')
        assert.equal(verified.play.vehicles[1].kind,'jetski')
        assert.ok(verified.play.routes.some(r=>r.kind==='delivery'))
      }
    }
    if(name==='turning-torso'){
      const original=JSON.parse(file(join(cwd,'work.json')))
      const edit={id:'creator-room',rev:9}
      const zip=makeKit({site,atlas,core,map,engine:engines[1],deadline:'22 Dec 2026 18:00',name,original,edit})
      writeFileSync(join(cwd,'kit.zip'),zip)
      run('python3',['-m','zipfile','-e','kit.zip','.'],{cwd})
      run(process.execPath,['finish.mjs'],{cwd})
      const out=JSON.parse(file(join(cwd,'place.br.json')))
      assert.deepEqual(out,{...original,update:{id:edit.id,revision:9}})
      assert.throws(()=>checkPackage(original,JSON.parse(file(join(cwd,'site.json')))),/base revision/)
      assert(file(join(cwd,'START.md'),'utf8').includes('Claude Opus 5.6'))
      console.log('PASS offline portable update and alternate assistant option')
    }
    console.log('PASS',name,'standalone kit and 5 examples',bytes.length,'bytes')
  }
}finally{globalThis.fetch=previous;rmSync(cwd,{recursive:true,force:true})}
