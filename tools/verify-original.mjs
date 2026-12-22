import assert from 'node:assert/strict'
import * as T from 'three'
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {zones,addMalmoAreas} from '../src/districts.js'
import {localZone} from '../src/world-atlas.js'
import {readDistrict,designFor,makeDistrict} from '../src/world-kits.js'
import {readInterior,buildInteriorKit} from '../src/interior-kit.js'
import {vistaPlay} from '../src/vista-play.js'
import {lookout,landingHealth} from '../src/loft.js'
import {terrain} from '../src/terrain.js'
import {actionPose,objectActions} from '../src/art-actions.js'
import {unpackArt} from '../src/mesh-load.js'

addMalmoAreas(JSON.parse(gunzipSync(readFileSync('src/malmo-areas.gz'))))
const spec=localZone(zones.find(z=>z.label===(process.argv[2]?'Rundelen · Ebbas hus park':'Bruksgatan')))
const district=designFor(spec,readFileSync('src/view-checklist.md','utf8'))
const room=buildInteriorKit({slot:'fixture.1',label:'Fixture'})
const review={confirmed:true,views:['Synthetic test front','Synthetic test rear'],activity:'everyday'}
const design={building:null,floors:4,height:15,finish:'red-brick',roof:'flat',frontage:0,approach:'minX',spacing:3.4,source:'Synthetic fixture'}
const windows=[{building:0,edge:-1,floor:-1,centres:[],width:.53,height:.6,rise:.08,panes:2,transom:.75,frame:'#244758',trim:'#EBAB64',glass:'#529BAB'}]
for(const inside of [true,false]){
  const dir=mkdtempSync(join(tmpdir(),'original-test-'))
  try{
    const save=(name,o)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(o))
    const python=(...argv)=>execFileSync('python',argv,{cwd:dir,stdio:'pipe'})
    writeFileSync(join(dir,'kit.zip'),inside?room.bytes:Buffer.from(district.kit,'base64'))
    python('-m','zipfile','-e','kit.zip','.')
    assert.match(readFileSync(join(dir,'STREET-LIFE.md'),'utf8'),/drive on the right/)
    assert.match(readFileSync(join(dir,'PLAY.md'),'utf8'),/grapple/)
    assert.match(readFileSync(join(dir,'PROMPT.md'),'utf8'),/PLAY.md/)
    assert.throws(()=>python('export.py'),/Stop. Request/)
    save('photo-review',review)
    if(!inside){
      save('design',design)
      const l=Math.min(...spec.building.map(p=>p[0])),z=spec.building[0][1]
      save('details',{windows,paths:[{kind:'slabs',color:'#ffffff',width:2,path:[[l-3,z],[l-3,z+3]]}],objects:[],tiles:[],assets:[]})
    }
    assert.throws(()=>python('export.py'),/original.json/)
    const [x,z]=inside?[1,1]:spec.building[0]
    const vertices=[[x,.4,z,0,0,'#ffffff'],[x+.45,.4,z,1,0,'#ffffff'],[x,1,z,0,1,'#ffffff']]
    const interaction={name:'Fixture',message:'First',tap:'inspect',double:'light'}
    const art={textures:{art0:[64,Buffer.alloc(64*64*3,145).toString('base64')]},meshes:[{texture:'art0',vertices,interaction}]}
    const output=()=>{
      save('original',art)
      python('export.py')
      return readFileSync(join(dir,readdirSync(dir).find(n=>n.startsWith('3D'))))
    }
    assert.throws(output,/Invalid interaction/)
    interaction.tap='rattle';interaction.double='light'
    const prop={texture:'art0',vertices:vertices.map(([x,y,z,...v])=>[x,y-.35,z+.52,...v])}
    art.meshes.push(prop)
    assert.throws(output,/Missing good and mischief/)
    prop.interaction={name:'Carved seat',tap:'break',double:'sit',message:''}
    if(!inside){
      const shell={role:'building',texture:'solid',vertices:vertices.slice()}
      art.meshes.push(shell)
      assert.throws(output,/real depth/)
      const corners=Array.from({length:8},(_,i)=>[x+4+(i&1)*4,(i&2)*3,z+2+(i&4),0,0,'#ffffff'])
      shell.vertices=[[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]].flatMap(([a,b,c,d])=>[a,b,c,a,c,d].map(i=>corners[i]))
      const h=design.height
      const top=[[x,h,z],[x+.6,h+.3,z],[x,h,z+.7]]
      art.meshes.push({texture:'solid',role:'architecture',vertices:top.map(v=>[...v,0,0,'#ffffff'])})
    }
    const zip=output()
    {
      const {lifeRules,life28,legacyLife}=await import('../src/life-rules.js')
      const {storeZip}=await import('../src/world-kits.js')
      const packet=JSON.parse(python('-c','import zipfile,glob;print(zipfile.ZipFile(glob.glob("3D*.zip")[0]).read("scene.json").decode())'))
      assert.deepEqual(packet.life,lifeRules)
      assert.equal(packet.life.revision,30)
      const check=life=>{
        const bytes=storeZip({'scene.json':JSON.stringify({...packet,life})})
        return inside?readInterior(bytes,'fixture.1'):readDistrict(spec,bytes)
      }
      for(const prior of [undefined,legacyLife,life28])await check(prior)
      for(const key of ['residents','portrait','wardrobe','lod'])
        await assert.rejects(check({...lifeRules,[key]:'flat'}),/street life profile/)
      packet.life.drivers='wrong-way'
      await assert.rejects(check(packet.life),/street life profile/)
    }
    if(!inside&&process.argv[2])writeFileSync(process.argv[2],zip)
    const group=inside?(await readInterior(zip,'fixture.1')).group:makeDistrict(await readDistrict(spec,zip),0).scene
    const panel=group.getObjectByName('Fixture')
    assert.equal(panel.material.map.image.data[0],145)
    const actions=objectActions()
    const barriers=[]
    actions.add(group,barriers,inside)
    assert.equal(actionPose(panel.userData.rule.double),'smash')
    actions.play(panel,true)
    assert(panel.material.emissive.r>0)
    const pristine=panel.geometry.attributes.position.array.slice()
    actions.play(panel,false)
    actions.update(.13)
    assert.notDeepEqual(panel.geometry.attributes.position.array,pristine)
    actions.update(1)
    const fractured=panel.geometry.attributes.position.array.slice()
    actions.update(15)
    assert.deepEqual(panel.geometry.attributes.position.array,fractured)
    assert.equal(actions.action(panel,false),'repair')
    actions.play(panel,true)
    assert.deepEqual(panel.geometry.attributes.position.array,pristine)
    assert(panel.userData.on&&!panel.userData.damaged)
    actions.reset()
    assert(!panel.userData.on&&!panel.userData.damaged)
    const seat=group.getObjectByName('Carved seat')
    const box=actions.physical(seat)
    assert(box.kind==='bench'&&barriers.includes(box)&&box.planks.length)
    if(!inside){
      assert(barriers.some(b=>Math.abs(b.w-4)<.02&&Math.abs(b.d-4)<.02&&b.h===6))
      const t=terrain(group,barriers)
      const offset=seat.parent.position
      assert(Math.abs(t.roofAt(x+offset.x+.25,z+offset.z+.22,16)-15.125)<.02)
    }
    if(inside){
      await assert.rejects(readInterior(zip,'fixture.2'),/different entrance/)
      await assert.rejects(readInterior(new Uint8Array(8388609),'fixture.1'),/8 MiB/)
    }
    console.log('Original mesh, texture and actions verified',inside?'room':spec.label)
  }finally{rmSync(dir,{recursive:true})}
}
assert.throws(()=>unpackArt({version:1,textures:{},parts:[['solid','',{}]]},[0,0,8,6],true),/interaction/)
assert.equal(landingHealth(2.7,100),10)
assert.equal(landingHealth(3,5),5)
assert.equal(landingHealth(23.7,100),0)
const scene=new T.Scene(),block=new T.Group(),g=new T.Group(),body=new T.Group(),head=new T.Group()
scene.add(g,block);g.add(body);body.add(head)
head.add(new T.Mesh(new T.SphereGeometry(.4)))
g.position.z=-90
const p={g,head,body,limbs:[]},camera=new T.PerspectiveCamera(50,1,.1,300)
const play=vistaPlay({scene,block,people:[p]})
scene.updateMatrixWorld(true)
const hit=play.pick(camera)
assert.equal(hit?.piece,head)
const wall=new T.Mesh(new T.BoxGeometry(12,3,12))
wall.position.z=-45;block.add(wall);scene.updateMatrixWorld(true)
assert.equal(play.pick(camera),null)
play.hit(hit);assert(!head.visible);play.update(.2);play.update(2);assert(!head.visible&&p.staysDown);play.reset();assert(head.visible)
wall.position.y=1.5
const door={x:0,z:-39,nx:0,nz:1}
const roof=lookout(door,block)
assert(roof.supports(0,-43)&&!roof.supports(8,-43))
wall.rotation.x=.12
assert.equal(lookout(door,block),null)
console.log('Vista distance, occlusion, recovery and flat roof tests passed')
