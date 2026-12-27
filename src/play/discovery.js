import * as T from 'three'
import {playSymbols} from './symbols.js'

const {hypot,cos,sin,min,max}=Math
const style={shop:'#a64d34',race:'#31599f'},tiles=new Map()
function icon(kind){
  if(tiles.has(kind))return tiles.get(kind)
  const tile=document.createElement('canvas'),c=tile.getContext('2d')
  tile.width=tile.height=128
  c.translate(64,64)
  for(const [r,color] of [[63,'#0c1826bb'],[59,'#ffffff'],[52,style[kind]]]){
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
  }
  c.scale(3.43,3.43);c.translate(-12,-12)
  c.strokeStyle='#fff';c.lineCap='round';c.lineJoin='round';c.lineWidth=2.15
  if(typeof Path2D==='function')c.stroke(new Path2D(playSymbols[kind]))
  const map=new T.CanvasTexture(tile)
  map.colorSpace=T.SRGBColorSpace
  const material=new T.SpriteMaterial({map,toneMapped:false,depthWrite:false})
  const entry={tile,material}
  tiles.set(kind,entry)
  return entry
}

// Index mounted points by game-space cell. Only a small neighbourhood
// participates in a refresh. Mark the real door, not a street's midpoint.
export function markerIndex(){
  const cells=new Map(),cell=x=>Math.floor(x/96)
  function add(row,shop){
    const target=shop?row.door:row
    if(!target||!Number.isFinite(target.x+target.z))return
    const {x,z}=target,key=cell(x)+','+cell(z)
    if(!cells.has(key))cells.set(key,[])
    const gap=shop?hypot(x-row.x,z-row.z)||1:1
    cells.get(key).push({x,z,row,shop,kind:shop?'shop':'race',
      // Hang the sign just outside the supporting wall.
      sx:x+(shop?(row.x-x)*.47/gap:0),sz:z+(shop?(row.z-z)*.47/gap:0)})
  }
  return {
    rebuild(routes,shops){
      cells.clear()
      for(const row of routes)add(row,false)
      for(const row of shops)add(row,true)
    },
    near(p,accept,limit=96){
      const result=[]
      const a=cell(p.x),b=cell(p.z)
      for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
        const entries=cells.get(i+','+j)
        if(entries)for(const e of entries){
          const d=hypot(p.x-e.x,p.z-e.z)
          if(d>(e.row.hidden?14:limit)||!accept(e.row,e.shop))continue
          result.push({...e,d})
        }
      }
      return result.sort((l,r)=>l.d-r.d).slice(0,6)
    }
  }
}

// Keep the compass arrow and the pin readable even when standing on the
// exact point. A small leader connects a displaced pin to its true location.
export function radarSlots(entries,p,k,rot){
  const out=[],c=cos(rot),s=sin(rot)
  for(const {x,z,kind} of entries){
    const u=((x-p.x)*c-(z-p.z)*s)*k,v=((z-p.z)*c+(x-p.x)*s)*k
    const d=hypot(u,v)
    if(d>126)continue
    for(const delta of [0,.83,-.83,1.66,-1.66,2.49,-2.49]){
      const angle=(d<1?-Math.PI/2:Math.atan2(v,u))+delta,r=min(100,max(d,delta?54:44))
      const a=r*cos(angle),b=r*sin(angle)
      if(out.some(q=>hypot(a-q.a,b-q.b)<46))continue
      out.push({u,v,a,b,kind})
      break
    }
    if(out.length>=4)break
  }
  return out
}

export function discovery({scene,player,games,vendors,eligible,visible}){
  const points=markerIndex(),sprites=[],projected=new T.Vector3()
  let rows=[],dirty=true,refresh=0,lastX=Infinity,lastZ=Infinity,live=null,previous=null
  function refreshIndex(now){
    const active=games.goal
    if(active!==live||previous!==games.startPoint||dirty||now>=refresh||hypot(player.x-lastX,player.z-lastZ)>6){
      lastX=player.x;lastZ=player.z
      if(dirty){points.rebuild(games.routes,vendors.shops());dirty=false}
      live=active;previous=games.startPoint
      refresh=now+245
      rows=active?[{x:active.x,z:active.z,kind:'race',goal:true}]:points.near(player,eligible)
      if(previous)rows.sort((a,b)=>(b.row===previous)-(a.row===previous))
    }
  }
  function update(now,hide=false){
    refreshIndex(now)
    let used=0
    if(!hide&&visible())for(const e of rows){
      if(e.goal||e.d>58||used===3)continue
      if(!sprites[used]){
        const s=new T.Sprite(icon(e.kind).material)
        s.name='Street sign';s.renderOrder=2
        scene.add(s);sprites.push(s)
      }
      const s=sprites[used++],size=min(2.94,max(e.shop?.73:.72,e.d*.061))
      s.visible=true;s.material=icon(e.kind).material;s.userData.point=e
      s.scale.setScalar(size)
      s.position.set(e.sx,(e.shop?3.58:3.16)+size*.53,e.sz)
    }
    for(;used<sprites.length;used++)sprites[used].visible=false
  }
  function paint(c,k,rotation){
    if(!rows.length)return
    c.save();c.setTransform(1,0,0,1,128,128)
    for(const {u,v,a,b,kind} of radarSlots(rows,player,k,rotation)){
      if(hypot(a-u,b-v)>4){
        c.beginPath();c.moveTo(u,v);c.lineTo(a,b)
        c.lineWidth=4;c.strokeStyle='#ffffff';c.stroke()
        c.lineWidth=2;c.strokeStyle=style[kind];c.stroke()
      }
      c.drawImage(icon(kind).tile,a-23,b-23,46,46)
    }
    c.restore()
  }
  function flag(x,y,camera){
    for(const s of sprites)if(s.visible){
      const e=s.userData.point
      if(e.shop||hypot(player.x-e.x,player.z-e.z)>11.8)continue
      for(const height of [s.position.y,2.65,2.12]){
        projected.set(e.x,height,e.z).project(camera)
        if(projected.z<1&&projected.z>-1&&
          hypot(x-innerWidth*(1+projected.x)*.5,y-innerHeight*(1-projected.y)*.5)<28)return e.row
      }
    }
  }
  return {update,paint,flag,changed(){dirty=true}}
}
