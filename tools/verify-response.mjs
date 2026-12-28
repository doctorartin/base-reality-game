// Run with node --import ./tools/malmo/headless.mjs tools/verify-response.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {wanted} from '../src/play/wanted.js'
import {cityResponse} from '../src/play/response.js'
import {chase} from '../src/chase-camera.js'
import {radar} from '../src/radar.js'
const origin={x:0,z:0,level:0,angle:Math.PI,pace:0}

{
  const w=wanted()
  for(const kind of ['punch','theft','damage','collision'])assert(!w.report(kind,origin,{},false))
  assert.equal(w.stars,0)
  assert(w.report('punch',origin,{},true))
  assert.equal(w.stars,1)
  w.update(4,null)
  assert(w.searching)
  w.update(1,{x:14,z:20})
  assert(!w.searching&&w.last.x===14&&w.last.z===20)
  w.update(10,null)
  assert.equal(w.stars,0)
  const car={}
  w.report('wreck',origin,car)
  assert(!w.report('wreck',origin,car),'one wreck cannot be charged twice')
  for(let i=0;i<80;i++)w.report('shot',origin,{})
  assert(w.stars===2&&w.score===8&&w.episodes===1,'group hit counted as a single incident')
  w.reset()
  for(let i=0;i<50;i++){w.report('noise',origin);w.update(2.5,origin)}
  assert(w.stars<=2&&w.episodes===0)
  w.reset()
  const levels=new Set()
  for(let i=0;i<24;i++){
    w.report('shot',origin,{})
    levels.add(w.stars)
    assert(w.stars<5)
    w.update(1,origin)
  }
  assert.deepEqual([...levels],[1,2,3,4])
  w.report('person',origin,{})
  assert.equal(w.stars,5)
  for(let i=0;i<20;i++)w.update(.2,null)
  assert(w.searching)
  const phases=new Set()
  for(let i=0;i<260;i++){w.update(.2,null);phases.add(w.stars)}
  assert.deepEqual([...phases],[5,4,3,2,1,0])
  assert(w.score===0&&!w.searching)
  console.log('PASS witness rules, grouped impacts, sustained damage requirement and search decay')
}

