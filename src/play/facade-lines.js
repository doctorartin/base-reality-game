// Resolve the next usable ledge on the face being looked at. A broken
// bay is only a candidate. Its cut must pass a whole person, and we must
// have something to step onto behind it (a blast often removes the sill).
import {fitsGap} from '../rooms/fracture.js'
import {balconies} from '../rooms/balconies.js'
import {inReach,lineReach} from './line-range.js'

const {abs,max}=Math
const depth=(a,b)=>(a.x-b.x)*b.nx+(a.z-b.z)*b.nz
const across=(a,b)=>(a.x-b.x)*b.nz-(a.z-b.z)*b.nx
const point=(p,d,level)=>({x:p.x+d*p.nx,z:p.z+d*p.nz,level})
const plane=(p,u)=>({x:p.x+u*p.nz,z:p.z-u*p.nx,nx:p.nx,nz:p.nz})
const anchor=(p,y)=>({x:p.x,z:p.z,y})
// The cable ends on a surviving edge, not in the air in the centre
// of the hole. Prefer the head of the opening, then either jamb.
function grip(p,lip,feet){
  const y=feet+1.53
  for(const [du,dv] of [[0,1],[1,.55],[-1,.55],[1,0],[-1,0]]){
    for(let d=.12;d<3.6;d+=.08){
      const edge=plane(lip,du*d),v=y+dv*d
      if(v>p.bottom+p.height-.018)break
      if(!fitsGap(p,edge.x,v,edge.z))return anchor(point(edge,.035),v)
    }
  }
  return anchor(lip,p.bottom+p.height)
}
function walkable(a,k,{x,z,level}){
  return a.b.active()&&a.plan.locate(x,z,level).zone==='hall'&&
    !a.panels.hole(k,x,z,.3)&&!a.panels.blocked(x,z,level,.31,1.77)&&
    a.b.clear(x,z,level,.31)&&a.within(x,z,level)&&
    a.live.step(x,z,level,.31)!=null
}
function aperture(a,hit,k,from){
  const level=a.plan.floor(k)
  const candidates=[]
  for(const p of a.panels.list){
    if(!p.exterior||p.storey!==k||!p.broken||p.locked||p.backed||!p.gaps?.length||
      p.nx*hit.nx+p.nz*hit.nz<.92||abs(depth(hit,p))>.68)continue
    const u=across(hit,p)
    for(const scar of p.scars||[]){
      const center=scar.u??((scar.limits?.l+scar.limits?.r)*.5||0)
      if(abs(u-center)>4.4)continue
      // Only a little horizontal assistance. Never slide the player
      // through an intact neighbouring window to reach a distant hole.
      for(const s of [u,center,center-.42,center+.42,center-.85,center+.85]){
        if(abs(s-u)>(from?.32:2.25))continue
        const lip=plane(p,s)
        for(const y of [0,.16,.34,.52,.7,.88,1.06,1.2]){
          if(y+1.79>a.plan.h||!fitsGap(p,lip.x,level+y,lip.z,.315,1.77))continue
          candidates.push({lip,p,y,score:abs(s-u)+y*.33})
          break
        }
      }
    }
  }
  candidates.sort((v,w)=>v.score-w.score)
  if(candidates.length&&!a.faces.has(k))a.load(k)
  for(const {lip,p,y} of candidates){
    // Crossing a missing strip of slab while suspended is fine. The
    // release point must be on the intact part, away from debris.
    for(const d of from?[max(.45,-depth(from,lip))]:[1.13,1.48,1.87,2.27,.79]){
      const foot=from?{x:from.x,z:from.z,level}:point(lip,-d,level)
      if(!walkable(a,k,foot))continue
      let clear=true
      for(let f=.3;f<d;f+=.19){
        const {x,z}=point(lip,-f,level)
        if(a.panels.blocked(x,z,level+y+.04,.29,1.73)||!a.b.clear(x,z,level+y,.25)){clear=false;break}
      }
      if(!clear)continue
      const valid=()=>walkable(a,k,foot)&&fitsGap(p,lip.x,level+y,lip.z,.315,1.77)
      const cross=level+y+.024
      return {lip,cross,foot,valid,inner:{x:foot.x,z:foot.z,level:cross},anchor:grip(p,lip,cross)}
    }
  }
}

