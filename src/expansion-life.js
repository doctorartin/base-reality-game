import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {intersects} from './layout.js'
import {containsPoint} from './connections.js'
import {actor} from './people.js'

// Only populate a continuous, surveyed road inside this parcel. Clearance
// includes both bumpers and both sides of the right-hand lane. Short roads
// and obstructed parcels stay pedestrian-only.
export function streetPlan(detail,open){
 const segments=[]
 for(const path of detail.roads||[])for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],length=Math.hypot(u-x,v-z)
   if(length<.1)continue
   const dx=(u-x)/length,dz=(v-z)/length
   const prior=segments.at(-1)
   if(prior&&Math.hypot(prior.x+prior.dx*prior.length-x,prior.z+prior.dz*prior.length-z)<.1&&
      Math.abs((u-prior.x)*prior.dz-(v-prior.z)*prior.dx)<.28&&dx*prior.dx+dz*prior.dz>.998)prior.length+=length
   else segments.push({x,z,dx,dz,length})
 }
 const onRoad=b=>segments.some(({x,z,dx,dz,length})=>{
   const t=Math.max(0,Math.min(length,(b.x-x)*dx+(b.z-z)*dz))
   return Math.hypot(Math.max(0,Math.abs(b.x-x-t*dx)-b.w/2),Math.max(0,Math.abs(b.z-z-t*dz)-b.d/2))<3.65
 })
 let lane
 const walks=[]
 for(const {x,z,dx,dz,length} of segments.sort((a,b)=>b.length-a.length).slice(0,16)){
   for(const side of [1,-1]){
     const at=(d,k)=>({x:x+dx*d-dz*k*side,z:z+dz*d+dx*k*side})
     for(const walking of [false,true]){
       if(walking?walks.length>=4:lane)continue
       const width=walking?1.12:2.55,offset=walking?5.25:1.83
       let start=null
       for(let d=0;d<=Math.min(length,400);d+=.75){
         const q=at(d,offset)
         if(!open({...q,w:width,d:width})){start=null;continue}
         start??=d
         if(d-start<(walking?13:30))continue
         if(walking){
           const a=at(start+.5,offset),b=at(d-.5,offset)
           walks.push([a,b])
         }else lane={...at(side===1?start+2.5:d-2.5,offset),angle:Math.atan2(-dz*side,dx*side),length:d-start-5}
         break
       }
     }
   }
 }
 return {lane,walks,onRoad}
}

