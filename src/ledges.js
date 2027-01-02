// The station keeps its triangle solver. Districts stream separately, so a
// collision box alone is never proof of a floor. Use the same roof planes,
// equipment, balconies and active slab cuts as the walk-in/line systems.
import {castWall} from './play/roof-lines.js'
import {fits,equipment} from './rooms/level-plan.js'
import {balconies} from './rooms/balconies.js'
import {es,xz} from './malmo/places.js'
import {topRing} from './malmo/torso.js'
import {high as towerTop} from './malmo/torso-profile.js'
import {quad,from} from './stockholm/geometry.js'

const {abs,hypot,ceil}=Math
const sole=.295,guardTop=.984+.049/2 // rooms/level-art.js parapet beam
const rectangle=(x,z,w,d,a)=>({ring:quad(x,z,w,d,a),holes:[]})
const at=(q,k)=>({x:q.x+k*q.nx,z:q.z+k*q.nz})
const within=(b,x,z,r)=>abs(x-b.x)<b.w/2+r&&abs(z-b.z)<b.d/2+r
const loose=b=>b.broken||b.taken||b.lifted

function roof(b,live){
  if(!b.roof&&!b.roofY||b.section&&!live?.plan.roof)return
  const shape=b.section?.(b.floors)||b
  const floor=(x,z)=>{
    if(!b.active()||!fits(shape,x,z,sole+.05))return null
    const level=b.roofY?b.roofY(x,z):b.top
    if(level==null||!b.clear(x,z,level,sole)||b.plant?.some(o=>equipment(o,x,z,sole)))return null
    if(!live?.plan.roof)return level
    if(live.panels.hole(live.plan.last,x,z,sole)||live.panels.blocked(x,z,level,sole,1.77)||
      live.plan.locate(x,z,level).zone!=='roof')return null
    return live.live.step(x,z,level,.29)
  }
  return {shape,building:b,floor,rail:live?.plan.roof?guardTop:0,walkIn:!!live?.plan.roof,clear:b.clear}
}

function balcony(b,deck,r=sole){
  return {shape:rectangle(deck.x,deck.z,deck.width,deck.depth,Math.atan2(deck.nx,deck.nz)),
    building:b,balcony:deck,rail:Math.max(1,(deck.railTop??deck.level)-deck.level),
    clear:b.clear,floor:(u,v)=>deck.supports(u,v,r)?deck.level:null}
}

// Turning Torso has two real surfaces: the raised circular walking
// platform and the full rotated roof beneath it. Never extend a generic
// roof using the building's footprint at street level.
function terrace(inner){
  const b=inner.building
  if(!inner.walkIn||b.id!=='malmo:449376')return
  const shape={ring:topRing.map(q=>xz(...q)),holes:[inner.shape.ring]}
  return {shape,building:b,inner,rail:0,clear:b.clear,
    floor:(x,z)=>b.active()&&fits(shape,x,z,sole+.05)&&b.clear(x,z,towerTop,sole)?towerTop:null}
}

// For a shelf or exposed roof without a streamed room, keep the exact
// surface as the walking constraint. Never create a lobby, hook or hatch.
function mounted(site,x,z,level){
  const tread=(u,v,y,reach=.34)=>{
    const h=site.floor(u,v)
    return h!=null&&abs(h-y)<=reach?h:null
  }
  return {x,z,level,tread,platform:true,district:true,mantle:site,building:site.building,
    balcony:site.balcony,supports:(u,v)=>tread(u,v,level,1.3)!=null}
}

// An upright column on the low side and a swept lane above the lip.
// Test the owning shell with its own clearance query so only that one
// wall is omitted. Adjacent walls, props, people and overhangs still count.
function clearLane(low,upper,site,boxes,surface){
  const dx=upper.x-low.x,dz=upper.z-low.z,n=ceil(hypot(dx,dz)/.095)
  const lip=upper.level+site.rail,head=lip+1.9
  if(lip-low.level>3.001||!n||n>18)return false
  const near=boxes.filter(o=>!loose(o)&&o!==site.prop&&!site.building?.proxies?.has(o)&&within(o,low.x,low.z,2.1))
  for(let i=0;i<=n;i++){
    const x=low.x+dx*i/n,z=low.z+dz*i/n,y=i?lip:low.level,r=i?.27:.22
    if(!site.clear(x,z,y,r,head)||surface?.solid(x,z,y,r,false,head-y)||
      near.some(o=>(o.vehicle||o.channel||!o.h||o.h>y+.11)&&within(o,x,z,r)))return false
  }
  return true
}