export function balconyWall(deck,p,dx,dz){
  if(abs(dx*deck.nx+dz*deck.nz)<.35||!deck.supports(p.x,p.z,.18))return null
  return {...point(deck,-deck.depth/2,0),nx:deck.nx,nz:deck.nz,d:deck.depth/2}
}

// A leg starts where the player is standing. The outward approach from
// a breach is distinct from a street approach and requires a real exit.
export function facadeLine({b,live,hit,p,yaw,down,hall,high,roof,street}){
  const decks=balconies(b).filter(q=>q.nx*hit.nx+q.nz*hit.nz>.94&&abs(depth(q,hit))<2.8&&
    abs(across(q,hit))<=q.width/2+.92)
  const out=max(.84,...decks.map(q=>depth(q,hit)+q.depth/2+.64))
  const outer=(lip,level)=>point(lip,out-depth(lip,hit),level)
  const via=[]
  let exit
  if(high?.balcony){
    const deck=high.balcony
    via.push(point(deck,0,p.level+1.22),outer(deck,p.level+1.22))
  }else if(hall){
    const here=hall.plan.locate(p.x,p.z,p.level)
    if(here.zone!=='roof'){
      if(here.zone!=='hall'||hit.d>3.1)return null
      exit=aperture(hall,hit,here.level,p)
      if(!exit)return null
      via.push(exit.inner,outer(exit.lip,exit.cross))
    }else if(!down)return null
  }
  // Prefer the next floor in order, even if a roof is also in range.
  // Stop after this face. A target hidden behind it is never eligible.
  const options=[]
  const eligible=level=>(level-p.level)*(down?-1:1)>1.65&&abs(level-p.level)<=lineReach
  for(const deck of decks)if(eligible(deck.level))options.push({deck,level:deck.level})
  const levels=new Set()
  for(const q of live?.panels.list||[]){
    if(!q.exterior||!q.broken||!q.storey||q.storey>=live.b.floors||levels.has(q.storey))continue
    const level=live.plan.floor(q.storey)
    if(eligible(level)){levels.add(q.storey);options.push({k:q.storey,level})}
  }
  options.sort((a,b)=>abs(a.level-p.level)-abs(b.level-p.level))
  const topAnchor=down&&(exit?.anchor||(high?.balcony&&anchor(high.balcony,p.level+.95)))
  const common={building:b,yaw,up:!down,down,exitValid:exit?.valid}
  for(const {deck,k,level} of options){
    if(deck){
      const {x,z}=deck
      const valid=()=>deck.supports(x,z)
      if(!valid())continue
      const cross=level+1.22,lip=outer(deck,cross)
      const tread=(u,v,y,reach=.34)=>abs(y-level)<=reach&&deck.supports(u,v,.23)?level:null
      const target={...common,x,z,level,balcony:deck,platform:true,district:true,pitched:true,
        tread,supports:deck.supports,valid,lip,via:[...via,lip,{x,z,level:cross}],
        anchor:topAnchor||anchor(point(deck,deck.depth/2),level+.97)}
      if(inReach(p,target))return target
    }else{
      const gap=aperture(live,hit,k)
      if(!gap)continue
      const lip=outer(gap.lip,gap.cross)
      const target={...common,...gap.foot,lip,walkIn:b.id,opening:k,valid:gap.valid,
        via:[...via,lip,gap.inner],anchor:topAnchor||gap.anchor}
      if(inReach(p,target))return target
    }
  }
  const last=down?street():roof()
  if(!last||!inReach(p,last))return null
  if(via.length||decks.length){
    const outerLip=outer(hit,down?last.level+.15:last.level+.48)
    if(down&&!via.length)via.push(outer(hit,p.level+.38))
    via.push(outerLip)
    if(!down)via.push({x:last.x,z:last.z,level:last.level+.48})
    last.via=via
    last.exitValid=exit?.valid
    if(topAnchor)last.anchor=topAnchor
  }
  return last
}
