import {portable} from './portable.mjs'
// Only temporary local state. Exercise the deployed public GET routes with
// no session or owner headers, then the export code used by Map.
import {readFileSync as file,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setup} from './env.mjs'
import {survey} from './district-sample.mjs'
import {makeKit,engines,viewerSnapshot} from '../../src/creator/kit.js'
import {checkPackage} from '../../src/creator/contract.js'
import worker from '../../dist/server/index.js'
import {PerspectiveCamera,Vector3,Scene} from 'three'
import {draftViews} from '../../src/creator/views.js'

// A standalone street uses a small sky dome. Connected areas keep the
// installed city's draw range, including after an overhead inspection.
for(const [city,far,radius,peak=0] of [['Malmö',2190,2170],['Stockholm',720,706],['standalone',130,129],
  ['tower',130,129,330],['peak',130,129,8848.86]]){
  const camera=new PerspectiveCamera(65,1.6,.078,far)
  const asset={peak,place:{draft:true},pkg:{},site:{bounds:[-18,-36,18,0],joins:[{x:0,dx:0,dz:-1}]},
    world:(x,z)=>[x,z],here:()=>[0,-3.3],angle:0,startYaw:0}
  const outside={scene:new Scene(),sky:{position:new Vector3(),scale:new Vector3().setScalar(radius/129)}}
  const player={g:{visible:true}}
  const renderer={domElement:{toDataURL:()=>''},info:{render:{calls:1,triangles:0}},
    getContext:()=>({drawingBufferWidth:1040,drawingBufferHeight:650})}
  const drawPeople=Object.assign((r,s,c)=>{
    assert.equal(s,outside.scene)
    assert(c.far>=far&&c.far>radius,city+' screenshot must include the active city sky')
    assert(c.far>peak&&outside.sky.scale.x*129>peak)
    assert(outside.sky.position.equals(c.position))
  },{prepare(){}})
  const view=draftViews(asset,{player,camera,renderer,drawPeople,outside})
  for(const key of ['eye','reverse','overhead','seam','adjoining','eye']){
    const frame=view.capture(key)
    assert.deepEqual(frame.inventory.buffer,[1040,650])
    if(key==='overhead')assert(frame.eye>peak)
    assert.equal(outside.sky.scale.x,radius/129)
    assert.equal(camera.far,far)
  }
}
console.log('PASS fixed views keep the installed city range and sky on both sides of a street join')

const root=process.argv[2]
if(!root)throw Error('Provide an empty output directory outside the repository.')
mkdirSync(root,{recursive:true})
const {env}=setup(),{site,atlas,native,map,sample}=survey()
const original=globalThis.fetch
globalThis.fetch=async path=>{
  const r=await worker.fetch(new Request('https://playtest.invalid'+path),env)
  assert.equal(r.status,200,path)
  return r
}
try{
  const core=await (await fetch('/api/creator/core')).json()
  const snapshot=await viewerSnapshot(core)
  assert(snapshot?.['viewer/game.js.gz'],'Missing verified release cache')
  assert.equal(core.source,portable)
  const guides=['docs/characters.md','docs/creator-occupancy.md']
  const approved=new Set(file('tools/source-files.txt','utf8').split('\n'))
  for(const doc of guides)assert(core.reference[doc],'Missing shared guide '+doc)
  for(const [p,txt] of Object.entries(core.reference)){
    assert(approved.has(p)&&(guides.includes(p)||p.startsWith('src/')&&p.endsWith('.js')),p)
    assert.equal(txt,file(p,'utf8'))
  }
  // Use a reference update to preserve exact measured seeds and materials.
  // No input from a private package and no special case in the importer.
  const zip=makeKit({site,atlas,core,map,snapshot,engine:engines[0],name:sample.package.name,
    original:sample.package,deadline:'technical comparison'})
  writeFileSync(join(root,'kit.zip'),zip)
  execFileSync('python3',['-m','zipfile','-e','kit.zip','.'],{cwd:root})
  const read=p=>JSON.parse(file(join(root,p)))
  for(const key of ['street','malmo','interior','interactive','animation','pavilion']){
    const source='examples/'+key+'.json'
    execFileSync(process.execPath,['finish.mjs',source,'examples/'+key+'.site.json'],{cwd:root})
    assert.deepEqual(read('place.br.json'),read(source))
  }
  const pkgBasis=read('release.json').basis
  const quay=read('examples/animation.json'),port=read('examples/animation.site.json')
  for(const [change,reason] of [
    [p=>p.meshes[0].faces[0][0]=555,/invalid vertex/],
    [p=>p.meshes[0].faces[0][3]='https://example.invalid',/finish/],
    [p=>p.meshes[0].faces[0][0]=p.meshes[0].faces[0][1],/no usable area/],
    [p=>p.meshes[0].vertices[0][3]=Infinity,/finite/],
    [p=>p.meshes[0].script='no',/unsupported/],
    [p=>p.objects[1].to=[15,-9],/water/],
    [p=>p.objects[1].mesh='keeper',/display figure|unsupported/],
    [p=>p.street.patches[0].surface='upload.png',/ground surface/],
    [p=>p.street.patches[0].ring[1][0]=31,/3–24/],
    [p=>p.basis={...pkgBasis,renderer:'?'},/fingerprints/]
  ]){
    const p=structuredClone(quay)
    change(p);assert.throws(()=>checkPackage(p,port,false),reason)
  }
  const collision=read('examples/malmo.json')
  collision.street.houses[0].doors[1]=collision.street.houses[0].doors[0]
  assert.throws(()=>checkPackage(collision,site),/too close/)
  const neighbour=structuredClone(quay)
  const wall=ring=>({ring,wall:'brick',roof:'slate'})
  const west=[[-20,-6],[-12,-8],[-10,0],[-18,2]]
  const east=[[-12,-8],[-4,-10],[-2,-2],[-10,0]]
  for(const winding of [east,east.slice().reverse()]){
    neighbour.street.houses=[wall(west),wall(winding)]
    assert.doesNotThrow(()=>checkPackage(neighbour,port,false))
  }
  for(const ring of [west,east.map(([x,z])=>[x-.001,z]),[[-12,-8],[-6,-3],[-15,7],[-10,0]]]){
    neighbour.street.houses=[wall(west),wall(ring)]
    assert.throws(()=>checkPackage(neighbour,port,false),/collides|crossing/)
  }
  console.log('PASS all six example pairs, bounded geometry, blocked water, overlapping doors and script rejection')
  execFileSync(process.execPath,['finish.mjs'],{cwd:root})
  const pkg=JSON.parse(file(join(root,'place.br.json')))
  const control=await (await fetch('/api/creator/play?id=frihamnsallen')).json()
  assert.deepEqual(pkg,control.package)
  assert.deepEqual(pkg,JSON.parse(file(join(root,'work.json'))))
  assert(!(await (await fetch('/api/creator/catalog')).json()).places.some(x=>x.id==='frihamnsallen'))
  for(const [i,h] of native.entries()){
    const o=pkg.street.houses[i]
    assert.deepEqual(o.ring.flat().map(v=>Math.round(v*10)),h[0][0])
    assert.equal(h[2],o.levels);assert.equal(h[3],o.height);assert.equal(h[6],o.seed)
  }
  assert(!pkg.objects.some(o=>o.primary||o.next))
  const {repairs,stats}=checkPackage(pkg,site,false)
  assert.deepEqual(repairs,[])
  console.log('PASS signed-out core and verified renderer, transcode ZIP to one unchanged playable return, matched building survey, private unclaimed sample',zip.length,core.basis,stats)
}finally{globalThis.fetch=original}
