// A portable line is attached to an actual wall and a tested landing.
// Polygon coordinates, streamed walk-ins and street nav all use world x/z.
import {edges,contains} from '../rooms/facade.js'
import {inReach,lineReach} from './line-range.js'
import {balconyWall,facadeLine} from './facade-lines.js'
const {abs,min,max,hypot,sin,cos}=Math
const sides=new WeakMap(),meshes=new WeakMap()
function walls(b){
  if(!sides.has(b))sides.set(b,edges(b))
  return sides.get(b)
}

// Intersect the facing ray with each wall, including the inside of a court.
// A very close player gets some tolerance along the face near corners.
export function castWall(b,player,dx,dz,down){
  const maxDist=down?3.35:lineReach
  let hit=null
  for(const s of walls(b)){
    const x=player.x-s.a[0],z=player.z-s.a[1]
    const facing=dx*s.nx+dz*s.nz
    const signed=x*s.nx+z*s.nz
    if(down?facing<.35||signed>.01:facing>-.34||signed<-.01)continue
    const d=-signed/facing
    if(d<0||d>maxDist||hit&&d>hit.d)continue
    const offset=(x+d*dx)*s.dx+(z+d*dz)*s.dz
    if(offset<-.12||offset>s.w+.12)continue
    const along=max(0,min(s.w,offset))
    hit={x:s.a[0]+s.dx*along,z:s.a[1]+s.dz*along,d,nx:s.nx,nz:s.nz}
  }
  return hit
}
function flatTop(b,x,z){
  if(!contains(b,x,z))return null
  for(const o of b.plant||[]){
    const u=x-o.x,v=z-o.z,c=cos(o.angle),s=sin(o.angle)
    if(abs(c*u-s*v)<o.w/2+.31&&abs(s*u+c*v)<o.d/2+.31)return null
  }
  for(const s of walls(b)){
    if(x>=s.lo-.32&&x<=s.hi+.32&&z>=s.t-.32&&z<=s.d+.32&&
      abs((x-s.a[0])*s.nx+(z-s.a[1])*s.nz)<.32)return null
  }
  return b.top+.034
}
// Stockholm's shallow roof is the same ruled surface between its original
// eaves and scaled top ring. Intersect the radial segment with the eaves.
function pitched(b,x,z){
  const {x:u,z:v,peak,stack}=b.ridge
  if(flatTop(b,x,z)==null||stack&&abs(u-x)<.86&&abs(v-z)<.76)return null
  let scale=0
  for(const s of walls(b)){
    const a=(u-s.a[0])*s.nx+(v-s.a[1])*s.nz
    if(a>=0)continue
    const t=((x-u)*s.nx+(z-v)*s.nz)/-a
    if(t<=scale)continue
    const along=(u-s.a[0]+(x-u)/t)*s.dx+(v-s.a[1]+(z-v)/t)*s.dz
    if(along>=-.0001&&along<=s.w+.0001)scale=t
  }
  return b.top+.04+(peak-b.top)*min(1,(1-scale)/.31)
}
function topProbe(b,live){
  if(live?.plan.roof)return (x,z)=>{
    const y=b.roofY?.(x,z)??live.plan.floor(live.plan.last)
    if(live.panels.hole(live.plan.last,x,z,.31)||!live.within(x,z,y)||live.plan.locate(x,z,y).zone!=='roof'||flatTop(b,x,z)==null)return null
    return live.live.step(x,z,y,.32)
  }
  if(b.roof)return (x,z)=>flatTop(b,x,z)
  if(b.ridge)return (x,z)=>pitched(b,x,z)
  // Reuse the game's surveyed triangle sampler for a pitched Malmö or
  // contributed roof. Resolve only the wall being approached with a hook.
  if(!meshes.has(b))meshes.set(b,b.survey?.()||b.doors?.find(d=>d.placeRoof)?.placeRoof()||null)
  const site=meshes.get(b)
  if(site?.tread)return (x,z)=>site.tread(x,z,b.top,15)
}
const offset=(hit,d)=>({x:hit.x+hit.nx*d,z:hit.z+hit.nz*d})
function ledge(hit,b,player,live,yaw,clear){
  if(b.top-player.level>lineReach)return null
  const sample=topProbe(b,live)
  if(!sample)return null
  const lip=offset(hit,.77)
  const ground=player.level>1?0:clear(lip.x,lip.z,b.top)
  if(ground==null||ground===false)return null
  for(const d of [.88,1.32,1.86]){
    const {x,z}=offset(hit,-d)
    const level=sample(x,z)
    if(level==null||level<player.level+2.35||!b.clear(x,z,level,.31)||!inReach(player,{x,z,level}))continue
    const tread=(u,v,h,delta=.34)=>{
      const y=sample(u,v)
      return y==null||abs(y-h)>delta||!b.clear(u,v,y,.26)?null:y
    }
    const supports=(u,v)=>tread(u,v,level,1.3)!=null
    return {x,z,level,yaw,up:true,lip,building:b,walkIn:live?.plan.roof?b.id:null,valid:()=>b.active()&&supports(x,z),
      platform:true,district:true,pitched:true,supports,tread,anchor:{x,y:level+.13,z}}
  }
}
function descend(hit,player,clear){
  for(const d of [1.32,1.84,.85,2.38]){
    const {x,z}=offset(hit,d),level=clear(x,z,player.level)
    if(level==null||level===false||level>player.level-2.35||!inReach(player,{x,z,level}))continue
    const anchor=offset(hit,-.16)
    return {x,z,level,lip:{x,z},down:true,anchor:{...anchor,y:player.level+.12}}
  }
}

