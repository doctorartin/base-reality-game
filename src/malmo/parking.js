// An arrival never needs to spawn with transport. Reuse the parked
// assets and boarding controls of Central at a few actual streets, stops
// and racks further out. Points are east/south, in the same frame as the
// street meshes. Keep the public through routes and crossings clear.
import * as T from 'three'
import {localTraffic} from './flow.js'
import {xz,es,bearing} from './places.js'
export const bays=[
  [-493.00,-405.65,0.145,'bus'], // Dockan
  [33.84,723.60,1.752,'bus'], // Gustav Adolfs torg H
  [-203.44,1013.20,-1.440,'bus'], // Stadsbiblioteket
  [534.65,1578.59,2.881,'car'], // Friisgatan
  [86.81,1257.93,1.945,'car'], // Davidshallsgatan
  [190.65,236.62,-3.116,'car'], // Kyrkogatan
  [-144.15,291.22,1.931,'car'], // Gråbrödersgatan
  [-1181.70,-146.20,3.382,'car'], // Stora Varvsgatan
  [-730.52,-639.24,3.435,'car'], // Lilla Varvsgatan
  [-982.35,54.46,1.409,'car'], // Skeppsgatan
  [-1163.83,-71.32,3.385,'car'], // Jungmansgatan
  [-209.57,282.81,3.436,'car'], // Västergatan
  [530.84,384.40,3.957,'car'], // Baltzarsgatan
  [717.70,114.32,0.120,'car'], // Östergatan
  [-103.40,1024.68,0.068,'car'], // Storgatan
  [849.13,314.75,3.314,'car'], // Stora Kvarngatan
  [359.04,1103.79,5.117,'car'], // Lugna gatan
  [-305.48,1152.90,5.023,'car'], // Kastellgatan
  [423.20,1719.03,3.260,'car'], // Möllevångsgatan
  [-947.17,-459.04,2.093,'car'], // Stapelbäddsgatan
  [-7.04,572.98,3.231,'car'], // Grynbodgatan
  [-727.45,354.95,3.477,'car'], // Malmöhusvägen
  [-1105.27,-651.82,1.828,'car'], // Einar Hansens esplanad
  [75.41,1613.47,3.211,'bike'], // Rådmansgatan
  [-1360.14,-402.36,0.241,'bike'], // Västra Varvsgatan
  [40.61,243.39,1.571,'bike'], // Stortorget
  [151.83,351.87,0.313,'bike'], // Södergatan
  [162.23,692.57,1.381,'bike'], // Gustav Adolfs torg
  [7.16,414.41,3.236,'bike'], // Lilla Torg
  [140.50,1367.24,1.589,'bike'], // Triangeln
  [104.47,843.83,1.774,'bike'], // Södra Vallgatan
  [-294.68,-372.03,1.413,'bike'], // Beijerskajen
  [663.69,85.43,6.492,'bike'], // Drottningtorget
  [-1134.26,184.25,1.808,'bike'], // Skeppsbyggaregatan
  [-193.46,1095.73,3.232,'bike'], // Fersens väg
  [-170.95,-148.29,0.158,'bike'], // Hjälmarekajen
  [...es(38.91,-89.673),Math.PI*.5-bearing-.004,'bus'], // Centralplan C
  [...es(55.16,-118.127),-Math.PI*.5-bearing-.005,'bus'], // Centralplan E
  [765.05,488.06,2.137,'car'], // Södra Promenaden, between the tree rows
  [808.22,460.54,-1.005,'car'],
  [834.99,443.56,2.137,'car'],
  [884.04,412.45,-1.005,'car'],
  // Car-free arrivals. Leave the timber seats, the mill path and the
  // marked cycling lane open, including the pull-out from each bike.
  [-1682.61,-363.08,4.45,'bike'], // Sundspromenaden
  [-770.37,707.65,2.62,'bike'], // Slottsmöllan
]

