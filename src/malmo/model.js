import {captureBalconies} from '../rooms/balconies.js'
import * as T from 'three'
import {Batch} from '../stockholm/geometry.js'
import {entrances} from './access.js'
import {bankHeight} from './reflection.js'
import {foliage} from './lund.js'
import {horizon} from './oresund.js'
import {load} from './data.js'
import {glaze} from './hall-glass.js'
import {paint} from './materials.js'
import {bearing,scale,es,xz} from './places.js'
import {within} from '../areas.js'
import {navigation} from './navigation.js'
import {prepareHouses,paintHouse} from './facades.js'
import {kerbSigns,segmentIndex,hardscape} from './paving.js'
import {batchItems,fittings} from './items.js'
import {populate} from './furniture.js'
import {install} from './sights.js'
import {localShadows} from './shade.js'
import {legacyPass} from './core-pass.js'

const {min,max,hypot,floor,abs}=Math
function dispose(g){
  if(g){
    g.userData.detach?.()
    g.removeFromParent()
    for(const obj of g.children)obj.geometry.dispose()
  }
}
function draw(group,mats,tile,near){
  const g=new T.Group(),b=new Batch(mats)
  for(const q of tile.houses)if(!q.covered){
    if(near)captureBalconies(b,q,group,g)
    mats.access.visit(b,q,paintHouse,near)
  }
  const bind=batchItems(b,tile,near)
  b.finish(g,near?'Street detail':'Roofscape')
  bind(g)
  group.add(g)
  return g
}

// All footprints and collision are present at once. Only visible geometry
// is paged. Bins grow to the actual bounds, so a long frontage gets the
// same close version from either end. No location-specific detail radius.
function tiles(group,mats,data,props){
  const cells=new Map()
  function bin({x,z,l=x,t=z,r=x,d=z}){
    const id=floor(x/55)+floor(z/55)*256
    if(!cells.has(id))cells.set(id,{l,t,r,d,houses:[],props:[],near:null,shell:null,floor:0})
    const t0=cells.get(id)
    t0.l=min(t0.l,l);t0.t=min(t0.t,t);t0.r=max(t0.r,r);t0.d=max(t0.d,d)
    return t0
  }
  for(const q of data.houses)if(!q.old&&!q.custom){
    const cell=bin(q)
    cell.houses.push(q)
    cell.floor=max(cell.floor,q.h)
  }
  for(const q of props)bin({x:q.x,z:q.z}).props.push(q)
  const list=[...cells.values()],pending=[]
  let lastX=Infinity,lastZ=Infinity
  function range(x,z){
    pending.length=0
    for(const tile of list){
      const d=Math.hypot(max(0,tile.l-x,x-tile.r),max(0,tile.t-z,z-tile.d))
      const far=tile.floor>41?795:tile.houses.length?454:232
      if(d>far+86&&tile.shell){dispose(tile.shell);tile.shell=null}
      if(d>139&&tile.near){dispose(tile.near);tile.near=null}
      if(d>far){
        if(tile.shell)tile.shell.visible=false
        continue
      }
      const close=d<88||(d<104&&tile.near)
      if(tile.shell)tile.shell.visible=!(close&&tile.near)
      // Don't hide the detailed tile until its cheaper replacement
      // exists. On rapid turns a pending replacement may take a frame.
      if(tile.near)tile.near.visible=!!close||!tile.shell
      if(close?!tile.near:!tile.shell){
        tile.detail=close
        tile.dist=d
        pending.push(tile)
      }
    }
    pending.sort((a,b)=>b.dist-a.dist)
    lastX=x;lastZ=z
  }
  function update(x,z,immediate=false){
    if(immediate||Math.abs(x-lastX)+Math.abs(z-lastZ)>3)range(x,z)
    const start=performance.now()
    while(pending.length){
      const t=pending.pop()
      if(t.detail){
        t.near=draw(group,mats,t,true)
        if(t.shell)t.shell.visible=false
      }else{
        t.shell=draw(group,mats,t,false)
        if(t.near)t.near.visible=false
      }
      if(!immediate&&performance.now()-start>1.55)break
    }
    mats.seal()
  }
  function invalidate(){
    for(const tile of list)if(tile.dirty){
      tile.dirty=false
      dispose(tile.near);dispose(tile.shell)
      tile.near=tile.shell=null
    }
    lastX=Infinity
  }
  return {list,update,invalidate}
}