// Mesh-only roofs (including the original station) have no street polygon.
// Find the first unsupported step. A connected roof is never a way down.
function edgeOfDeck(p,dx,dz,tread){
  for(let d=.13;d<3.36;d+=.17){
    const x=p.x+dx*d,z=p.z+dz*d
    if(tread(x,z))continue
    return {x,z,nx:dx,nz:dz}
  }
}
export function lineTarget({player:p,yaw,pitch,high,homes,asset,clear,legacy}){
  const dx=-sin(yaw),dz=-cos(yaw),hall=homes.inside
  const down=pitch>=.18
  if(high?.museum)return null
  let hit,b,live
  if(high||hall){
    b=hall?.b||high?.building
    if(!b){
      if(!down||!high?.supports)return null
      const edge=edgeOfDeck(p,dx,dz,high.supports)
      return edge&&descend(edge,p,clear)
    }
    live=hall||homes.active?.get(b.id)
    if(high?.balcony)hit=balconyWall(high.balcony,p,dx,dz)
    else{
      const k=hall?.plan.locate?.(p.x,p.z,p.level).level
      const roof=!hall||k==null||k===hall.plan.last
      if(roof&&!down)return null
      hit=castWall(hall?.faces?.get(k)?.section||b,p,dx,dz,true)
      if(hit&&roof&&!hall?.plan.locate)return descend(hit,p,clear)
    }
    if(!hit)return null
  }else{
    if(p.level>2.05)return null
    for(const site of homes.roofs(p.x,p.z,asset)){
      if(site.top<2.7||!site.active())continue
      const contact=castWall(site,p,dx,dz,false)
      if(!contact||hit&&hit.d<contact.d)continue
      hit=contact;b=site
    }
    if(!hit){
      const top=legacy(dx,dz)
      if(!inReach(p,top))return null
      return {...top,up:true,pitched:true,anchor:{x:top.x,y:top.level+.102,z:top.z}}
    }
    live=homes.active.get(b.id)
  }
  return facadeLine({b,live,hit,p,yaw,hall,high,down:!!(down&&(high||hall)&&p.level>2.05),
    roof:()=>ledge(hit,b,p,live,yaw,clear),
    street:()=>descend(hit,p,clear)})
}