export function copyVehicle(group,part,flanks){
  for(const src of part.children){
    if(!src.isMesh||src.isInstancedMesh||!src.visible)continue
    let shape=src.userData.undamaged||src.geometry
    // The historic Central bus boards at its island. Put the active
    // door flank of the same livery on the right at kerbside stops.
    // Swap atlas rows on the panel only. Neither text nor axles flip.
    if(flanks&&src.material.map?.name==='Bus flanks'){
      if(!flanks.has(shape)){
        const right=shape.clone(),uv=right.attributes.uv
        for(let i=0;i<uv.count;i++){
          const v=uv.getY(i)
          uv.setY(i,v+(v<.5?.5:-.5))
        }
        flanks.set(shape,right)
      }
      shape=flanks.get(shape)
    }
    const o=new T.Mesh(shape,src.material)
    o.position.copy(src.position);o.quaternion.copy(src.quaternion);o.scale.copy(src.scale)
    o.receiveShadow=true
    group.add(o)
  }
}
export function busParts(v,source,flanks){
  const spans=Array.from({length:10},()=>({x:v.x,z:v.z,w:2.7,d:1.8,h:3.19}))
  Object.assign(v,{bus:true,doorSide:-1,spans,wall:spans[0]})
  for(const key of ['front','tail','joint']){
    const part=v[key]=new T.Group()
    part.position.copy(source[key].position)
    copyVehicle(part,source[key],flanks)
    v.mesh.add(part)
  }
  v.mesh.userData.vehicle={bus:true,proxy:v.wall,spans,front:v.front,tail:v.tail,joint:v.joint}
}
export function parking(city,outside,vehicle,lists=[]){
  const vehicles=[],barriers=[]
  if(!vehicle)return barriers
  const models=outside.fleet.filter(m=>!m.kind&&!m.lane&&!m.pilot&&!m.tesla&&!m.stock&&!m.retired)
  const bus=models.find(m=>m.bus)
  const pool=[false,true].map(bike=>models.filter(m=>!m.bus&&!!m.bike===bike))
  const flanks=new Map()
  for(let i=0;i<bays.length;i++){
    const [e,s,a,type]=bays[i],bike=type==='bike'
    const [x,z]=xz(e,s),angle=a+bearing
    const list=pool[+bike],source=type==='bus'?bus:list[i%list.length]
    if(!source)continue
    const mesh=new T.Group()
    mesh.name='MMA-'+type+'-'+i
    const v={mesh,x,z,angle,id:mesh.name,bike,seat:bike?.85:.91}
    if(type==='bus')busParts(v,source,flanks)
    else{
      copyVehicle(mesh,source.mesh)
      mesh.rotation.set(bike?-.095:0,angle,0)
      mesh.position.set(x,0,z)
      v.wall={x,z,w:bike?.52:4.5,d:bike?1.79:1.93,h:bike?1.08:1.54}
      if(bike)v.dock={x:Math.cos(angle)*1.58,z:-Math.sin(angle)*1.58,angle}
      mesh.userData.vehicle={bike,proxy:v.wall}
    }
    outside.scene.add(mesh)
    vehicles.push(v)
  }
  vehicle.attachFleet({vehicles},barriers)
  city.fleet=vehicles
  city.traffic=localTraffic(city,outside,vehicle,barriers)
  // Materialise one actual ride on demand. A pristine rack costs no
  // fleet slots. Remove loaners and all their collision slices on reset.
  const loans=new Set()
  city.items.borrow=(target,angle,index)=>{
    const source=pool[1][index%pool[1].length]
    if(!source)return false
    const mesh=new T.Group()
    mesh.name='MMA-rack-'+target.districtProp.i+'-'+index
    const v={mesh,id:mesh.name,bike:true,seat:.85,wall:{w:.52,d:1.79,h:1.08}}
    const slices=[]
    if(!vehicle.borrow(v,target,angle,slices))return false
    copyVehicle(mesh,source.mesh)
    mesh.userData.vehicle={bike:true,proxy:v.wall}
    outside.scene.add(mesh)
    loans.add(v)
    for(const list of lists)list.push(...slices)
    return true
  }
  city.items.recall=()=>{
    if(!loans.size)return
    for(const v of loans)v.mesh.removeFromParent()
    for(const list of [outside.fleet,...lists])for(let i=list.length-1;i>=0;i--)
      if(loans.has(list[i].vehicle||list[i]))list.splice(i,1)
    loans.clear()
  }
  return barriers
}
