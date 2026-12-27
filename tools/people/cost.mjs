// Compare scene load on two source revisions. No elapsed time or claims about a device.
// Run from that checkout with node --input-type=module < tools/people/cost.mjs
import {Scene} from 'three'
import {actor} from './src/people.js'
import {density} from './src/crowd.js'
import assert from 'node:assert/strict'
// Enable the game's material and mesh setup in Node. The canvas returns
// blank texels, only topology and LOD ownership are checked here.
globalThis.document={createElement(){
  const blank=new Proxy(()=>{}, {get:()=>blank,apply:()=>blank})
  return {getContext(){return new Proxy({
    canvas:this,
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get:(o,k)=>k in o?o[k]:blank})}}
}}
const scene=new Scene
const player=actor(scene,0,0,0,0)
const row=[1.95,3.2,4.4,5.75,6.85,7.56,8.94,9.95,10.48,12.41,14.23,16.9,22.58]
const people=row.map((d,i)=>actor(scene,i+1,0,-d,Math.PI))
function triangles(root){
 let n=0
 root.traverseVisible(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3})
 return n
}
const ids=people.map(p=>p.identity)
const bodies=[]
for(const pressure of [0,1,2,3]){
 density(people,player,0,pressure)
 const full=people.filter(p=>p.g.visible&&!p.far).length
 const simplified=people.filter(p=>p.g.visible&&p.far).length
 const far=people.filter(p=>p.distant?.visible).length
 const individual=[triangles(player.g),...people.map(p=>triangles(p.g)+triangles(p.distant))]
 console.log({pressure,full,simplified,far,triangles:triangles(scene),individual})
 if(people[0].mind){
   for(const p of people){
     const g=p.head.children.find(o=>o.isMesh).geometry
     assert(g.index.array.every(v=>v>=0&&v<g.attributes.position.count))
   }
   assert(full<=[6,5,4,3][pressure])
   assert(people.slice(0,2).every(p=>!p.far))
   assert(people.every((p,i)=>p.identity===ids[i]&&p.g.visible!==p.distant.visible))
   assert(people.slice(0,6).every(p=>p.head.children.find(o=>o.isMesh).material.map))
 }
 bodies.push(triangles(scene))
}
assert(bodies[3]<bodies[0])

// Exercise a wardrobe change independently of the 13-person arrangement.
for(let i=0;i<44;i++){
  const id=i<16?i:i%11+1,slot=i<16?null:i-16
  const p=actor(new Scene(),id,0,0,0,null,slot)
  for(const [low,middle] of [[false,false],[true,'portrait'],[true,false]]){
    p.detail(low,middle)
    if(low&&id>0&&p.trunk.streetSkin){
      const uv=p.trunk.children.find(o=>o.isMesh).geometry.attributes.uv
      const [start,end]=p.trunk.streetSkin
      assert(uv.getX(0)>.4&&uv.getX(start)<.03&&end<=uv.count,'cloth and neck swatches')
    }
    p.g.traverse(o=>{
      if(!o.isMesh)return
      const {attributes:a,index}=o.geometry
      for(const field of Object.values(a))assert(field.array.every(Number.isFinite))
      if(a.uv)assert(a.uv.count===a.position.count&&a.uv.array.every(v=>v>=0&&v<=1))
      if(index)assert(index.array.every(v=>v>=0&&v<a.position.count))
    })
  }
}
console.log('PASS 44 appearance configurations and three detail tiers')