export async function district(outside){
  const data=await load(),group=new T.Group()
  group.name='Malmö · sammanhängande stad'
  group.position.set(-15,0,25)
  group.rotation.y=bearing
  group.scale.set(scale,1,scale)
  const mats=paint(outside.sky.material.map,data)
  glaze(outside.block,outside.sky.material.map)
  const nav=navigation(data),roads=segmentIndex(data)
  mats.leaf=foliage()
  kerbSigns(mats)
  const paving=hardscape(group,data,mats,nav,roads)
  const sea=horizon(group)
  const access=mats.access=entrances(nav,roads)
  const sights=install(group,data,mats,nav,access)
  const {props,seats}=populate(data,nav,roads,mats)
  mats.bank.value=bankHeight(data,props)
  const shade=localShadows(group,props,data.detailPads,mats.ao)
  prepareHouses(data,mats)
  mats.letters.lock()
  const stream=tiles(group,mats,data,props)
  const items=fittings(group,mats,nav,props,seats,stream)
  const range=group.children.filter(o=>o.userData.range).map(o=>{
    const {x,z}=o.geometry.boundingSphere.center
    return {x,z,o,d:o.userData.range+o.geometry.boundingSphere.radius}
  })
  const sun=outside.scene.children.find(o=>o.isDirectionalLight)
  const shadow=sun.shadow
  outside.scene.add(group)
  group.visible=false
  let lastX=Infinity,lastZ=Infinity
  function update(p,camera,dt=0,all=false){
    if(!group.visible||camera.far<800){
      group.visible=true
      camera.near=.078;camera.far=2190
      camera.updateProjectionMatrix()
      outside.sky.scale.setScalar(2170/129)
      lastX=Infinity
      all=true
    }
    const [x,z]=es(p.x,p.z)
    mats.clock.value+=dt
    outside.scene.fog.density=.00273
    items.update(dt)
    sea(x,z)
    paving(x,z)
    shade(x,z,all||items.shadow||lastX===Infinity)
    items.shadow=false
    sights(x,z,dt,all)
    stream.update(x,z,all)
    if(all||abs(p.x-lastX)+abs(p.z-lastZ)>6){
      for(const {o,x:u,z:v,d} of range)o.visible=(u-x)**2+(v-z)**2<d*d
      lastX=p.x;lastZ=p.z
      if(all||hypot(p.x-sun.target.position.x,p.z-sun.target.position.z)>34){
        const core=abs(p.x)<52&&abs(p.z)<58
        const u=core?30:p.x,v=core?7:p.z
        sun.target.position.set(u,0,v)
        sun.position.set(u-50,70,v+60)
        shadow.needsUpdate=true
      }
    }
  }
  function street(x,z){
    const [u,v]=es(x,z)
    const near=roads.road(u,v,false,true)
    return near?.name||'Malmö'
  }
  // An installed Kit street owns its own geometry. Only suppress the
  // general map meshes inside it, leaving neighbouring blocks, the atlas
  // and the original package untouched. The test is the same one used
  // by installedStreet; holes in the contract are not buildable land.
  function cover(units){
    data.ebbaTrim.covered=!units.some(u=>u.wholeBlock&&u.bundled&&u.connected)
    const example=units.some(u=>u.cityReach&&u.bundledNeptuni)
    for(const panel of data.neptuniSkins)panel.covered=!example
    const areas=units.filter(u=>u?.corners?.length>=3).map(u=>{
      const pts=[...u.corners,...(u.neighbors||[]).flatMap(n=>n.footprint)].map(p=>es(...p))
      const X=pts.map(p=>p[0]),Z=pts.map(p=>p[1])
      return {u,l:min(...X),r:max(...X),t:min(...Z),d:max(...Z)}
    }).filter(a=>a.r>=-1950&&a.l<1200&&a.d>=-1400&&a.t<2350)
    const covered=(x,z)=>areas.some(a=>x>=a.l&&x<=a.r&&z>=a.t&&z<=a.d&&within(a.u,xz(x,z)))
    function test(q){
      // A concave footprint can have its box centre in its neighbour's
      // garden. Vote with points halfway along the building's own walls.
      if(!q.ring)return covered(q.x,q.z)
      if(!areas.some(a=>a.r>=q.l&&a.l<=q.r&&a.d>=q.t&&a.t<=q.d))return false
      let inside=0,n=0
      for(let i=0,j=q.ring.length-1;i<q.ring.length;j=i++){
        const [x,z]=q.ring[i],[u,v]=q.ring[j],len=hypot(u-x,v-z)
        if(covered(.45*(x+u)+.1*q.x,.45*(z+v)+.1*q.z))inside+=len
        n+=len
      }
      return inside>n*.45
    }
    for(const t of stream.list){
      for(const q of [...t.houses,...t.props]){
        const hide=test(q)
        if(hide!==!!q.covered){q.covered=hide;t.dirty=true}
      }
    }
    for(const q of data.houses)if(q.custom)q.covered=test(q)
    stream.invalidate()
    access.refresh()
    lastX=Infinity
  }
  const benchList=[]
  function nearby(x,z,boxes){
    benchList.length=0
    for(const seat of seats)if(!seat.districtProp?.covered&&!seat.districtProp?.broken&&abs(x-seat.x)<6&&abs(z-seat.z)<6)benchList.push(seat)
    return benchList.length?boxes.concat(benchList):boxes
  }
  return {group,nav,roads,access,items,stream,update,cover,core:legacyPass(outside),mats,data,props,seats,street,nearby}
}
