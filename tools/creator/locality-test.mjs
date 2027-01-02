// Exercise the real offline gazetteer, exported ZIP and local verifier.
// No remote requests, personal drafts, third-party files or grants.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync as read,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {locality,indexLocalities,shopTitle} from '../../src/creator/locality.js'
import {makeKit,engines} from '../../src/creator/kit.js'
import {checkPackage} from '../../src/creator/contract.js'
import {works,inArea,labourId} from '../../src/creator/public-art.js'
import {siteFor} from '../../src/creator/site.js'
import {portable} from './portable.mjs'

const data=p=>JSON.parse(gunzipSync(read('src/'+p+'.gz')))
const detroit={mark:[-83.05226,42.3624]}
assert.equal(shopTitle(locality(detroit),'cafe'),'')
indexLocalities(data('atlas')[0],data('places'))
for(const [mark,language,name] of [
  [detroit.mark,'en','Coffee'],[[-83.0551,42.3307],'en','Coffee'],[[13.0079,55.5925],'sv','Fika'],
  [[12.9196,55.5551],'sv','Fika'],[[18.0663,59.3241],'sv','Fika'],[[139.74946,35.68696],'ja','喫茶店'],
  [[-99.133,19.433],'es','Café'],[[2.351,48.8566],'fr','Café'],[[179.999,0],'',''],[[-179.999,0],'','']
]){
  const l=locality({mark})
  assert.equal(l.language,language,mark.join(','))
  assert.equal(shopTitle(l,'cafe'),name)
}
assert.equal(locality({mark:[-83.03685,42.31546]}).country,'Canada')
assert.equal(locality(detroit).streets,'US')
const base=mkdtempSync(join(tmpdir(),'br-locality-'))
try{
  const atlas=data('creator/registry')
  {
    const [lon,lat]=works[0].center
    const site=siteFor(atlas,{kind:'area',lon:+(lon+.00013).toFixed(7),lat:+(lat-.000077).toFixed(7),size:60})
    const map={license:'Synthetic square for the public art test',lookup:'QA',vectors:[]}
    const core={source:portable,license:read('LICENSE','utf8')}
    const bytes=makeKit({site,map,atlas,core,engine:engines[0],name:'Möllevångstorget'})
    const at=join(base,'public-art')
    writeFileSync(at+'.zip',bytes)
    execFileSync('python3',['-m','zipfile','-e',at+'.zip',at])
    const json=p=>JSON.parse(read(join(at,p+'.json'),'utf8'))
    const ref=json('references').landmarks[0],pkg=json('work')
    assert.equal(ref.name,'Arbetets ära')
    assert.equal(ref.placement.mesh,labourId)
    assert.equal(ref.inStarter,true)
    const art=pkg.objects.find(o=>o.mesh===labourId)
    assert.deepEqual(art,ref.placement)
    assert.deepEqual(inArea(site,works[0]),{mesh:art.mesh,x:art.x,z:art.z,turn:art.turn})
    checkPackage(pkg,site,false)
    execFileSync(process.execPath,['finish.mjs'],{cwd:at,stdio:'pipe'})
    const delivered=json('place.br')
    assert.deepEqual(delivered.objects.find(o=>o.mesh===labourId),art)
    for(const key of ['x','z','turn']){
      const changed=structuredClone(pkg)
      changed.objects.find(o=>o.mesh===labourId)[key]+=.5
      assert.throws(()=>checkPackage(changed,site,false),/exact public art/)
    }
    assert.equal(inArea({...site,kind:'interior'},works[0]),undefined)
    assert.equal(inArea(siteFor(atlas,{kind:'area',lon:-83.05226,lat:42.3624,size:60}),works[0]),undefined)
    console.log('PASS Möllevångstorget kit, checked site-bound bronze, portable finish and incorrect placements')
  }
  for(const [i,[lon,lat]] of [detroit.mark,[12.9229224,55.5602497],[2.351,48.8566]].entries()){
    const site=siteFor(atlas,{kind:'area',lon,lat,size:60})
    const map={license:'Synthetic ground for a renderer check',lookup:'QA',publicFeatures:[
      {name:'Square',kind:'monument',lonLat:[lon,lat]},{name:'Other district',kind:'museum',lonLat:[lon+.012,lat]}
    ],vectors:[
      {geometry:'point',tags:{tourism:'artwork'},points:[[4,4]]}
    ]}
    const name=['Detroit','Malmö','Paris'][i],core={source:portable,license:read('LICENSE','utf8')}
    const bytes=makeKit({site,map,atlas,core,engine:engines[0],name})
    const at=join(base,'kit'+i)
    writeFileSync(at+'.zip',bytes)
    execFileSync('python3',['-m','zipfile','-e',at+'.zip',at])
    const file=p=>read(join(at,p),'utf8')
    const json=p=>JSON.parse(file(p+'.json'))
    assert.match(file('START.md'),/LOCALITY\.md/)
    for(const detail of ['public art','statues','landmark','kerbs','orientation','shopfronts','pavers','language','two permitted views','branches','grazing angles','local evidence log'])
      assert(file('LOCALITY.md').includes(detail),detail)
    assert.deepEqual(json('references').locality,locality(site))
    assert.equal(json('references').landmarks,undefined)
    assert.deepEqual(json('map').publicFeatures,[{name:'Square',kind:'monument',lonLat:[lon,lat],point:[0,0]}])
    assert.equal(json('PLAY').shops.cafe.label,['Coffee','Fika','Café'][i])
    const pkg=json('work')
    pkg.street.houses=[
      {ring:[[9,10],[15,10],[15,12],[9,12]],entry:[0,.5],wall:'brick',levels:2,roof:'flat'},
      {ring:[[-23,-21],[-10,-21],[-10,-8],[-23,-8]],entry:[1,.5],wall:'brick',levels:3,roof:'flat'}
    ]
    pkg.street.lanes=[]
    pkg.objects=[{id:'bench',mesh:'br/bench@2',x:-5,z:3,turn:0},{id:'art',mesh:'statue',x:5,z:-4,turn:0}]
    pkg.meshes=[{id:'statue',parts:[{shape:'box',size:[1,2,1],center:[0,1,0],color:'#c1c3c8'}]}]
    pkg.meshes[0].parts.push({...pkg.meshes[0].parts[0],color:'#bbbbbb'})
    writeFileSync(join(at,'work.json'),JSON.stringify(pkg))
    execFileSync(process.execPath,['finish.mjs'],{cwd:at,stdio:'pipe'})
    const report=json('street.review')
    for(const code of ['local.research','local.landmark','local.silhouette','surface.faces','interior.fit'])assert(report.tasks.some(r=>r.code===code),code)
    assert.deepEqual(report.tasks.find(r=>r.code==='interior.fit').indices,[0])
    assert(!file('place.br.json').includes('locality'))
    // A valid street can still have review items. Keep them in local
    // checks, away from the user-facing result on both delivery paths.
    assert.equal(json('manifest').delivery.enabled,false)
    const finish=(...args)=>spawnSync(process.execPath,['start.mjs','finish',...args],{cwd:at,encoding:'utf8'})
    const verbose=finish()
    assert.equal(verbose.status,0)
    assert.match(verbose.stderr,/Review interior\.fit/)
    const expected=file('place.br.json')
    const fallback=finish('--return')
    assert.equal(fallback.status,0)
    assert.equal(fallback.stderr,'')
    assert.match(fallback.stdout,/Checked attachment/)
    assert.doesNotMatch(fallback.stdout,/Review |#br-preview-|interior\.fit/)
    assert.equal(file('place.br.json'),expected)
    assert.deepEqual(json('street.review'),report)
    pkg.objects[1].mesh='missing'
    writeFileSync(join(at,'work.json'),JSON.stringify(pkg))
    const invalid=finish('--return')
    assert.notEqual(invalid.status,0)
    assert.equal(invalid.stdout,'')
    assert.match(invalid.stderr,/No file sent/)
    assert.equal(file('place.br.json'),expected)
    console.log('PASS',name,'offline kit and street review')
    console.log('PASS review warnings stay local and invalid return preserves checked bytes')
  }
}finally{rmSync(base,{force:true,recursive:true})}