// Nearby district seats, planters and bins use oriented navigation solids,
// not the station's walking boxes. Ignore just this one during the arc.
function hop(p,ux,uz,o,nav,boxes,surface){
  if(o.h>1.36||!['bench','planter','waste_basket','bicycle_parking','mooring','diabase','timber'].includes(o.kind))return
  const near=boxes.filter(b=>!loose(b)&&b.districtProp!==o&&within(b,p.x,p.z,3.8))
  let crossed=false
  for(let k=.05;k<3.36;k+=.09){
    const x=p.x+ux*k,z=p.z+uz*k
    if(!nav.safe(x,z,p.level,.32,o)||nav.solid(x,z,p.level+o.h+1.9,p.level+.1,.24,o)||
      near.some(b=>within(b,x,z,.32))||surface?.solid(x,z,p.level,.22,false,o.h+1.9))return
    if(nav.solid(x,z,p.level+1.75,p.level+.1,.37)){crossed=true;continue}
    if(crossed)return {x:p.x,z:p.z,dx:k*ux,dz:k*uz,t:0,top:o.h,duration:.5+k*.095}
  }
}

// hallplats.js draws the long shelter's cap beyond the ground collider.
// The short sign-only stop has no roof. Reserve the protruding stop post.
function shelter(o,nav){
  if(o?.kind!=='bus_stop'||!(o.L>=1))return
  const {x,z,a,L}=o,center=from(x,z,a,0,.217)
  const shape={ring:quad(...center,L+.362,1.654,a).map(p=>xz(...p)),holes:[]}
  const [u,v]=xz(...from(x,z,a,L/2-.264,.277))
  const clear=(x,z,y,r,head)=>hypot(x-u,z-v)>.31+r&&nav.safe(x,z,y,r,o)&&!nav.solid(x,z,head,y+.11,r,o)
  return {shape,prop:o,rail:0,clear,floor:(x,z)=>!o.covered&&!o.broken&&fits(shape,x,z,sole)&&
    clear(x,z,2.7045,sole,4.6)?2.7045:null}
}

// A railing only needs a safe trajectory to the cap. A second movement
// checks the far side afresh. Holding the approach through the animation
// must never send a player over a drop. Reversing is always immediate.
function perch(p,edge,site,{high,boxes,surface}){
  const {x,z,level,nx,nz}=edge
  if(!Number.isFinite(level)||level-p.level<=.21||level-p.level>3.001)return
  const lip={...site,rail:0}
  if(!clearLane(p,edge,lip,boxes,surface))return
  const from={x:p.x,z:p.z,level:p.level,high:high||null}
  const support={...lip,balcony:null,floor:(u,v)=>hypot(u-x,v-z)<.11?level:null}
  const mount=mounted(support,x,z,level)
  mount.perch={nx,nz,from,site,armed:false}
  return {x,z,level,high:mount}
}

function transfer(p,q,level,next,site,{boxes,surface}){
  if(level==null||abs(level-p.level)>3.001)return
  const rail=site.walkIn?Math.max(0,site.building.top+guardTop-Math.max(p.level,level)):0
  const target={...q,level,high:next},down=level<p.level
  if(!clearLane(down?target:p,down?p:target,{...site,rail},boxes,surface))return
  return {...target,rail,down,transfer:true}
}

function leavePerch(p,dx,dz,ctx){
  const {high,boxes,surface,street,homes,asset}=ctx
  const rim=high.perch,{from,site,nx,nz}=rim,d=hypot(dx,dz)
  const force=ctx.force??(d?1:0)
  if(force<.16){rim.armed=true;return}
  if(!d)return
  const dir=(dx*nx+dz*nz)/d
  if(dir<-.42&&force>.24){
    if(site.floor&&site.floor(from.x,from.z)==null)return
    if(clearLane(from,p,high.mantle,boxes,surface))return {...from,down:true,back:true}
    return
  }
  if(!rim.armed||dir<.62||force<=.79)return
  const landing=(q,h,next,s=high.mantle)=>transfer(p,q,h,next,s,ctx)
  const adjacent=site.inner||terrace(site)
  const nearby=adjacent?[adjacent]:homes.roofs(p.x,p.z,asset)
    .filter(b=>b.id!==site.building?.id&&b.active())
    .map(b=>roof(b,homes.active.get(b.id))).filter(Boolean)
  for(const k of [.52,.68,.86,1.05,1.25,1.47]){
    const q={x:p.x+k*nx,z:p.z+k*nz}
    for(const s of nearby){
      const h=s.floor(q.x,q.z)
      if(h==null)continue
      const target=landing(q,h,s.walkIn?null:mounted(s,q.x,q.z,h),s)
      if(target)return target
    }
    if(from.high?.railEdge){
      const h=from.high.tread(q.x,q.z,p.level,3)
      const target=landing(q,h,from.high)
      if(target)return target
    }else if(from.high&&!from.high.district&&surface){
      const h=surface.roofAt(q.x,q.z,p.level+3)
      if(h>1.7&&surface.room(q.x,q.z,h+.055)){
        const target=landing(q,h+.055,from.high)
        if(target)return target
      }
    }
  }
  if(adjacent)return
  for(const k of [.55,.74,.96]){
    const q={x:p.x+k*nx,z:p.z+k*nz},level=street(q.x,q.z,p.level)
    if(level==null||ctx.nav?.solid(q.x,q.z,p.level+1.77,level+.13,.27))continue
    if(p.level-level<=3.001)return landing(q,level,null)
    // Clear the edge horizontally before the normal vertical fall.
    // The street query validates the entire drop, including overhangs.
    const target=landing(q,p.level,null)
    if(target)return {...target,fall:true}
  }
}

