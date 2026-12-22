// Read the same façade calls and collision map as the streamed game.
import './headless.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const {Group,MeshBasicMaterial}=await import('three')
const {Batch}=await import('../../src/stockholm/geometry.js')
const {load}=await import('../../src/malmo/data.js')
const {navigation}=await import('../../src/malmo/navigation.js')
const {segmentIndex,kerbSigns,hardscape}=await import('../../src/malmo/paving.js')
const {collectSights}=await import('../../src/malmo/sights.js')
const {populate}=await import('../../src/malmo/furniture.js')
const {prepareHouses,paintHouse}=await import('../../src/malmo/facades.js')
const {entrances}=await import('../../src/malmo/access.js')
const {edge,xz}=await import('../../src/malmo/places.js')
const data=await load(),nav=navigation(data),roads=segmentIndex(data),mats={letter(){return [0,0,1,1]}}
mats.ink=mats.glass=mats.leaf=mats.label=new MeshBasicMaterial()
kerbSigns(mats)
hardscape(new Group(),data,mats,nav,roads)
const anchors=collectSights(data,nav)
const {props}=populate(data,nav,roads,mats)
prepareHouses(data,mats)
const access=entrances(nav,roads)
for(const {q,build} of anchors)access.visit(new Batch(mats),q,build,true)
for(const q of data.houses)if(!q.custom&&!q.old)access.visit(new Batch(mats),q,paintHouse,true)
const all=[...access.catalog.values()]
const rows=all.map(d=>[d.slot,d.label,d.district.id,d.x,d.z,d.nx,d.nz,d.width,d.height,d.lip,d.sill,d.approximate])
const eligible=data.houses.filter(q=>!q.old&&q.ring&&q.base<.58&&q.h>2.1&&edge(...xz(q.x,q.z))>.01)
const missing=eligible.filter(q=>!q.entries?.length)
const bad=all.filter(d=>!nav.safe(d.x+(d.lip+.64)*d.nx,d.z+(d.lip+.64)*d.nz))
console.log('Door audit',JSON.stringify({entries:all.length,accessible:all.length-bad.length,service:all.filter(d=>d.approximate).length,buildings:eligible.length,withoutApproach:missing.length,props:props.length,tower:all.filter(d=>d.label==='Turning Torso').length}))
assert(all.some(d=>d.label==='Turning Torso'&&!d.approximate))
assert(all.every(d=>Number.isFinite(d.x+d.z+d.width+d.height+d.lip)&&Math.abs(Math.hypot(d.nx,d.nz)-1)<1e-6))
assert(all.length>=500)
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({rows,missing:missing.map(q=>[q.id,q.name,q.h,q.x,q.z,q.base,q.r-q.l,q.d-q.t,q.custom,q.entries?.length]),bad:bad.map(d=>d.slot)}))
