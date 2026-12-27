// A damaged address outside the near-room budget (or an inaccessible
// service volume) still has rooms behind the street. Draw just the decks
// and reverse faces of exposed stories. No substitute room at another site.
import * as T from 'three'
import {facade} from './facade.js'
import {plate} from './slab-breaks.js'
export function viewPlan(b){
  return {h:(b.top-b.base)/b.floors,floor:k=>plate(b,k),visual:true}
}
export function shellView(item){
  const {b,panels,root}=item
  const plan=viewPlan(b),views=new Map()
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const floor=new T.Color(0x958476),ceiling=new T.Color(0xdcd6c8)
  function show(k){
    if(k<0||k>=b.floors||views.has(k))return
    const s=b.section?.(k)||b
    const parts=facade(b,plan,k,{add:q=>panels.list.find(p=>p.id===q.id)||panels.add(q)},s).parts
    const loops=[s.ring,...s.holes||[]].map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
    const faces=T.ShapeUtils.triangulateShape(loops[0],loops.slice(1)),all=loops.flat()
    const slabs=[]
    for(const i of [k,k+1]){
      const tint=i===k?floor:ceiling,positions=[],colors=[]
      for(const {x,y:z} of all){
        positions.push(x,plate(b,i)+(i===k?.011:-.14),z)
        colors.push(tint.r,tint.g,tint.b)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setIndex(faces.flat())
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,material)
      root.add(mesh);slabs.push({mesh,k:i})
    }
    panels.track(slabs)
    views.set(k,{slabs,parts})
  }
  function hide(k){
    const {parts,slabs}=views.get(k)
    panels.untrack(slabs)
    for(const {mesh} of slabs){mesh.removeFromParent();mesh.geometry.dispose()}
    for(const p of parts)if(!p.damage)panels.remove(p)
    views.delete(k)
  }
  function update(){
    const keep=panels.viewLevels().slice(0,2)
    if(panels.list.some(p=>p.ground&&p.broken)||panels.slabs.some(s=>s.level===1))keep.push(0)
    for(const k of views.keys())if(!keep.includes(k))hide(k)
    for(const k of keep)show(k)
  }
  function dispose(){
    for(const k of views.keys())hide(k)
    material.dispose()
  }
  return {update,dispose}
}