// The ordinary safe vault and the bridge dive have first refusal. A
// blocked exit can still leave a real, reachable cap to balance on.
function fence(p,ux,uz,d,ctx,boxes=ctx.boxes){
  for(const b of boxes){
    if(!(b.rail||b.kind==='fence'||b.kind==='railing')||loose(b)||!within(b,p.x,p.z,d+.48))continue
    const level=b.rail&&!b.stockProp&&b.h===1.02 ? .977 : b.h
    if(!level||level-p.level>3.001)continue
    const shape=b.railShape||(b.stockProp?rectangle(b.x,b.z,hypot(b.w,b.d),.12,b.faceYaw):rectangle(b.x,b.z,b.w,b.d,0))
    const edge=castWall(shape,p,ux,uz,false)
    if(!edge||edge.d>d+.42||ux*edge.nx+uz*edge.nz>-.62)continue
    const depth=abs((b.x-edge.x)*edge.nx+(b.z-edge.z)*edge.nz)
    if(depth>.31)continue
    const target=perch(p,{...at(edge,-depth),nx:-edge.nx,nz:-edge.nz,level},
      {prop:b,clear:(x,z,y,r,head)=>(!b.railClear||b.railClear(x,z,y,r,head))&&
        !ctx.nav?.solid(x,z,head,y+.12,r,b.railBlock?b:b.districtProp)},ctx)
    if(target)return target
  }
}

