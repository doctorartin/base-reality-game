// node --import ./tools/malmo/headless.mjs tools/play/courses.mjs
// Static street proof against deployed city geometry. Moving people,
// trams and player-moved cars still require a game check at the start.
import assert from 'node:assert/strict'
import {Group,Mesh,MeshBasicMaterial} from 'three'
import {makeStockholm} from '../../src/stockholm/model.js'
import {activity} from '../../src/stockholm/life.js'
import {S} from '../../src/stockholm/places.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {install} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {xz,es} from '../../src/malmo/places.js'
import {bays} from '../../src/malmo/parking.js'
import {ACTIVITY} from '../../src/play/catalog.js'
import {gateRadius} from '../../src/play/rules.js'
import {routes} from '../../src/play/routes.js'

const data=await load(),g=new Group(),m=new MeshBasicMaterial()
const nav=navigation(data),roads=segmentIndex(data),mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
kerbSigns(mats);hardscape(g,data,mats,nav,roads)
install(g,data,mats,nav);populate(data,nav,roads,mats)
const city=await makeStockholm()
const model=new Group()
model.add(new Mesh())
activity(city,{fleet:[{mesh:model},{mesh:model,bike:true}],people:[],scene:new Group()},{attachFleet(){}})
const parked=bays.map(([x,z,a,type])=>[...xz(x,z),type==='bike'?1:type==='bus'?9:2.55])
const {hypot,abs,cos,sin}=Math
function obstacle(stock,x,z,r){
  if(stock){
    if(!city.nav.clear(x-S,z-S,0,r))return 'stock wall/water'
    if(city.objects.some(q=>abs(q.floor||0)<1.9&&abs(x-q.x)<q.w*.5+r&&abs(z-q.z)<q.d*.5+r))return 'stock object'
    for(const q of city.fleet){
      const dx=x-q.x,dz=z-q.z,c=cos(q.angle),s=sin(q.angle)
      if(abs(dx*c-dz*s)<r+(q.bike?.9:2.25)&&abs(dx*s+dz*c)<r+(q.bike?.26:.97))return q.id
    }
  }else{
    if(!nav.safe(x,z,0,r)||nav.ground(x,z)!=null)return 'malmo wall/water'
    if(parked.some(([u,v,d])=>hypot(u-x,v-z)<r+d))return 'parked'
  }
}
export {nav,city,obstacle}
let samples=0
const ids=new Set(),failures=[]
for(const name of ['malmo','stockholm']){
  const stock=name==='stockholm',list=routes(name)
  for(const kind of Object.keys(ACTIVITY))assert.ok(list.filter(q=>q.kind===kind).length>=2&&list.some(q=>q.kind===kind&&!q.hidden))
  for(const row of list){
    assert.ok(!ids.has(row.id)&&/^[a-z0-9._-]{1,100}$/.test(row.id))
    ids.add(row.id)
    const drive=['race','delivery','stunt'].includes(row.kind)
    const {points}=row
    let bad=0
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.33)
      const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d
      assert.ok(d>=4&&d<125)
      for(const lane of row.kind==='race'?[-1.42,1.42]:[0]){
        for(let j=0;j<=n;j++){
          const x=a.x+dx*d*j/n-lane*dz,z=a.z+dz*d*j/n+lane*dx
          for(const k of drive?[-1.34,0,1.34]:[0]){
            const u=x+k*dx,v=z+k*dz,r=drive?1.03:.485
            const hit=obstacle(stock,u,v,r)
            if(hit&&bad++<3)failures.push([row.id,i,hit,stock?[u-S,v-S]:es(u,v)])
            samples++
          }
        }
      }
    }
    // Players following the live bearing turn as soon as the HUD moves
    // on. Check the inside of those corners too, not only the centreline.
    if(!drive&&row.kind!=='parkour')for(const early of [.5,1]){
      let {x,z}=points[0]
      for(let i=1;i<points.length;i++){
        const goal=points[i],dx=goal.x-x,dz=goal.z-z,d=hypot(dx,dz)
        const f=i===points.length-1?1:1-early*gateRadius(row,goal)/d,n=Math.ceil(f*d/.33)
        for(let j=1;j<=n;j++){
          const u=x+dx*f*j/n,v=z+dz*f*j/n
          const hit=obstacle(stock,u,v,.475)
          if(hit&&bad++<3)failures.push([row.id,i,hit,'turn',early,stock?[u-S,v-S]:es(u,v)])
          samples++
        }
        x+=dx*f;z+=dz*f
      }
    }
    console.log(row.id,'·',row.metres+'m','· start',row.x.toFixed(2),row.z.toFixed(2),'·',bad?'BLOCKED '+bad:'clear')
  }
}
assert.deepEqual(failures,[])
console.log(ids.size,'distinct routes,',samples,'collision samples clear')
