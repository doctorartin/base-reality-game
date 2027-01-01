// No account, external requests or shared browser state. Test the actual
// selection contract and the only information a copied build link carries.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {surveyLabels} from '../../src/creator/geo-labels.js'
import {guideIndex} from '../../src/creator/geo-data.js'
import {geographicPlan} from '../../src/creator/geo-plan.js'
import {compactPlan,compactChoice,compactLevels} from '../../src/creator/compact-street.js'
import {streetReference,streetDraft} from '../../src/creator/region-plan.js'
import {reviewStreet} from '../../src/creator/quality.js'
import {streetIndex,regionalReference} from '../../src/creator/reference.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {checkPackage} from '../../src/creator/contract.js'
import {siteFor,selectionKey,intersectsPlace,contains} from '../../src/creator/site.js'
import {proposeCity,linkedProposal,estimatedCity} from '../../src/creator/city-plan.js'
import {roadEntries} from '../../src/creator/region-guide.js'
import {localTicket,buildLink,readLink,externalTarget,browserRoute,portableKit} from '../../src/creator/kit-link.js'
import {ll} from '../../src/malmo/places.js'
import {streetBadge} from '../../src/creator/area-controls.js'

for(const w of [320,360,390,412,640])for(const h of [138,162,200,208,362,517]){
  const area={left:0,w,h,short:h<208},v={project:p=>p}
  const here=[w/2,h/2]
  const roofs=[[[[w/2-46,52],[w/2+44,46],[w/2+46,92],[w/2-41,96]]]]
  for(const [half,py] of [[59,35],[59,h/2],[90,h/2]]){
    const player=[w/2,py],raw=JSON.stringify([player,here,roofs])
    const [x,y]=streetBadge(roofs,v,area,w/2,py,half,half===90?here:null,26,player)
    assert(x>=half&&x+half<=w&&y>=22&&y+19<h)
    assert(Math.abs(x-w/2)>=half+19||Math.abs(y-py)>=39,[w,h,half,x,y])
    if(area.short&&y<70)assert(x+half<=w-130)
    assert.equal(JSON.stringify([player,here,roofs]),raw)
  }
}
console.log('PASS 90 short and full map arrangements, heading separated from size, zoom and recenter')