export function runningLedge(p,dx,dz,ctx){
  const {homes,high,asset,boxes,nav,surface,street,blocked}=ctx
  if(high?.perch)return leavePerch(p,dx,dz,ctx)
  const d=hypot(dx,dz)
  if(!d)return
  const ux=dx/d,uz=dz/d,room=homes.inside
  if(ctx.fenceOnly){
    const hit=fence(p,ux,uz,d,ctx)||ctx.fences?.size&&fence(p,ux,uz,d,ctx,ctx.fences)
    if(hit)return hit
    const item=nav?.test(...es(p.x+dx,p.z+dz),p.level+1.77,p.level+.08,.45)
    if(item?.prop?.kind==='fence'){
      const {prop:q}=item,[x,z]=xz(q.x,q.z)
      return fence(p,ux,uz,d,ctx,[{x,z,w:q.w,d:q.w,h:q.h,rail:true,districtProp:q,
        railShape:{ring:item.poly[0].map(a=>xz(...a)),holes:[]}}])
    }
    return
  }
  if(room&&room.plan.locate(p.x,p.z,p.level).zone!=='roof')return
  const hooked=high?.building&&!high.balcony&&high.tread&&high.returnLine
  const base=high?.mantle||room&&roof(room.b,room)||high?.balcony&&balcony(high.building,high.balcony,.23)||hooked&&{
    shape:high.building,building:high.building,resume:high,rail:0,clear:high.building.clear,
    floor:(u,v)=>high.tread(u,v,p.level,.4)}
  if(room?.b.route&&base&&p.level>=room.b.top-.21){
    const rim=room.b.route.railEdge(p,ux,uz,d+.54)
    if(rim)return perch(p,rim,{...base,rail:0},ctx)
    if(room.b.route.tread(p.x+dx,p.z+dz,p.level,.29,false)!=null)return
  }
  if((room||high)&&!base){
    const rim=high?.railEdge?.(p,ux,uz,d+.54)||!high?.district&&surface?.rail?.(p,ux,uz,d+.54)
    if(rim)return perch(p,rim,{rail:0,clear:()=>true},ctx)
    return
  }
  const x=p.x+dx,z=p.z+dz
  if(base&&base.floor(x,z)!=null)return
  if(base?.inner){
    const hit=castWall(base.inner.shape,p,ux,uz,false)
    if(hit&&hit.d<=d+.55&&hit.nx*ux+hit.nz*uz<-.55)
      return perch(p,{...hit,nx:-hit.nx,nz:-hit.nz,level:base.building.top+guardTop},base,ctx)
    return
  }
  let best
  function offer(site){
    if(!site)return
    const hit=castWall(site.shape,p,ux,uz,false)
    if(!hit||hit.d>d+.55||hit.d>=best?.hit.d||hit.nx*ux+hit.nz*uz>-.62)return
    best={site,hit}
  }
  if(!base){
    const probe=k=>nav?.test(...es(x+ux*k,z+uz*k),p.level+1.77,p.level+.09,.38)
    const near=probe(0),prop=near?.prop
    if(prop){
      const arc=hop(p,ux,uz,prop,nav,boxes,surface)
      if(arc)return {arc}
    }
    offer(shelter(prop||probe(.54)?.prop,nav))
    // Balconies project out in front of the solid at street height.
    // Only query the building index near a real wall or raised landing.
    if(!best&&!near?.house&&!probe(1.3)?.house&&!blocked(x,z))return
  }
  const host=base?.building
  if(host?.roof&&!base.unit)for(const unit of host.plant||[]){
    if(!unit.h||unit.h>3||!equipment(unit,x,z,.42))continue
    const shape=rectangle(unit.x,unit.z,unit.w,unit.d,unit.angle),h=host.top+unit.h
    offer({shape,unit,building:host,under:base,rail:0,clear:host.clear,
      floor:(u,v)=>host.active()&&fits(shape,u,v,sole)&&fits(host,u,v,sole)&&
        host.clear(u,v,h,sole)?h:null})
  }
  for(const b of homes.roofs(p.x,p.z,asset)){
    if(b===host||b.id===host?.id||!b.active())continue
    if(b.top<=p.level+3.001)offer(roof(b,homes.active.get(b.id)))
    for(const deck of balconies(b)){
      if(deck.level<=p.level+.21||deck.level+1-p.level>3.001)continue
      offer(balcony(b,deck))
    }
  }
  if(best){
    const {site,hit}=best
    for(const inset of [.45,.36,.56]){
      const q=at(hit,-inset),level=site.floor(q.x,q.z)
      if(level==null)continue
      if(base&&!site.unit&&!site.balcony){
        // Never skip the near guard, even when the adjoining roof is
        // within direct reach. Let the player pause and choose first.
        if(base.rail||base.unit)break
        const next=transfer(p,q,level,site.walkIn?null:mounted(site,q.x,q.z,level),site,ctx)
        if(next)return next
        continue
      }
      if(level-p.level<=.21||!clearLane(p,{...q,level},site,boxes,surface))continue
      return {...q,level,rail:site.rail,high:site.walkIn?null:mounted(site,q.x,q.z,level)}
    }
  }
  if(!base)return
  const hit=castWall(base.shape,p,ux,uz,true)
  if(!hit)return
  // At an oblique approach the shoulder reaches the rail before the
  // centre ray. Use perpendicular reach and retain a short arm span.
  const toward=hit.nx*ux+hit.nz*uz
  if(toward<.45||hit.d>1.02+d||hit.d*toward>d+.55)return
  const deck=base.balcony
  if(deck&&hit.nx*deck.nx+hit.nz*deck.nz<-.5)return
  const q=at(hit,.52),under=base.under
  const level=under?under.floor(q.x,q.z):street(q.x,q.z,p.level+base.rail)
  if(level!=null&&p.level-level>.21&&clearLane({...q,level},p,base,boxes,surface))
    return {...q,level,down:true,rail:base.rail,high:under&&!under.walkIn?under.resume||mounted(under,q.x,q.z,level):null}
  if(base.rail){
    if(deck&&!deck.supports(p.x,p.z,.23))return
    const level=deck?(deck.railTop??deck.level+.96):base.building.top+guardTop
    const offset=deck?(hit.nx*deck.nx+hit.nz*deck.nz>.5?deck.frontOffset:deck.sideOffset):0
    return perch(p,{...hit,...at(hit,offset??.046),level},base,ctx)
  }
}
