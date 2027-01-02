// The offline atlas already contains the routes and complete footprints.
// The small second index tells us which can be drawn together at grade,
// the actual coastal edges, and exactly where the district floor ends.
// No tile server, account, geo lookup, multiplayer or new build rights.
import * as T from 'three'
import packed from './region-field.gz'
import {market} from './ground-cuts.js'
import {Batch,bounds,quad} from '../stockholm/geometry.js'
import {inside,along} from '../stockholm/streets.js'
import {es,scale} from './places.js'
import {clipContours,apart} from '../creator/contours.js'
import {A} from './materials.js'
import {unpack} from './data.js'

const {min,max,sqrt,floor,abs,hypot}=Math
const shades=[0xc9cdca,0xd9d3c7,0xbec5c3,0xccc6bf,0xcccfc6,0xcac1b6]
const key=(x,z)=>x+z*1024
const rings=p=>p.map(unpack)
const project=p=>es(...p)
const full=(x,z,s)=>quad(x+s/2,z+s/2,s,s)
const colour={earth:0xd9d9c8,walk:0xe8e5db,road:0xb7b9b8}

// Stop strips exactly at the boundaries of neighbouring pieces without
// touching the original map. All UVs are in metres from the same origin.
function crop(r,k,v,positive){
  if(!r.length)return r
  let a=r[r.length-1],prev=positive?a[k]>=v:a[k]<=v
  const p=[]
  for(const b of r){
    const keep=positive?b[k]>=v:b[k]<=v
    if(keep!==prev){
      const t=(v-a[k])/(b[k]-a[k])
      p.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
    if(keep)p.push(b)
    prev=keep;a=b
  }
  return p
}
// A public package wins inside its measured footprint. Cut the low-detail
// ground and walls only after the package has built its scene and colliders.
function subtract(shape,cuts){
  let pieces=[shape]
  for(const cut of cuts)pieces=pieces.flatMap(p=>clipContours(p,cut,true))
  return pieces
}
function ways(batch,refs,roads,x,z,size,cuts){
  const r=x+size,b=z+size
  function fill(row,lane){
    const p=crop(crop(crop(crop(row,0,x,true),0,r,false),1,z,true),1,b,false)
    if(p.length<3)return
    for(const face of cuts.length?subtract([p],cuts):[[p]]){
      if(lane)batch.surface(face,.001,colour.road,A.road,5)
      else batch.surface(face,-.013,colour.walk,A.pavement,5.6,4.2)
    }
  }
  for(const id of refs){
    const [, ,width,path]=roads[id]
    let a=project(path[0])
    for(let i=1;i<path.length;i++){
      const c=project(path[i]),u=c[0]-a[0],v=c[1]-a[1],d=hypot(u,v)
      const reach=width*.5+2.05
      if(d>.005&&max(a[0],c[0])+reach>=x&&min(a[0],c[0])-reach<=r&&
          max(a[1],c[1])+reach>=z&&min(a[1],c[1])-reach<=b){
        const angle=-Math.atan2(v,u)
        for(const lane of [false,true]){
          const w=lane?width:width+4.1
          // The same material and planar projection at every join. The
          // short overrun covers bends without closing a narrow side road.
          fill(quad(a[0]+u*.5,a[1]+v*.5,d+w*.56,w,angle),lane)
        }
      }
      a=c
    }
  }
}

// The finite licensed coverage has a visible physical delineator. It is
// beyond the city, never the seam between a built and unbuilt street.
function rail(batch,limits,x,z,s){
  const [l,t,r,b]=limits
  const bar=(u,v,U,V)=>{
    if(U<u||V<v)return
    const dx=U-u,dz=V-v,n=Math.round(hypot(dx,dz)/2.5)
    if(n<=0)return
    const p=k=>[u+dx*k/n,v+dz*k/n]
    batch.rail([u,v],[U,V],.16,.5,.32,0xc0c1b6)
    for(let i=0;i<n;i++){
      const a=p(i),c=p(i+1)
      batch.rail(a,c,.55,.26,.34,i%2?0x293939:0xffbc2e)
    }
  }
  for(const i of [l,r])if(i>=x&&i<x+s)bar(i,max(z,t),i,min(z+s,b))
  for(const j of [t,b])if(j>=z&&j<z+s)bar(max(x,l),j,min(x+s,r),j)
}

function buildingFaces(ring,cuts){
  const faces=cuts.length?subtract([ring],cuts):[[ring]]
  if(faces.some(face=>face.length>1))throw Error('Check the building perimeter before connecting this place.')
  return faces
}
// The market's cobbles replace the matching portion of the underlying
// field. Keep the road/walk overlays and all mounted package cuts intact.
const marketBox=bounds(market)
function surface(batch,c,atlas,step,extent,cuts){
  const [i,j,clear=1,base,walk,road,homes=[], ,refs=[]]=c.raw
  const x=i*step,z=j*step
  if(clear!==1)batch.surface([full(x,z,step)],-1.164,0xafd2d9,A.water,8,7)
  const floor=(p,...args)=>{
    if(!cuts.length)return batch.surface(p,...args)
    for(const face of subtract(p,cuts))batch.surface(face,...args)
  }
  const square=!apart([x,z,x+step,z+step],marketBox)
  function earth(p){
    if(!square)return floor(p,-.054,colour.earth,A.pavement,6.4,5.3)
    for(const patch of clipContours(p,market,true))floor(patch,-.054,colour.earth,A.pavement,6.4,5.3)
    for(const patch of clipContours(p,market))floor(patch,-.024,0xc7bdac,A.cobble,2.497,2.497)
  }
  if(base===1)earth([full(x,z,step)])
  else for(const p of base||[])earth(rings(p))
  for(const p of walk||[])floor(rings(p),-.013,colour.walk,A.pavement,5.6,4.2)
  for(const p of road||[])floor(rings(p),.001,colour.road,A.road,5)
  if(refs.length)ways(batch,refs,atlas.roads,x,z,step,cuts)
  rail(batch,extent,x,z,step)
  const colliders=[]
  for(const id of homes){
    // Winding in the flat atlas is opposite to the solid renderer.
    const ring=atlas.buildings[id].map(project).reverse(),[l,t,r,b]=bounds(ring)
    const size=sqrt((r-l)*(b-t)),h=size<9?3.5:size<19?6.6:9.5+3*(id%4)
    const color=shades[id%shades.length]
    for(const [part] of buildingFaces(ring,cuts)){
      batch.extrude(part,.34,h-.34,color,A.plaster,9,0x959995)
      batch.extrude(part,-.08,.42,0x989992,A.dressed,4,0,false)
      colliders.push([part,h])
    }
  }
  return colliders
}

export async function fieldIndex(atlas){
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const index=await new Response(stream).json()
  const {schema,rows,step,count}=index
  if(schema!==1||count!==atlas.buildings.length||step!==160||!rows.length)throw Error('Malmö travel index does not match the map')
  return index
}
export async function makeField({atlas,group,mats,nav,dispose,index}){
  const {rows,step,extent,plain,restore}=index||await fieldIndex(atlas)
  const [l,t,r,b]=extent
  const cells=new Map(),active=new Set(),pending=[]
  for(const row of rows){
    const [i,j,shape=1]=row
    const c={x:i*step,z:j*step,raw:row,pieces:shape===1?null:shape.map(rings),
      coast:(row[9]||[]).map(unpack),node:null,near:0}
    cells.set(key(i,j),c)
  }
  function rim(x,z){return min(r-x,b-z,x-l,z-t)}
  function distance(x,z){
    let d=rim(x,z)
    if(d<0)return d*scale
    const c=cells.get(key(floor(x/step),floor(z/step)))
    if(!c)return -1
    if(c.pieces&&!c.pieces.some(([a,...holes])=>inside(a,x,z)&&!holes.some(p=>inside(p,x,z))))return -1
    if(c.coast.length){
      let sq=d*d
      for(const path of c.coast)for(let i=1;i<path.length;i++)sq=min(sq,along(x,z,path[i-1],path[i]))
      d=sqrt(sq)
    }
    return min(d,44)*scale
  }
  function prepare(c){
    const node=new T.Group(),batch=new Batch(mats)
    const list=surface(batch,c,atlas,step,extent,c.cuts||[])
    batch.finish(node,'Unbuilt · Malmö',false)
    return {node,list}
  }
  function mount(c,{node,list}=prepare(c)){
    node.userData.detach??=nav.mountFootprints(list)
    const previous=c.node
    group.add(node)
    c.node=node
    active.add(c)
    if(previous)dispose(previous)
  }
  function cutCells(cut){
    // Include a long building whose origin cell lies outside the selection.
    const [l,t,r,b]=bounds(cut),affected=new Set()
    for(let i=floor(l/step)-1;i<=floor(r/step)+1;i++)
      for(let j=floor(t/step)-1;j<=floor(b/step)+1;j++){
        const c=cells.get(key(i,j))
        if(!c)continue
        if(!apart([l,t,r,b],[c.x,c.z,c.x+step,c.z+step]))affected.add(c)
        for(const ref of c.raw[7]||[])affected.add(cells.get(key(...ref)))
        if(!affected.has(c)&&(c.raw[6]||[]).some(id=>!apart([l,t,r,b],bounds(atlas.buildings[id].map(project)))))affected.add(c)
      }
    if(!affected.size||affected.has(undefined))throw Error('No matching regional street.')
    return affected
  }
  function checkCell(c,cuts){
    for(const id of c.raw[6]||[])buildingFaces(atlas.buildings[id].map(project).reverse(),cuts)
  }
  function check(cut){
    for(const c of cutCells(cut))checkCell(c,[...c.cuts||[],cut])
  }
  function link(cut,probe){
    const affected=cutCells(cut)
    function updateCut(open){
      const staged=[],previous=[]
      try{
        for(const c of affected){
          previous.push([c,c.cuts])
          c.cuts=open?[...c.cuts||[],cut]:c.cuts.filter(p=>p!==cut)
          if(c.node)staged.push([c,prepare(c)])
          // Prefetch may precede the low-detail tile. Reject incompatible
          // cuts now, before the car reaches an unloaded building.
          else if(open)checkCell(c,c.cuts)
        }
        // Acquire every replacement collider while the old scene remains
        // intact. No callback or animation tick can see a half-mounted cut.
        for(const [,part] of staged)part.node.userData.detach=nav.mountFootprints(part.list)
      }catch(error){
        for(const [c,old] of previous)c.cuts=old
        for(const [,part] of staged)dispose(part.node)
        throw error
      }
      for(const [c,part] of staged)mount(c,part)
    }
    const release=nav.mountPlace(probe)
    try{updateCut(true)}catch(error){release();throw error}
    return ()=>{updateCut(false);release()}
  }
  function clear(){
    for(const c of active){dispose(c.node);c.node=null}
    active.clear();pending.length=0;lastX=lastZ=Infinity
  }
  let lastX=Infinity,lastZ=Infinity,maxLive=0,slow=0
  function range(x,z){
    const wanted=new Map()
    const seen=(c,d)=>{
      if(!c||c.raw.length===2)return
      if(!wanted.has(c)||d<wanted.get(c))wanted.set(c,d)
    }
    const reach=360
    for(let i=floor((x-reach)/step);i<=floor((x+reach)/step);i++)
      for(let j=floor((z-reach)/step);j<=floor((z+reach)/step);j++){
        const c=cells.get(key(i,j))
        if(!c)continue
        const d=hypot(max(0,c.x-x,x-c.x-step),max(0,c.z-z,z-c.z-step))
        if(d>reach)continue
        seen(c,d)
        for(const other of c.raw[7]||[])seen(cells.get(key(...other)),d)
      }
    for(const c of active)if(!wanted.has(c)&&hypot(max(0,c.x-x,x-c.x-step),max(0,c.z-z,z-c.z-step))>420){
      dispose(c.node);c.node=null;active.delete(c)
    }
    pending.length=0
    for(const [c,d] of wanted)if(!c.node){c.near=d;pending.push(c)}
    pending.sort((a,b)=>b.near-a.near)
    lastX=x;lastZ=z
  }
  function update(x,z,immediate=false){
    if(abs(x-lastX)+abs(z-lastZ)>11||immediate)range(x,z)
    const start=performance.now()
    while(pending.length){
      const c=pending.at(-1)
      // A direct arrival or a teleport needs the whole local safety collar.
      // Distant cells build incrementally. 120 m gives 3 s at 40 m/s.
      if(c.near>120&&performance.now()-start>1.25)break
      pending.pop()
      const now=performance.now()
      mount(c)
      slow=max(slow,performance.now()-now)
    }
    maxLive=max(maxLive,active.size)
  }
  nav?.restoreLand(restore)
  return {link,check,update,distance,rim,clear,plain:new Set(plain),stats:()=>({mounted:active.size,peak:maxLive,pending:pending.length,slow})}
}