// The author chooses density, never object coordinates, meshes or code.
// Use the game's parked car meshes with independent collisions and seats.
export function expansionLife(outside){
  const models=outside.fleet.filter(m=>!m.kind&&!m.bus&&!m.bike&&!m.lane).map(m=>m.mesh.children.filter(c=>c.isMesh&&!c.isInstancedMesh&&c.visible))
  const streets=new Set()
  return function populate(unit,root,barriers,vehicle){
    const detail=root.userData.streetLife
    if(!detail||streets.has(unit))return
    const {post,activity,alongX,s,edge,mid}=detail
    const level=activity==='busy'?2:activity==='quiet'?0:1
    const xy=(u,v)=>alongX?[edge+v*s,mid+u]:[mid+u,edge+v*s]
    const occupied=[...outside.boxes,...barriers]
    const open=box=>!outside.people.some(p=>Math.abs(p.x-box.x)<box.w/2+.63&&Math.abs(p.z-box.z)<box.d/2+.63)&&(!detail.corners||[-1,1].every(i=>[-1,1].every(j=>
      containsPoint(detail.corners,[box.x+i*box.w/2,box.z+j*box.d/2]))))&&!occupied.some(w=>!w.broken&&intersects(box,w))&&
      ![unit.center,...(root.userData.entrances||[]).map(d=>[d.x,d.z])].some(([x,z])=>Math.abs(box.x-x)<box.w/2+1.5&&Math.abs(box.z-z)<box.d/2+1.5)
    const plan=streetPlan(detail,open)
    const vehicles=[]
    const spaces=post?[[-116,-44.5,-.145],[-155,-39.2,Math.PI-.145],[-128,-46.4,-.145],[-163,-39.85,Math.PI-.145]]:
      unit.id==='south'?[[120.9,-14,Math.PI/2],[120.7,4,Math.PI/2],[120.95,-5,Math.PI/2]]:
      [-10,9,-2].map((u,i)=>[...xy(u,i===1?8.55:13.45),(alongX?Math.PI/2:0)+i*Math.PI])
    for(const [x,z,angle] of (detail.roads?[]:spaces).slice(0,level+(post?2:1))){
      const clear={x,z,w:!post&&alongX?2.45:5,d:!post&&alongX?5:post?2.78:2.45}
      if(!models.length||!open(clear))continue
      const mesh=new T.Group(),wall={x,z,h:1.55}
      mesh.position.set(x,0,z);mesh.rotation.y=angle
      // Geometry and materials are shared. Damage and lamps are added by ride.
      for(const src of models[(vehicles.length+streets.size)%models.length]){
        const copy=new T.Mesh(src.userData.undamaged||src.geometry,src.material)
        copy.position.copy(src.position);copy.quaternion.copy(src.quaternion);copy.scale.copy(src.scale)
        copy.receiveShadow=true;mesh.add(copy)
      }
      mesh.name=unit.id+'-parking-'+vehicles.length
      mesh.userData.vehicle={bike:false,proxy:wall}
      root.add(mesh);occupied.push(clear)
      vehicles.push({id:mesh.name,x,z,angle,bike:false,mesh,wall,seat:.91})
    }
    const parts=[],owners=[]
    const pieces=post?[[-114,-29.4],[-144,-53.8],[-165,-36.4],[-121,-31.4],[-150,-34.1],[-92,-14.5],[-96,-21]]:
      [[-15,5.86],[13,5.86],[-8,1.36],[5,1.36],[18,5.86]].map(([u,v])=>xy(u,v))
    for(const [i,[x,z]] of pieces.entries()){
      const lamp=i%3===0,bench=i%3===1
      const size=bench?1.95:lamp?.44:1.12
      const wall={x,z,w:alongX?.6:size,d:alongX?size:.6,h:lamp?5.7:bench?.94:1.32}
      if(!open(wall)||plan.onRoad(wall))continue
      function add(g,u,y,v,color){
        const c=new T.Color(color),n=g.attributes.position.count,cc=new Float32Array(n*3)
        for(let i=0;i<n;i++)c.toArray(cc,i*3)
        g.setAttribute('color',new T.BufferAttribute(cc,3))
        g.translate(u,y,v)
        if(alongX)g.rotateY(Math.PI/2)
        owners.push(wall)
        parts.push(g.translate(x,0,z))
      }
      if(lamp){
        add(new T.CylinderGeometry(.055,.105,5.55,9),0,2.77,0,0x596468)
        add(new T.CylinderGeometry(.46,.29,.12,12),0,5.39,0,0xffefd0)
        add(new T.CylinderGeometry(.14,.47,.12,12),0,5.5,0,0x394751)
        add(new T.CylinderGeometry(.15,.16,.46,9),0,.23,0,0x354549)
      }else if(bench){
        wall.seat=alongX?Math.PI/2:0
        for(const u of [-.71,.71])add(new T.BoxGeometry(.075,.89,.1),u,.45,-.21,0x384343)
        for(const u of [-.71,.71])add(new T.BoxGeometry(.075,.44,.1),u,.22,.21,0x384343)
        for(let k=0;k<4;k++)add(new T.BoxGeometry(1.95,.065,.127),0,.47,k*.145-.21,0x985e38)
        for(let k=0;k<2;k++)add(new T.BoxGeometry(1.95,.12,.064),0,.69+k*.17,-.25,0xaf7a4c)
      }else{
        add(new T.BoxGeometry(1.14,.55,.63),0,.28,0,0x9b9383)
        for(let j=0;j<5;j++)add(new T.IcosahedronGeometry(.4,0).scale(.81,1.12,.8),.2*j-.4,.73+.06*(j%2),0,[0x617b39,0x7d913d,0x445e28][j%3])
      }
      wall.kind=lamp?"lamp":bench?"bench":"planter"
      occupied.push(wall);barriers.push(wall)
    }
    if(parts.length){
      const furniture=new T.Mesh(mergeGeometries(parts.map(g=>{g.deleteAttribute('uv');return g.index?g.toNonIndexed():g})),new T.MeshLambertMaterial({vertexColors:true}))
      const attr=furniture.geometry.attributes.position
      let offset=0
      for(const [i,g] of parts.entries()){
        const count=g.index?.count||g.attributes.position.count
        const b=owners[i]
        b.parts??=[]
        b.parts.push({attr,offset,indices:Uint32Array.from({length:count},(_,i)=>i),src:attr.array.slice(offset*3,(offset+count)*3)})
        offset+=count
      }
      furniture.name='Public seating, planters and lamps';furniture.receiveShadow=true;root.add(furniture)
    }
    const walkers=post?[[-96,-12,6],[-114,-27.8,4],[-128,-31,5],[-147,-33.5,3],[-126,-53.3,4],[-160,-35.1,3],[-103,-8,2],[-138,-54.4,3],[-155,-54.8,2]]:
      [-7,6,13,-13,17,-17].map((u,i)=>[...xy(u,i%2?3.2:5),2])
    const maxPeople=(post?3:1)+level
    let count=0
    for(const track of plan.walks){
      if(count>=maxPeople)break
      const [a,b]=track,x=(a.x+b.x)/2,z=(a.z+b.z)/2
      const path={x,z,w:Math.abs(a.x-b.x)+1,d:Math.abs(a.z-b.z)+1}
      if(!open(path))continue
      const p=actor(outside.scene,1+(count*7+streets.size*3)%15,x,z,Math.atan2(b.x-a.x,b.z-a.z))
      Object.assign(p,{walker:true,track,dest:1,additional:true,initialDirection:1,direction:1})
      outside.people.push(p);occupied.push(path);count++
    }
    for(const [i,[x,z,target]] of walkers.entries()){
      if(count>=maxPeople)break
      let route=target
      const span=r=>({x,z,w:alongX?1.04:2*r+1.04,d:alongX?2*r+1.04:1.04})
      while(route<9&&open(span(route+.5))&&!plan.onRoad(span(route+.5)))route+=.5
      if(route<3.5||plan.onRoad(span(route)))continue
      if(!open({x,z,w:alongX?1.04:2*route+1.04,d:alongX?2*route+1.04:1.04}))continue
      const dir=i%2?-1:1,angle=alongX?0:Math.PI/2
      const p=actor(outside.scene,1+(i*7+streets.size*3)%15,x,z,angle+(dir<0?Math.PI:0))
      Object.assign(p,{walker:true,route,additional:true,initialDirection:dir,direction:dir,walkZ:!!alongX})
      outside.people.push(p);occupied.push(span(route));count++
    }
    vehicle?.attachFleet({vehicles},barriers)
    if(unit.id==='south')vehicle?.addTraffic(barriers)
    // The six native Malmö drivers used to exhaust the parcel budget
    // before any authored street could open. Keep that budget separate.
    else if(plan.lane&&level&&!(outside.trafficPressure>=2)&&outside.fleet.filter(m=>m.lane?.route?.expansion).length<2){
      const signals=[]
      root.traverse(m=>{
        if(m.userData.signal==='stoplamp'||m.userData.signal==='waitlamp'){
          const point=new T.Box3().setFromObject(m).getCenter(new T.Vector3())
          signals.push({point,node:m})
        }
      })
      vehicle?.addTraffic(barriers,{...plan.lane,signals,expansion:true})
    }
    streets.add(unit)
  }
}
