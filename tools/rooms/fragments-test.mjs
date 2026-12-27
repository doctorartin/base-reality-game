// Exercise the actual instanced buffers. Visual review stays in the game.
import assert from 'node:assert/strict'
import * as T from 'three'
import {fragments} from '../../src/rooms/fragments.js'
import {profile} from '../../src/rooms/fracture.js'

const scene=new T.Scene(),fx=fragments(scene),room={},street={}
const [stone,glass,cracks]=['fragments','shards','fissures'].map(n=>scene.getObjectByName('Rooms · '+n))
const dust=scene.getObjectByName('Rooms · dust')
const nx=Math.sin(.69),nz=Math.cos(.69)
const panel={x:22,z:-9,nx,nz,height:2.9,width:2.5,floor:.06,bottom:.06,broken:true,u:.78,v:.7}
const pane={w:1.9,h:2.46,u:-.32,sill:.2}
const window={...panel,kind:'window',pane,skin:{front:.09}}
const matrix=(m,i)=>{const a=new T.Matrix4();m.getMatrixAt(i,a);return a}
const all=m=>Array.from({length:m.count},(_,i)=>matrix(m,i))
function local({x,y,z}){
  x-=panel.x;z-=panel.z
  return {u:x*nz-z*nx,v:y-panel.bottom,d:x*nx+z*nz}
}
const pos=m=>local(new T.Vector3().setFromMatrixPosition(m))
const verts=m=>[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(glass.geometry.attributes.position,i).applyMatrix4(m))
const close=(a,b)=>Math.abs(a-b)<.0001

function coverage(panes,side){
  const area=panes.map(()=>0)
  for(const m of all(glass)){
    const c=pos(m)
    const index=panes.findIndex(p=>close(c.d,p.front+side*.012)&&Math.abs(c.u-p.u)<=p.w/2&&Math.abs(c.v-p.v)<=p.h/2)
    assert(index>=0,'shard on the correct pane')
    const p=panes[index],tri=verts(m)
    for(const {u,v,d} of tri.map(local)){
      assert(close(d,c.d)&&Math.abs(u-p.u)<p.w/2+.0001&&Math.abs(v-p.v)<p.h/2+.0001,'bounded by jambs and sill')
    }
    const [a,b,c0]=tri
    area[index]+=b.sub(a).cross(c0.sub(a)).dot(new T.Vector3(nx,0,nz))*.5
  }
  panes.forEach((p,i)=>assert(close(area[i],p.w*p.h),'entire measured sheet intact before release'))
}
fx.burst(street,{...window,broken:false},1,'hand')
assert(stone.count>0&&stone.count<=5&&!glass.visible&&!cracks.visible,'partial contact preserves sheet')
fx.burst(street,window,-1,'pop')
coverage([{...pane,v:pane.sill+pane.h/2,front:.09}],-1)
const initial=all(glass),first=cracks.count
assert(first>0&&first<glass.count)
fx.update(street,.076)
assert(cracks.count>first,'cracks propagate before release')
assert.deepEqual(all(glass),initial)
fx.update(street,.12)
const moving=all(glass).filter((m,i)=>!m.equals(initial[i]))
assert(moving.length>0&&moving.length<glass.count,'staggered detachment')
assert(moving.some(m=>Math.abs(m.elements[9])>.001&&pos(m).d<0),'rotated into the chosen side')
fx.transfer(street,room)
fx.remove(street)
assert.equal(glass.count,initial.length)
for(let i=0;i<32;i++)fx.update(room,1/30)
const rest=all(glass).flatMap(verts)
assert(rest.length&&rest.every(p=>p.y>=panel.floor&&p.y<panel.floor+.22),'settles above the floor')
fx.remove(room)
assert(scene.children.every(m=>!m.count&&!m.visible))

const rim=[[-.9,.61],[.51,.44],[1.1,1.3],[.03,2.1],[-.83,1.4]]
const panes=Array.from({length:5},(_,i)=>({u:i*1.1-2,v:1.15,w:.94,h:2.3,front:.03*i}))
const wall={...panel,kind:'wall',fracture:{color:0xab684c,rim,panes}}
for(let i=1;i<=5;i++){
  fx.burst(room,{...wall,fracture:{...wall.fracture,panes:panes.slice(0,i)}},1,'puff')
  coverage(panes.slice(0,i),1)
  assert(stone.count>10&&glass.count<=120)
  fx.remove(room)
}
// More than five narrow lights can intersect a single break. Test the
// physical openings as well as each level of the shared shard budget.
for(const count of [6,10,12,16,30,32]){
  const cols=Math.ceil(Math.sqrt(count))
  const lights=Array.from({length:count},(_,i)=>({
    u:(i%cols-(cols-1)/2)*.4,v:1.55+(Math.floor(i/cols)-(cols-1)/2)*.4,w:.36,h:.36,front:.075
  }))
  const p={...wall,width:4,height:3.3,u:0,v:1.55}
  p.fracture=profile(p,'puff',{panes:lights})
  assert.equal(p.fracture.panes.length,count)
  fx.burst(room,p,1,'puff')
  coverage(lights,1)
  assert(glass.count<=120)
  fx.remove(room)
}
function travel(source){
  fx.burst(room,wall,1,source)
  const before=all(stone).map(pos)
  fx.update(room,.28)
  assert(dust.visible&&dust.count>0&&dust.count<=24&&dust.material.uniforms.field.value.isTexture)
  let slide=0,rise=0,out=0
  all(stone).map(pos).forEach(({u,v,d},i)=>{
    slide+=Math.abs(u-before[i].u);rise+=v-before[i].v;out+=d-before[i].d
  })
  fx.remove(room)
  return {slide,rise,out}
}
const [hand,pop,burst,vista,car,puff]=['hand','pop','burst','vista','car','puff'].map(travel)
assert(car.slide>pop.slide&&puff.rise>car.rise&&puff.rise>pop.rise)
assert(hand.out<pop.out&&pop.out<burst.out&&burst.out<vista.out)
for(let i=0;i<24;i++)fx.burst(room,wall,1,'car')
assert.equal(stone.count,24)
assert(glass.count<=120&&cracks.count<=120&&scene.children.length===4)
for(let i=0;i<100;i++)fx.update(room,1/60)
assert(scene.children.every(m=>!m.count&&!m.visible))
fx.dispose()
assert.equal(scene.children.length,0)
console.log('PASS · exact pane coverage, radial crack timing, falling shards, mixed impacts, transfer, pool caps and reset')
