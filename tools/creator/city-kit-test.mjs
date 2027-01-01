// Helsinki is a fixture in a disposable, in-memory database only. Neither
// this test nor the example edits below can publish to a hosted account.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {mkdtempSync,readFileSync as file,writeFileSync as save,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {setup} from './env.mjs'
import {randomBytes} from 'node:crypto'
import {api} from '../../worker/api.js'
import {portable} from './portable.mjs'
import {citySite,cityPoint,cityBounds} from '../../src/creator/city-stream.js'
import {local} from '../../src/creator/site.js'
import {makeNavigation,acceptsBuild,readBuildUrl} from '../../src/creator/delivery-protocol.js'
import {proposeCity} from '../../src/creator/city-plan.js'
import {makeCityKit} from '../../src/creator/city-kit.js'
import {checkCityPackage} from '../../src/creator/city-contract.js'
import {checkCityParts} from '../../src/creator/contract.js'
import {viewerSnapshot} from '../../src/creator/kit.js'

const {state,send,atlas,db,req,env}=setup()
const city={id:'658225',name:'Helsinki',ll:[24.94,60.17],country:'Finland'}
state.atlas.cityIndex=[city]
const {plan,maps,sites}=await proposeCity(atlas,city)
assert(plan.scale==='centre'&&plan.chunks.length>=2)
const cwd=mkdtempSync(join(tmpdir(),'br-helsinki-'))
const read=name=>JSON.parse(file(join(cwd,name)))
const write=(name,data)=>save(join(cwd,name),JSON.stringify(data))
const run=(action,n)=>exec(process.execPath,['city.mjs',action,...(n?[String(n)]:[])],{cwd,encoding:'utf8',stdio:'pipe'})
try{
  let core={source:portable,license:file('LICENSE','utf8')},snapshot
  if(process.argv.includes('--built')){
    const {default:worker}=await import('../../dist/server/index.js')
    core=await (await worker.fetch(req('creator/core'),env)).json()
    assert.equal(core.source===portable,true,'Rebuild after editing the portable checker.')
    const fetch=globalThis.fetch
    globalThis.fetch=path=>worker.fetch(req(path.slice('/api/'.length)),env)
    try{snapshot=await viewerSnapshot(core)}finally{globalThis.fetch=fetch}
  }
  const navigation=await makeNavigation(sites,core.basis)
  const kit=await makeCityKit({plan,maps,atlas,core,snapshot,navigation})
  save(join(cwd,'kit.zip'),new Uint8Array(await kit.arrayBuffer()))
  exec('python3',['-m','zipfile','-e','kit.zip','.'],{cwd})
  const {output}=read('plan.json')
  assert.match(output,/Helsinki.* 3D package\.br\.json$/)
  assert(file(join(cwd,'START.md'),'utf8').includes('node city.mjs finish'))
  assert(exec(process.execPath,['start.mjs'],{cwd,encoding:'utf8'}).includes('Kit inputs agree'))
  if(snapshot)for(const [path,bytes] of Object.entries(snapshot))assert(file(join(cwd,path)).equals(bytes))
  assert.match(file(join(cwd,'LICENSE.txt'),'utf8'),/creativecommons.org\/licenses\/by\/4.0/)
  assert.equal(file(join(cwd,'contract.mjs'),'utf8')===portable,true)
  console.log('PASS guest kit',plan.name,kit.size,'bytes,',sites.length,'chunks',snapshot?'with verified viewer':'without viewer (source test)')
  assert.throws(()=>run('check',1),/original survey/)
  const status=async(action,user,body,expected)=>{
    const [code,value]=await send('creator/'+action,user,body)
    assert.equal(code,expected,action+' · '+JSON.stringify(value).slice(0,200))
    return value
  }
  const owner='fixture-builder'
  await status('builder',owner,{name:'Staged Helsinki review',links:[]},200)
  await status('reserve',owner,{city:city.id},200)
  for(const [index,site] of sites.entries()){
    const n=index+1,path='chunks/'+n+'/',p=read(path+'work.json')
    assert.deepEqual(read(path+'site.json').selection,site.selection)
    assert(read(path+'map.json').vectors.length)
    assert(read(path+'references.json').summary.startsWith('Helsinki'))
    assert(p.street.context.features.some(o=>o.kind==='roof'))
    assert(p.street.context.features.some(o=>o.kind==='street'))
    // Keep the actual survey and fixtures separate from any authored
    // Helsinki entry. Exercise a material change without inventing evidence.
    p.name='Private QA '+n
    p.credit='© OpenStreetMap contributors (ODbL 1.0) · Offline QA fixture. Estimated materials only.'
    if(n===1){
      write(path+'work.json',p)
      assert.throws(()=>run('check',1),/original survey/)
    }
    if(n===1)assert.throws(()=>checkCityParts([site],[p],[],true,'centre'),/inferred finishes/)
    for(const [j,h] of p.street.houses.entries()){
      h.tint=['#d0b89f','#bf957b','#dddace','#b7ab95'][(index+j)%4]
      h.wall=j%2?'ochre':'lime'
    }
    assert(p.street.houses.length,'Expected an urban survey with buildings')
    write(path+'work.json',p)
    run('check',n)
    assert.equal(read(path+'street.review.json').counts.buildings,p.street.houses.length)
    assert.deepEqual(read('place.br.json'),read(path+'checked.json'))
    console.log('Checked',n,p.street.houses.length,'houses,',p.street.lanes.length,'lanes')
    if(n===1){
      run('progress')
      const progress=read('progress.br.json')
      assert.equal(checkCityPackage(progress,atlas,{partial:true}).chunks.length,1)
      assert.throws(()=>checkCityPackage(progress,atlas),/every chunk/)
      assert.throws(()=>run('finish'))
      await status('renew',owner,{package:progress},200)
      await status('publish-city',owner,{package:progress},400)
      assert.equal(db.prepare('SELECT count(*) n FROM city_builds').get().n,0)
      write(path+'work.json',{...p,name:'Changed after check'})
      assert.throws(()=>run('progress'),/Recheck changed work/)
      write(path+'work.json',p)
      assert.match(run('status'),/checked/)
    }
  }
  run('finish')
  const complete=file(join(cwd,output))
  assert(exec(process.execPath,['start.mjs','finish'],{cwd,encoding:'utf8'}).includes('Checked attachment'))
  assert(complete.equals(file(join(cwd,output))))
  assert.equal(read('manifest.json').output,output)
  assert(Array.isArray(read('seams.review.json').tasks))
  const pkg=read(output),result=checkCityPackage(pkg,atlas)
  const compact=await proposeCity(atlas,city,{adjust:-1})
  const compactPkg={...pkg,plan:compact.plan,chunks:[0,1,3,4].map(i=>pkg.chunks[i])}
  assert.equal(checkCityPackage(compactPkg,atlas).chunks.length,4)
  const policy=read('manifest.json').delivery
  assert.equal(policy.enabled,false)
  const route=readBuildUrl(new URL(policy.importUrl).hash)
  assert.equal(route.navigation,navigation)
  assert(await acceptsBuild(route,pkg))
  assert(!await acceptsBuild(route,compactPkg),'cannot import another area with the same first chunk')
  assert(!await acceptsBuild(route,pkg.chunks[0]),'one chunk is not a complete city')
  console.log('PASS combined-area import link binds every part of the original selection')
  if(snapshot)console.log(exec(process.execPath,['tools/creator/city-ui-test.mjs',join(cwd,output)],{encoding:'utf8'}).trim())
  assert.deepEqual(result.package,pkg)
  assert(result.links.length>=sites.length-1)
  for(const origin of sites){
    const assets=sites.map((site,id)=>{
      site=citySite(origin,site)
      const links=result.links.filter(l=>l.a===id||l.b===id).map(l=>({id:l.a===id?l.b:l.a}))
      const [cx,cz]=site.game[0]
      return {site,place:{id,links},cx,cz,radius:600,here:(x,z)=>local(site.game,[x,z]),blocks:[]}
    })
    for(const link of result.links){
      const xy=cityPoint(origin,link.ll),a=assets[link.a],b=assets[link.b]
      assert(!cityBounds([a]).clear(...xy),'no exit into unloaded chunk')
      assert(cityBounds([a,b]).clear(...xy),'two-chunk passage '+link.a+'→'+link.b)
      assert(cityBounds(assets).clear(...xy),'city crossing')
      assert(!a.carBlocked(...xy,1,0))
      const [x,z]=b.here(...xy)
      b.blocks.push({x,z,w:1,d:1})
      assert(!a.clear(...xy)&&a.carBlocked(...xy,1,0),'respect neighbour collision')
      b.blocks.length=0
    }
    assert(!assets[0].clear(0,0))
  }
  assert.throws(()=>checkCityParts(sites,pkg.chunks,[],false,'centre'),/walkable connection/)
  assert.throws(()=>checkCityPackage({...pkg,chunks:[...pkg.chunks,pkg.chunks[0]]},atlas),/unique location/)
  const bad=structuredClone(pkg)
  bad.chunks[0].pin='unknown'
  assert.throws(()=>checkCityPackage(bad,atlas),/Chunk 1/)
  const district=await proposeCity(atlas,city,{scale:'district',district:'Kluuvi'})
  const districtData={...pkg,name:district.plan.name,plan:district.plan,chunks:pkg.chunks.slice(0,district.sites.length)}
  assert.equal(checkCityPackage(districtData,atlas).scale,'district')
  // Only disposable, locally generated files for the real browser picker test.
  if(process.env.BR_TEST_FIXTURES){
    for(const [key,data] of Object.entries({centre:pkg,district:districtData,progress:read('progress.br.json')}))
      save(join(process.env.BR_TEST_FIXTURES,key+'.br.json'),JSON.stringify(data))
  }
  // Separate disposable database. Do not mix the authenticated founder
  // with the guest, even when a session cookie happens to be present.
  {
    const guest=setup({asyncRun:true})
    guest.state.atlas.cityIndex=[city]
    const key=randomBytes(32).toString('hex')
    const submit=async(data,code,token=key)=>{
      const r=guest.req('creator/publish-city',null,{package:data})
      r.headers.set('x-br-edit',token)
      r.headers.set('x-br-rights','confirmed')
      const response=await api(r,guest.env,guest.state),out=await response.json()
      assert.equal(response.status,code,out.error)
      assert(!JSON.stringify(out).includes(token))
      return out
    }
    const count=table=>guest.db.prepare('SELECT count(*) n FROM '+table).get().n
    const seq=()=>guest.db.prepare('SELECT coalesce(max(seq),0) n FROM map_revision').get().n
    // Fail on the second member and prove that the first did not commit.
    guest.db.exec(`CREATE TRIGGER blocked AFTER INSERT ON city_parts WHEN NEW.ordinal=1
      BEGIN SELECT RAISE(ABORT,'guest capacity'); END`)
    await submit(pkg,429)
    for(const table of ['creator_versions','city_parts','city_builds','guest_volume'])assert.equal(count(table),0)
    assert.equal(seq(),0)
    guest.db.exec('DROP TRIGGER blocked')
    const result=await submit(pkg,200)
    assert.deepEqual(await submit(pkg,200),result)
    assert.equal(count('city_builds'),1)
    assert.equal(seq(),pkg.chunks.length)
    await submit(districtData,409)
    await submit(pkg,409,randomBytes(32).toString('hex'))
    assert.equal(seq(),pkg.chunks.length)
    const [,publicMap]=await guest.send('creator/catalog')
    for(const [i,id] of result.ids.entries()){
      const p=publicMap.places.find(x=>x.id===id)
      assert(p.anonymous&&!p.by&&!p.own&&!p.builder&&p.batch===result.id&&p.ordinal===i)
      assert.deepEqual((await guest.send('creator/play?id='+id))[1].package.selection,pkg.chunks[i].selection)
    }
    const [,cities]=await guest.send('creator/cities')
    assert.deepEqual(cities.cities.find(c=>c.city===city.id)?.founder,{anonymous:true})
    const [code]=await guest.send('creator/moderate?id='+result.ids[1],'curator',{hide:true})
    assert.equal(code,200)
    for(const id of result.ids)assert.equal((await guest.send('creator/play?id='+id))[0],404)
    assert(!(await guest.send('creator/catalog'))[1].places.some(p=>p.batch===result.id))
    assert(!(await guest.send('creator/cities'))[1].cities.find(c=>c.city===city.id)?.founder)
    assert.equal(seq(),pkg.chunks.length+1)
    guest.db.close()
    console.log('PASS guest combined batch, failure rollback, index, same-key retry, no credit, moderation')
  }
  await status('publish-city',null,{package:pkg},401)
  const {ids}=await status('publish-city',owner,{package:pkg},200)
  assert.equal(ids.length,sites.length)
  await status('publish-city',owner,{package:districtData},409)
  for(const [i,id] of ids.entries()){
    const [code,data]=await send('creator/play?id='+id,null)
    assert.equal(code,200)
    assert.deepEqual(data.package.selection,pkg.chunks[i].selection)
  }
  assert.equal(db.prepare('SELECT count(*) n FROM city_builds').get().n,1)
  console.log('PASS Helsinki test fixture only, private checkpoints, combined import, in-memory publication,',result.links.length,'reachable seams, direct chunk links')
}finally{
  db.close()
  rmSync(cwd,{recursive:true,force:true})
}