function fixture(){
  const scene=new T.Scene(),player={...origin},camera=new T.PerspectiveCamera(88,.48,.045,180)
  camera.position.set(0,3.8,5);camera.lookAt(0,1.52,0);camera.updateMatrixWorld()
  const outside={scene,people:[],boxes:[],fleet:[]}
  const barriers=[outside.boxes,[],[]],hits=[],hud={dataset:{},setAttribute(){}}
  let hidden=false,clear=true
  const d=cityResponse({outside,player,camera,hud,vehicle:{active:false,speed:0},barriers,
    ground:()=>0,clear:()=>clear,sight:()=>!hidden,street:()=>null,
    hurt:(u,bullet)=>{hits.push([u,bullet]);return false}})
  const tick=(n=1,flags={})=>{for(let i=0;i<n;i++)d.update(1/30,flags)}
  return {d,scene,camera,player,outside,hud,tick,barriers,hits,cover(b=true){hidden=b},allowed(b){clear=b}}
}
{
  const {d,scene,camera,player,outside,hud,tick,barriers,hits,cover,allowed}=fixture()
  assert(!d.report('damage',{}))
  const neighbour={x:6,z:0,level:0,g:{visible:true}}
  outside.people.push(neighbour)
  cover()
  assert(!d.report('theft',{}))
  cover(false)
  assert(d.report('punch',{})&&d.heat.stars===1)
  tick(20)
  assert.equal(d.units.length,1)
  assert.equal(d.units[0].kind,'police')
  assert(!hits.length)
  d.reset()
  outside.people.pop()
  d.stage(5)
  const seen=new Set(),frustum=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const ball=new T.Sphere()
  for(let i=0;i<170;i++){
    tick()
    for(const u of d.units)if(!seen.has(u)){
      seen.add(u)
      ball.center.set(u.x,(u.height||1.8)*.5,u.z)
      ball.radius=u.kind==='tank'?7:u.length?Math.hypot(u.length,u.width)*.5:1.2
      assert(!frustum.intersectsSphere(ball),u.kind+' enters clear of camera')
      assert(Math.hypot(u.x,u.z)>(u.p?19:30),'no near spawn')
      assert(u.mesh.visible)
      u.initial=[u.x,u.z]
      u.mesh.traverse(o=>{
        if(!o.isMesh)return
        assert(o.geometry.attributes.position.array.every(Number.isFinite))
        assert(o.matrix.elements.every(Number.isFinite))
      })
    }
  }
  assert(!hits.length,'no fire during private inspection grace')
  assert.equal(hud.textContent,'★★★★★')
  const truck=d.units.find(u=>u.kind==='truck'),tank=d.units.find(u=>u.kind==='tank')
  assert(truck&&tank&&d.units.filter(u=>u.p?.armed.military).length>=2)
  assert(d.units.some(u=>u.kind==='barrier'))
  assert(barriers.every(list=>list.length===outside.responseVehicles.reduce((n,u)=>n+u.sections.length,0)))
  for(const u of [truck,tank]){
    assert(Math.hypot(u.x-u.initial[0],u.z-u.initial[1])>5,'responders approach')
    assert(u.sections.every(b=>b.responseUnit===u&&Math.hypot(b.x-u.x,b.z-u.z)<u.length*.5))
  }
  tick(260)
  assert(truck.volley>=3&&tank.volley>=1&&hits.length>0)
  assert(hits.length<=7,'one shared damage cadence')
  const count=hits.length
  cover();player.x=11
  tick(132)
  assert.equal(hits.length,count)
  assert(d.heat.searching&&hud.textContent.endsWith('Searching'))
  assert.equal(d.heat.last.x,0)
  tick(90,{paused:true})
  assert.equal(d.heat.stars,5)
  cover(false);tick(12)
  assert(!d.heat.searching&&d.heat.last.x===11)
  truck.take('puff');assert(!truck.wrecked)
  truck.take('puff');assert(truck.wrecked&&!tank.wrecked)
  const salvo=truck.volley
  tick(135)
  assert.equal(truck.volley,salvo)
  tick(1800,{hidden:true})
  assert(!d.heat.stars&&!d.units.length&&!outside.people.length&&!outside.responseVehicles.length&&hud.hidden)
  assert(barriers.every(b=>!b.length))
  const old=scene.children.length
  d.stage(5);allowed(false);tick(90)
  assert(!d.units.length,'no valid street means no fallback on top of player')
  allowed(true);tick(115)
  assert(d.units.length>0)
  tick(2,{alive:false})
  assert(!d.units.length&&barriers.every(b=>!b.length)&&!outside.people.length&&hud.hidden)
  assert(scene.children.length<=old+1,'re-use pooled resources')
  console.log('PASS real uniformed actors, out-of-frame entry, moving turret fire, cover, wrecks, recycling and reset')
}
{
  const follow=chase(),mesh={protect(){}},car={kind:'estate'},ride={occupied:car,speed:20,blend:1,level:0,pitch:0,impact:0}
  const nav={protect(){},solid(x){return x<-.85}}
  let cam
  for(let i=0;i<24;i++){
    cam={x:0,z:0,y:0,pitch:0}
    follow(cam,origin,0,ride,0,[],mesh,nav,false,1/30)
  }
  assert(cam.x>1&&cam.z>5&&Math.abs(Math.atan2(cam.x,cam.z)-cam.driveYaw)<.001)
  nav.solid=()=>false
  for(let i=0;i<42;i++)follow(cam,origin,0,ride,0,[],mesh,nav,false,1/30)
  assert(Math.abs(cam.x)<.01)
  console.log('PASS driving lens shifts away from a parallel wall, keeps the car centred then eases back')
}
{
  const prior=document.getElementById
  document.getElementById=()=>document.createElement('canvas')
  const scales=[],zoom=radar({terrain(){}},origin,[])
  const markers={paint(ctx,k){scales.push(k)}}
  zoom.update(0,0,false,markers)
  for(let t=70;t<3000;t+=70)zoom.update(t,0,true,markers,32)
  assert(scales[0]>2&&scales.at(-1)<.68)
  assert(scales.every((v,i)=>!i||v<=scales[i-1]&&v>scales[i-1]-.2))
  document.getElementById=prior
  console.log('PASS minimap progressively widens with speed')
}
