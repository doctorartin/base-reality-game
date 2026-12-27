// Run with node --import ./tools/malmo/headless.mjs tools/rooms/balcony-test.mjs.
// Use actual façade batches and collision data. No WebGL or controller.
import assert from 'node:assert/strict'
import * as T from 'three'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {collectSights} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {paintHouse,prepareHouses} from '../../src/malmo/facades.js'
import {bearing,scale} from '../../src/malmo/places.js'
import {Batch} from '../../src/stockholm/geometry.js'
import {lineTarget} from '../../src/play/roof-lines.js'
import {launchPath} from '../../src/play/gear-rules.js'
import {malmoBuilding} from '../../src/rooms/city.js'
import {captureBalconies,balconies} from '../../src/rooms/balconies.js'
import {frontages} from '../../src/creator/living.js'
import {creatorBuildings} from '../../src/creator/occupancy.js'
import {threshold} from '../../src/creator/contract.js'
import {windowRow} from '../../src/creator/window-rows.js'
import {skinRay} from '../../src/rooms/strike-ray.js'

const data=await load(),group=new T.Group(),scene=new T.Scene()
scene.add(group)
group.position.set(-15,0,25);group.rotation.y=bearing;group.scale.set(scale,1,scale)
const ink=new T.MeshBasicMaterial({side:T.DoubleSide})
ink.onBeforeCompile=()=>{} // Retain tile IDs in Batch, as the real city atlas does.
const mats={ink,glass:ink,label:ink,leaf:ink,letter:()=>[0,0,1,1],letters:{lock(){}},seal(){}}
const nav=navigation(data),roads=segmentIndex(data),city={group,nav}
kerbSigns(mats);hardscape(group,data,mats,nav,roads)
const sights=new Map(collectSights(data,nav).map(({q,build})=>[q,build]))
populate(data,nav,roads,mats);prepareHouses(data,mats)

function verify(mesh,p){
  const {x,z,nx,nz,level,width,depth}=p
  assert(Math.abs(Math.hypot(nx,nz)-1)<1e-8)
  assert(p.supports(x,z))
  assert(!p.supports(x+nx*depth/2,z+nz*depth/2))
  assert(!p.supports(x+nz*width/2,z-nx*width/2))
  mesh.updateWorldMatrix(true,true)
  const foot=new T.Vector3(x,level+.42,z)
  const ground=new T.Raycaster(foot,new T.Vector3(0,-1,0),0,.46).intersectObject(mesh)[0]
  assert(ground&&Math.abs(ground.point.y-level)<.002,'match finished slab top')
  assert(!new T.Raycaster(foot,new T.Vector3(0,1,0),0,1.35).intersectObject(mesh).length,'headroom')
}
function native(id,x,z){
  const q=data.houses.find(q=>q.id===id),b=malmoBuilding(city,q)
  const draw=()=>{
    const batch=new Batch(mats),mesh=new T.Group()
    captureBalconies(batch,q,group,mesh)
    const paint=sights.get(q)||paintHouse
    paint(batch,q,true)
    batch.finish(mesh,'Street detail')
    group.add(mesh)
    return mesh
  }
  assert.equal(balconies(b).length,0)
  const mesh=draw(),list=balconies(b)
  assert(list.length&&balconies(b)===list)
  const p=x==null?list[0]:list.find(p=>Math.hypot(p.x-x,p.z-z)<.002&&p.level<5)
  assert(p,'missing landing '+id)
  verify(mesh,p)
  if(x!=null){
    const {x,z,nx,nz,depth,level}=p
    const eye=new T.Vector3(x+nx*7.5,1.58,z+nz*7.5)
    const rail=new T.Vector3(x+nx*depth/2,level+.92,z+nz*depth/2)
    const d=eye.distanceTo(rail)
    assert(d<18&&nav.safe(eye.x,eye.z,0,.5))
    const sight=new T.Raycaster(eye,rail.sub(eye).normalize(),0,d-.23)
    assert(!sight.intersectObject(mesh).length,'clear approach to rail')
    const homes={roofs:()=>[b],active:new Map()}
    const player={x:eye.x,z:eye.z,level:0}
    const input={yaw:Math.atan2(nx,nz),pitch:-.32,player,homes,clear:()=>0,legacy:()=>null}
    let line=lineTarget(input)
    assert.equal(line?.balcony,p)
    let count=0
    while(line?.balcony){
      assert(line.level>player.level)
      const path=launchPath({...player},line)
      assert(path)
      path.at(path.seconds,player)
      assert(line.supports(player.x,player.z))
      assert(++count<=list.length)
      const high=line
      const outward={...input,high,yaw:input.yaw+Math.PI}
      const down=lineTarget({...outward,pitch:.52})
      assert(down?.down&&down.level<player.level,'clear rappel to deck or street')
      line=lineTarget(outward)
    }
    console.log('PASS',id,count,'successive outward deck casts and descent checks')
    console.log(id,'street x,z,yaw',eye.x,eye.z,Math.atan2(nx,nz),'landing x,y,z',x,level,z)
  }
  mesh.visible=false
  assert(!balconies(b).length&&!p.supports(p.x,p.z))
  mesh.visible=true
  q.covered=true
  assert(!balconies(b).length&&!p.supports(p.x,p.z))
  q.covered=false
  mesh.removeFromParent()
  assert(!balconies(b).length&&!p.supports(p.x,p.z))
  const replacement=draw()
  assert.equal(balconies(b).length,list.length)
  assert(!p.supports(p.x,p.z),'retired detail stays retired')
  replacement.removeFromParent()
}
native(246633,181.60783,-22.54740)
native(940745,-157.62301,252.67360)
native(692976)
native(515373)
console.log('PASS native apartments, loggias, older street rows and promenade, detail visibility, lot replacement and eviction')