globalThis.location=new URL('https://isolated.invalid/?draft=never-forward&token=no-secret#not-this')
const unpack=p=>JSON.parse(gunzipSync(file('src/'+p+'.gz')))
const atlas=unpack('creator/registry'),db=unpack('malmo/street-offers'),source=unpack('malmo'),{roads}=source
source.nearby=streetIndex(roads,source.buildings)
const fresh=(pos,claims=[])=>compactPlan(atlas,claims,pos,null,db,roads)
const home=[1055,-43.35],base=fresh(home)
assert(base&&!base.alternate&&base.choices.length>=2)
const [first,expanded]=base.choices
assert.equal(first.section[0].name,'Hornsgatan')
assert.equal(first.offer.houses.length,1)
assert.equal(first.section[0].sides.filter(s=>s.length>0).length,1)
assert(contains(first.site.ring,ll(...home)))
assert(expanded.area>first.area&&expanded.offer.houses.length>1)
assert(!intersectsPlace(first.site,{kind:'area',ring:null}))
const adjacent=fresh([996,-40])
assert(adjacent&&first.key!==adjacent.choices[0].key)
assert.equal(fresh(home).choices[0].key,first.key)
assert.equal(streetDraft(base.choices,[{kit:true,selection:expanded.site.selection}]).index,1)
const blocked=fresh(home,[first.site])
assert(!blocked||blocked.choices.every(c=>!intersectsPlace(c.site,first.site)))
assert.throws(()=>compactChoice(atlas,db,first.street[0],100,roads))
for(const pos of [home,[996,-40],[1466.755,-912.945],[-758.04,1083.685],[909.525,-354.545],[653.638,1730.926]]){
  const plan=fresh(pos)
  assert(plan&&!plan.alternate)
  for(const [j,c] of plan.choices.entries()){
    const {site,section,offer}=c
    assert.deepEqual(siteFor(atlas,site.selection).ring,site.ring)
    assert.equal(compactLevels(atlas,[],db,c.street[0],roads)[j].key,selectionKey(site.selection))
    const entries=roadEntries(site,roads,[...new Set([c.street[0],...db.rows[c.street[0]][7].slice(0,j)].map(i=>db.rows[i][0]))])
    assert(entries.length>=2,section[0].name)
    // Use the real start file as well as a synthetic missing-frontage case.
    // Connected roofs may share one shell. Each surveyed part must survive.
    const real=streetReference(regionalReference(site,source),c),coverage={}
    const work=nativePlan(site,real,section[0].name,coverage)
    const actual=checkPackage(work,site,false)
    assert(work.street.houses.length&&work.street.lanes.length)
    assert.equal(c.footprints.length,offer.houses.length)
    for(const [n,id] of offer.houses.entries()){
      assert.equal(real.vectors[n].id,id)
      assert.deepEqual(real.vectors[n].lonLat,c.footprints[n][0])
      assert.equal(coverage.inventory[n].status,'retained')
    }
    assert(!reviewStreet(actual,site,real).tasks.some(t=>t.code==='street.sides'))
    const map=streetReference({vectors:[]},c)
    const rows=map.vectors
    assert.equal(rows.length,offer.houses.length)
    const street={version:3,houses:rows.map(b=>({ring:b.points,holes:b.holes})),
      lanes:map.streetArea.blocks.flatMap(q=>q.points.slice(1).map((p,i)=>[...q.points[i],...p,q.width]))}
    const check=()=>reviewStreet({package:{format:3,objects:[],street},stats:{triangles:0,parts:0,bytes:0}},site,map)
    assert(!check().tasks.some(t=>t.code==='street.sides'))
    street.houses=[]
    assert(check().tasks.some(t=>t.code==='street.sides'))
  }
  console.log('PASS',plan.choices[0].section[0].name,plan.choices.map(c=>Math.round(c.area)), 'm² and actual road crossings')
}
const ticket=localTicket()
const row={ticket,kit:true,id:'secret-id',filename:'secret-file',name:'secret-custom',
  raw:'secret-package',build:'secret-build',email:'secret-user',engineIndex:1}
{
  const {site}=geographicPlan(atlas,guideIndex(unpack('creator/geographic-guides')),[],[13.0156171,55.6092669]).choices[0]
  const vectors=['Frihamnsviadukten','Hornsgatan'].map(name=>({geometry:'street centreline',name}))
  const names=surveyLabels({vectors})
  const publicLabel=Array.from(names.keys())[1]
  assert.equal(surveyLabels({vectors:vectors.reverse()}).get(publicLabel),'Hornsgatan')
  assert.equal(surveyLabels({vectors:[]}).get(publicLabel),undefined)
  const data={...row,selection:site.selection,publicLabel}
  for(const qa of [false,true]){
    const target=await readLink(new URL(await buildLink(data,qa,'x')).hash,atlas)
    assert.equal(target.publicLabel,publicLabel)
    assert.deepEqual(target.site.selection,site.selection)
    assert.equal(target.channel,qa?undefined:'x')
    assert(!JSON.stringify(target).includes('secret'))
    const plain=await readLink(new URL(await buildLink({...data,publicLabel:'secret-user-title'},qa)).hash,atlas)
    assert.equal(plain.publicLabel,undefined)
    assert.equal(plain.channel,undefined)
    assert.deepEqual(plain.site.selection,site.selection)
  }
  console.log('PASS original public survey street label only, canonical area, old links, QA attribution')
}
for(const choice of base.choices){
  const {site,street}=choice
  const item={...row,selection:site.selection,street}
  for(const qa of [false,true]){
    const link=await buildLink(item,qa)
    const u=new URL(link)
    assert.equal(u.search,'?create=area'+(qa?'&qa=owner':''))
    assert(u.hash.startsWith('#kit1-u')&&link.length<1200)
    assert(!Buffer.from(u.hash.slice(7),'base64url').toString('utf8').includes('secret'))
    const res=await readLink(u.hash,atlas)
    assert.equal(res.ticket,ticket)
    assert.equal(res.engine,1)
    assert.deepEqual(res.site,site)
    assert.deepEqual(compactChoice(atlas,db,...res.street,roads).site.ring,site.ring)
    assert.equal(externalTarget(link,false),link)
    const intent=externalTarget(link,true)
    assert.equal(intent.split('#Intent;')[0].replace('intent://','https://'),link)
    assert.throws(()=>externalTarget(link.replace('isolated.invalid','wrong.invalid'),true))
    for(const bad of ['#kit1-u','junk',u.hash.slice(0,-7),'#kit1-dAA','#kit1-u'+'A'.repeat(36000)])
      await assert.rejects(readLink(bad,atlas))
  }
  for(const flag of ['edit','room','trial','stale','legacy']){
    const privateRow={...item,[flag]:true}
    assert(!portableKit(privateRow))
    assert.equal(await buildLink(privateRow),null)
  }
}
assert(browserRoute('TwitterAndroid/1 Android').embedded)
assert(browserRoute('Android 13; wv) Version/4.0 Chrome/119').embedded)
assert(browserRoute('Android Chrome/150','https://t.co/x').embedded)
assert(browserRoute('Android Chrome/150','android-app://com.twitter.android').embedded)
assert(!browserRoute('Android Chrome/150','https://twitter.com.invalid/').embedded)
assert(!browserRoute('Android Chrome/150','https://example.test/').embedded)
assert(!browserRoute('Mozilla desktop Firefox/138','https://x.com/').embedded)
console.log('PASS exact area, optional local lookup, X detection, HTTPS and Android handoff, redaction and damaged fragment recovery')
const city={id:'658225',name:'Helsinki',ll:[24.93545,60.16952]}
for(const opts of [{scale:'centre',adjust:-1},{scale:'centre',adjust:1},{scale:'district',district:'Kluuvi'},{scale:'district',point:[24.9431,60.17]}]){
  const original=await proposeCity(atlas,city,opts)
  const url=await buildLink({...row,expectedPlan:original.plan,district:opts.district})
  const recovered=await readLink(new URL(url).hash,atlas)
  const candidate=linkedProposal(atlas,city,recovered,original)
  assert.deepEqual(original.plan.chunks,candidate.plan.chunks)
  assert.deepEqual(original.ring,candidate.ring)
}
const other={id:'123456789',name:'Test',ll:[11.99,57.705]}
const basic=estimatedCity(atlas,other)
const link=await buildLink({...row,expectedPlan:basic.plan,estimated:true})
const loaded=await readLink(new URL(link).hash,atlas)
assert.deepEqual(linkedProposal(atlas,other,loaded,basic).ring,basic.ring)
console.log('PASS surveyed and estimated centre, named and custom district reprepare without account or private package')
