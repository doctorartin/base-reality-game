import {doorPoint} from './transit.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The intact vehicle is a single baked batch. Swap in a hollow, open
// frame and use instancing for the detached pieces and window fragments.
function frameGeometry(){
 const parts=[]
 const box=(x,y,z,w,h,d,r=0)=>parts.push(new T.BoxGeometry(w,h,d).rotateZ(r).translate(x,y,z))
 box(0,.18,0,4.14,.24,1.64)
 box(1.57,.48,0,1.06,.5,1.64,-.08)
 box(-1.77,.5,0,.7,.56,1.65,.06)
 box(-.29,1.25,0,1.69,.105,1.24,-.064)
 for(const s of [-1,1]){
  box(-1.26,.94,.66*s,.093,.83,.09,-.45)
  box(.84,.9,.66*s,.086,.93,.098,.75)
  box(-.21,.77,.66*s,.09,1,.08)
  box(.02,.42,.44*s,1.96,.21,.56)
  for(const x of [-.97,.09])box(x,.68,.44*s,.17,.57,.53,.2)
  box(2.07*s,.23,0,.18,.16,1.79)
 }
 return mergeGeometries(parts)
}
function doorGeometry(){
 const panel=new T.BoxGeometry(.94,.58,.082)
 const rim=[-.435,.435].map(x=>new T.BoxGeometry(.066,.55,.064).translate(x,.53,0))
 return mergeGeometries([panel,...rim,new T.BoxGeometry(.94,.065,.067).translate(0,.78,0)])
}
function busFrame(lo,hi,openings){
 const parts=[],mid=(lo+hi)/2,len=hi-lo
 const box=(x,y,z,w,h,d)=>parts.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
 box(0,.27,mid,2.4,.22,len)
 box(0,2.86,mid,2.42,.12,len)
 for(const side of [-1,1]){
  const x=side*1.16
  let last=lo
  for(const end of [...(side===1?openings:[]),hi+.62]){
   const n=Math.min(hi,end-.62)
   if(n>last){
    box(x,.71,(last+n)/2,.095,.69,n-last)
    const bays=Math.ceil((n-last)/1.7)
    for(let i=0;i<=bays;i++)box(x,1.93,last+(n-last)*i/bays,.085,1.77,.077)
   }
   last=end+.62
  }
  for(let z=lo+.5;z<hi-.4;z+=.94)if(side<0||openings.every(u=>Math.abs(u-z)>.86)){
    box(side*.76,.69,z,.58,.2,.56)
    box(side*.76,1,z-.26,.58,.61,.09)
  }
 }
 return mergeGeometries(parts)
}
function wheel(){
 const pieces=[]
 for(const [r,w,c] of [[.33,.24,0x211f20],[.204,.255,0xb0a598],[.096,.27,0x393435]]){
  const g=new T.CylinderGeometry(r,r,w,18).rotateX(Math.PI/2)
  const rgb=new T.Color(c),v=[]
  for(let i=0;i<g.attributes.position.count;i++)v.push(rgb.r,rgb.g,rgb.b)
  g.setAttribute('color',new T.Float32BufferAttribute(v,3));pieces.push(g)
 }
 return mergeGeometries(pieces)
}
export function salvage(scene,coal){
 const frame=frameGeometry(),wrecks=new Map(),tmp=new T.Object3D()
 const pool=(geometry,material,n)=>{
  const mesh=new T.InstancedMesh(geometry,material,n)
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
  return {mesh,items:[],n}
 }
 const tyre=pool(wheel(),new T.MeshStandardMaterial({vertexColors:true,metalness:.38}),48)
 const cab=busFrame(-.95,8.7,[2.81,7.84]),rear=busFrame(-7.225,-.525,[-5.615,-1.605])
 const door=pool(doorGeometry(),new T.MeshStandardMaterial({color:0x695951,roughness:.55,metalness:.51}),40)
 const glass=pool(new T.OctahedronGeometry(1),new T.MeshPhongMaterial({color:0xa6e9ff,specular:0xffffff,shininess:80,emissive:0x52646c}),420)
 const debris=[tyre,door,glass]
 debris.forEach((g,i)=>g.mesh.name=['Loose wheels','Loose doors','Window fragments'][i])
 let index=0
 function toss(group,at,a,y,speed,lift,size){
  const {items,n}=group
  if(items.length>=n)items.shift()
  items.push({x:at.x,y:y+(at.lift||0),z:at.z,vx:speed*Math.sin(a),vy:lift,vz:speed*Math.cos(a),angle:a,age:0,size})
 }
 function shatter(at,y=1){
  for(let i=0;i<62;i++){
   const j=++index
   toss(glass,at,j*2.4,y+.27*Math.cos(i),1.2+(j%17)*.46,2+j%7,.029+(j%7)*.011)
  }
 }
 function strip(v){
  const children=v.mesh.children.map(o=>[o,o.visible])
  for(const [o] of children)o.visible=false
  const body=new T.Mesh(v.bus?cab:frame,coal)
  if(v.bus){
   const trailer=new T.Mesh(rear,coal)
   trailer.position.z=-1.475;trailer.rotation.y=v.bend||0
   body.add(trailer)
   const coupling=new T.Mesh(new T.BoxGeometry(1.62,.24,1.6),coal)
   coupling.position.set(0,.24,-1.475);coupling.rotation.y=trailer.rotation.y*.5
   body.add(coupling)
  }
  body.name='Open burnt chassis';v.mesh.add(body)
  wrecks.set(v,{body,children})
  const at=(u,s)=>{
   const a=v.angle,x=v.x+u*Math.cos(a)-s*Math.sin(a),z=v.z-u*Math.sin(a)-s*Math.cos(a)
   return {...(v.bus?doorPoint(v,u,s):{x,z}),lift:v.lift}
  }
  let i=0
  for(const s of [-1,1]){
   for(const u of v.bus?[6.01,.41,-5.68]:[-1.32,1.32]){
    const q=at(u,s*(v.bus?1.18:.79))
    toss(tyre,q,Math.atan2(q.x-v.x,q.z-v.z)+.24*s,v.bus?.5:.34,5.3+i*.46,4+i++*.65,v.bus?1.5:1)
   }
   for(const u of v.bus?[7.84,2.81,-3.08,-7.09]:[-.76,.36]){
    const q=at(u,s*(v.bus?1.23:.82))
    const a=v.angle+(s<0?0:Math.PI)
    if(!v.bus||s>0)for(const leaf of v.bus?[-1,1]:[0]){
     toss(door,at(u+leaf*.29,s*(v.bus?1.23:.82)),a-.12*u+leaf*.48,v.bus?.82:.61,4.4+i%4,6.3+i++%3,v.bus?1.44:1)
    }
    for(let j=0;j<20;j++)toss(glass,q,a+Math.sin(j*2.4)*1.59,v.bus?1.95:1.04,2+j%9,2+j%6,.045+.014*(j%7))
   }
  }
 }
 function update(dt,street){
  for(const g of debris){
   const {mesh,items}=g
   let n=0
   for(let i=items.length-1;i>=0;i--){
    const q=items[i],shard=g===glass,t=q.age+=dt,life=shard?1.64:5
    if(t>=life){items.splice(i,1);continue}
    const floor=shard?.032:g===tyre?.32*q.size:.11
    q.x+=dt*q.vx;q.z+=dt*q.vz;q.y+=(q.vy-=dt*12)*dt
    if(q.y<floor){
     q.y=floor;q.vy=Math.abs(q.vy)*.36;q.vx*=.67;q.vz*=.67
    }
    const size=q.size*Math.min(1,(life-t)*3)
    tmp.position.set(q.x,q.y,q.z)
    tmp.rotation.set(!shard&&t>1.65?(g===door?Math.PI/2:0):q.angle+t*5,q.angle,Math.min(1.65,t)*7)
    tmp.scale.set(size,size*(shard?.44:1),size*(shard?.15:1))
    tmp.updateMatrix();mesh.setMatrixAt(n++,tmp.matrix)
   }
   mesh.visible=street&&n>0;mesh.count=n
   if(n)mesh.instanceMatrix.needsUpdate=true
  }
 }
 function restore(v){
  const state=wrecks.get(v)
  if(!state)return
  state.body.removeFromParent()
  if(v.bus)state.body.children[1].geometry.dispose()
  for(const [o,visible] of state.children)o.visible=visible
  wrecks.delete(v)
 }
 function reset(){
  for(const v of wrecks.keys())restore(v)
  for(const g of debris){g.mesh.visible=false;g.items.length=0}
 }
 return {strip,shatter,update,restore,reset}
}