// The creator façade emits the same boxes in a rotated placement. No
// doors or extra upload fields are needed to identify the source house.
const home={ring:[[-8,-7],[8,-7],[8,7],[-8,7]],style:'render',wall:'lime',roof:'flat',levels:4,height:12.4}
const pkg={name:'House',street:{version:2,houses:[home]}},before=JSON.stringify(pkg)
const host=new T.Group(),batch=new Batch(mats),world=(x,z)=>[420+z,123-x]
host.position.set(420,0,123);host.rotation.y=Math.PI/2;scene.add(host)
const site={kind:'area',mark:[1,2]},doors=frontages(batch,site,pkg,host,world)
batch.finish(host,'District houses')
const [house]=creatorBuildings({pkg,site,world,street:{doors},group:host,roomClear:()=>true})
const [deck]=balconies(house)
assert(deck)
verify(host,deck)
host.removeFromParent()
assert(!balconies(house).length&&!deck.supports(deck.x,deck.z))
assert.equal(JSON.stringify(pkg),before)
console.log('PASS rotated creator apartment, genuine slab, unchanged upload and unmount')

// Exercise the actual place/3 renderer, including alternate rails counted
// from the submitted vertex even when the house is normalized for drawing.
function windows(reverse,skin){
  const ring=reverse?[[8,-7],[-8,-7],[-8,7],[8,7]]:home.ring
  const rows=[
    {edge:0,from:0,to:0,pattern:'sash',count:5,width:1.2,height:1.5,sill:.74},
    {edge:0,from:1,to:1,pattern:'arch',count:4,width:1.48,height:1.65,sill:1.02,balconies:'alternate'},
    {edge:0,from:2,to:2,pattern:'solid'},
    {edge:0,from:3,to:3,pattern:'frame',count:4,width:1.36,height:1.72,sill:.68},
    {edge:0,from:4,to:4,pattern:'glass',count:4,width:1.36,height:1.8,sill:.6,balconies:'each'},
    {edge:1,from:0,to:3,pattern:'solid'},
    {edge:2,from:2,to:2,pattern:'frame',count:3,width:1.55,height:1.2,sill:.5}
  ]
  const h={...home,id:'wing',ring,levels:5,height:16,front:[0],doors:[[0,.5]],construction:{version:1,windows:rows}}
  if(skin)h.skin=skin
  const pair={...h,construction:{windows:[{...rows[0],count:4}]}}
  assert.equal(windowRow(pair,0,0).panes.length,['glass','curtain'].includes(skin)?2:4,'paired leaves reserve their own width')
  assert.equal(windowRow(h,0,0).panes.length,4,'no pane at door')
  assert.equal(windowRow(h,1,4),null,'unlisted floor uses the original skin')
  const pkg={name:'House',street:{version:3,houses:[h]}},before=JSON.stringify(pkg)
  const host=new T.Group(),batch=new Batch(mats)
  host.position.set(420,0,123);host.rotation.y=Math.PI/2;scene.add(host)
  const doors=frontages(batch,site,pkg,host,world)
  assert.equal(doors.length,1)
  batch.finish(host,'District houses')
  const [building]=creatorBuildings({pkg,site,world,street:{doors},group:host,roomClear:()=>true})
  const decks=balconies(building)
  assert.equal(decks.length,6,'alternate and each')
  const draws=[]
  host.traverse(mesh=>{if(mesh.isMesh)draws.push({mesh,source:mesh.geometry,building:true,kind:'creator'})})
  const cast=skinRay(draws,g=>[{bounds:g.boundingBox,start:0,stop:g.index.count}])
  function hit(edge,t,y){
    const {x,z,nx,nz}=threshold(ring,[edge,t]),[X,Z]=world(x,z)
    const origin=new T.Vector3(X+nz*.54,y,Z-nx*.54)
    return cast(origin,new T.Vector3(-nz,0,nx),1.2)
  }
  for(let k=0;k<5;k++)for(const p of windowRow(h,0,k).panes){
    const bottom=k*3.2+p.sill
    // Cast off-centre so the inverse UV transform must recover the bay.
    const impact=hit(0,(p.u+.17*p.w)/16,bottom+.41*p.h)
    const {x,z,nx,nz}=threshold(ring,[0,p.u/16]),[X,Z]=world(x,z)
    const a=impact?.face?.bounds
    assert(a&&Math.abs(a.w-p.w)<.002&&Math.abs(a.h-p.h)<.002&&Math.abs(a.bottom-bottom)<.002,'measured pane '+k)
    assert(Math.hypot(a.x-X-nz*.061,a.z-Z+nx*.061)<.002,'pane position')
    if(k===1){
      assert.equal(hit(0,(p.u+.4*p.w)/16,bottom+.85*p.h)?.face?.glass,true,'under arch')
      assert.equal(hit(0,(p.u+.4*p.w)/16,bottom+.97*p.h)?.face?.glass,false,'outside arch')
    }
    if(p.balcony){
      const deck=decks.find(d=>Math.abs(d.level-k*3.2-.005)<.001&&Math.abs((d.x-X)*nx+(d.z-Z)*nz)<.002)
      assert(deck,'balcony follows its specified pane')
      verify(host,deck)
    }
  }
  assert.equal(hit(0,.27,7.8)?.face?.glass,false,'solid front')
  assert.equal(hit(1,.27,8.1)?.face?.glass,false,'solid side')
  assert(Math.abs(hit(2,.5,7.5)?.face?.bounds?.w-1.55)<.002,'non-front override')
  if(skin==='glass')assert.equal(hit(1,.27,14.4)?.face?.glass,true,'unlisted glass row survives')
  assert(hit(0,.5,1.56).distance<.4,'door retained')
  assert.equal(JSON.stringify(pkg),before)
  host.removeFromParent()
}
for(const reverse of [false,true])for(const skin of [null,'glass','curtain','office'])windows(reverse,skin)
console.log('PASS place/3 windows, pane contacts, solid rows, door clearances and six usable rails on both windings and four skins')
