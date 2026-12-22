import * as T from 'three'
import {buildingRows} from './neptuni-render.js'
import {catalog} from './reach-catalog.js'

// Fixed test geometry. Group the small shells and pavement by material.
// No per-frame work, added textures, or dynamic asset paths.
export function renderResources(ids,design,palette){
  const scene=new T.Group(),barriers=[],bins=new Map(),color=new T.Color()
  function face(key,pts,hex,uv=[[0,0],[1,0],[1,1],[0,1]]){
    if(!bins.has(key))bins.set(key,{xyz:[],uv:[],rgb:[]})
    const b=bins.get(key)
    color.setHex(hex)
    for(let i=2;i<pts.length;i++)for(const j of [0,i-1,i]){
      b.xyz.push(...pts[j]);b.rgb.push(color.r,color.g,color.b);b.uv.push(...uv[j])
    }
  }
  for(const id of ids){
    const slot=catalog.resources[id],finish=design[id],ring=slot.ring
    const wall=slot.kind==='building',h=wall?slot.floors*3.25:0
    const key=wall?'trim':finish==='asphalt'?'roadMap':finish==='granite'?'stone':palette.setts?'setts':'pavement'
    const size=key==='roadMap'?7.2:key==='setts'?2.8:4.8
    for(const t of slot.triangles)
      face(key,t.map(([x,z])=>[x,h,z]),wall?0x534c46:0xffffff,t.map(([x,z])=>[x/size,-z/size]))
    if(!wall)continue
    for(const row of buildingRows(ring,h))barriers.push({...row,slotId:id})
    const clockwise=T.ShapeUtils.isClockWise(ring.map(([x,z])=>new T.Vector2(x,z)))
    for(const [i,[x,z]] of ring.entries()){
      const [u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
      function panel(key,a,b,y,Y,offset,hex){
        const d=clockwise?offset:-offset
        const pt=(l,t)=>[x+(l*dx-d*dz)/len,t,z+(l*dz+d*dx)/len]
        face(key,[pt(a,y),pt(b,y),pt(b,Y),pt(a,Y)],hex,[[0,0],[(b-a)/3,0],[(b-a)/3,(Y-y)/3],[0,(Y-y)/3]])
      }
      const party=slot.party.includes(i)
      panel('brick',0,len,0,h,party?-.002:0,finish==='rust'?0xf4d6be:0xffeee3)
      if(party)continue
      const count=Math.max(1,Math.round(len/3)),pitch=len/count
      for(let j=0;j<slot.floors;j++){
        const y=j*3.25
        panel('trim',0,len,y+3,y+3.2,.025,0xcebb9c)
        for(let n=0;n<count;n++){
          const door=!j&&i===slot.entry&&n===Math.floor(count/2)
          const m=(n+.5)*pitch,w=Math.min(.83,pitch*.31),s=y+(door?0:.82)
          panel('trim',m-w,m+w,s,y+2.65,.02,0xefdebe)
          panel('trim',m-w+.1,m+w-.1,s+.06,y+2.55,.04,door?0x365146:0x364851)
          panel('trim',m-.035,m+.035,s+.06,y+2.55,.055,0xc8b189)
        }
      }
    }
  }
  for(const [key,b] of bins){
    const g=new T.BufferGeometry()
    for(const [name,values,n] of [['position',b.xyz,3],['uv',b.uv,2],['color',b.rgb,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(values,n))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:palette[key]?.isTexture?palette[key]:null}))
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  scene.name='Local street fixture'
  scene.userData.resources=ids
  return {scene,barriers}
}
