// Contacts are expressed in the same x/z space as player, meshes and doors.
// Only approved apertures interrupt the polygon collision. Footprint holes
// are outside, even when the map draws one large building around a court.
import {inside,along} from '../stockholm/streets.js'
import {throughPane} from './surfaces.js'
import {fits} from './level-plan.js'
const {abs,min,max,round,hypot}=Math

export function contains(s,x,z){
  return inside(s.ring,x,z)&&!s.holes?.some(r=>inside(r,x,z))
}
export function edges(s){
  const out=[]
  for(const [loop,r] of [s.ring,...s.holes||[]].entries()){
    let area=0
    for(let i=0,j=r.length-1;i<r.length;j=i++)area+=r[j][0]*r[i][1]-r[i][0]*r[j][1]
    const sign=(area<0?-1:1)*(loop?-1:1)
    for(let i=0;i<r.length;i++){
      const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],w=hypot(dx,dz)
      if(w<.001)continue
      out.push({a,b,w,dx:dx/w,dz:dz/w,nx:dz/w*sign,nz:-dx/w*sign,key:loop+'.'+i,
        lo:min(a[0],b[0]),hi:max(a[0],b[0]),t:min(a[1],b[1]),d:max(a[1],b[1]),loop})
    }
  }
  return out
}
export function distance2(edge,x,z){
  return along(x,z,edge.a,edge.b)
}
// A painted door can stand proud of its supporting face. Keep its ID,
// street anchor and user content. Project only the virtual hinge and cut.
export function project(list,d,reach=.76){
  let best,score=Infinity
  for(const e of list){
    const dot=e.nx*d.nx+e.nz*d.nz
    if(dot<.86)continue
    const u=(d.x-e.a[0])*e.dx+(d.z-e.a[1])*e.dz
    if(u<.5||u>e.w-.5)continue
    const depth=(d.x-e.a[0])*e.nx+(d.z-e.a[1])*e.nz
    if(abs(depth)>reach||abs(depth)+(1-dot)*.4>=score)continue
    score=abs(depth)+(1-dot)*.4
    best={...d,edge:e.key,anchor:d,u,x:e.a[0]+u*e.dx,z:e.a[1]+u*e.dz,
      width:min((min(u,e.w-u)-.015)*2,max(1.19,min(2.46,d.width+.19))),
      nx:e.nx,nz:e.nz,cutDepth:max(.76,abs(depth)+.35,d.cutDepth||0)}
  }
  return best
}

export function assignPortals(b,reserved){
  const s=b.section?.(0)||b,lines=edges(s)
  const protectedDoors=[],closed=[],openings=[]
  for(const d of [...b.authored||[],...b.doors]){
    const p=project(lines,d,d.reach??b.recess)
    if(!p)continue
    if(reserved(d.slot)||b.authored?.includes(d)){
      if(!protectedDoors.some(o=>o.edge===p.edge&&abs(o.u-p.u)<.14))protectedDoors.push(p)
    }else openings.push(p)
  }
  // Paired glazed leaves often have separate surveyed IDs. Their padded
  // cuts overlap, even when both leaves fit. Trim only the extra margin.
  for(const a of openings)for(const b of openings){
    if(a.edge!==b.edge||a.u>=b.u)continue
    const width=b.u-a.u-.056
    if(width>=max(.96,a.anchor.width,b.anchor.width)){
      a.width=min(a.width,width)
      b.width=min(b.width,width)
    }
  }
  // Prefer one real, safely reachable portal over two overlapping cuts.
  const keep=[...protectedDoors]
  const doors=[]
  for(const p of openings){
    const same=keep.find(o=>hypot(o.x-p.x,o.z-p.z)<(o.width+p.width)*.5+.05)
    if(same){
      if(same.edge===p.edge&&abs(same.u-p.u)<.14&&same.slot!==p.slot)(same.aliases??=[]).push(p.slot)
      continue
    }
    keep.push(p)
    if(p.width<.96||p.height<1.8||p.sill>b.base+.46||!p.slot||
      !fits(s,p.x-p.nx*.81,p.z-p.nz*.81,.43)||!b.accessible(p)){
      closed.push(p)
      continue
    }
    doors.push(p)
  }
  return {...b,doors,authored:protectedDoors,closed,lines}
}

// A blocked rear approach need not invalidate a usable street entrance.
// Called only after the complete layout failed. Keep the discarded slots on
// the previous route, never punch an unproven doorway into the new shell.
export function planWithDoors(b,floorPlan){
  const all=b.doors
  if(!all.length)return {b,plan:null}
  const trySet=doors=>{
    const alt={...b,doors,closed:[...b.closed||[],...all.filter(d=>!doors.includes(d))]}
    const plan=floorPlan(alt)
    if(plan)return {b:alt,plan}
  }
  if(all.length>1){
    const ordered=all.slice().sort((a,b)=>a.slot<b.slot?-1:a.slot>b.slot?1:0)
    // Keep retries bounded even on very large malls with dozens of bays.
    for(const skip of ordered.slice(0,3)){
      const answer=trySet(ordered.filter(d=>d!==skip))
      if(answer)return answer
    }
    if(all.length>2)for(const d of [ordered[0],ordered.at(-1)]){
      const answer=trySet([d])
      if(answer)return answer
    }
  }
  return trySet([])||{b,plan:null}
}

export function facade(b,plan,k,panels,section){
  const y=plan.floor(k),h=plan.h,parts=[],portals=[]
  const list=k===0?b.lines:edges(section)
  if(k===b.floors)return {list,parts,portals}
  // Preserve the city surface until a local edit. Supply a modest number
  // of real window bays, grouped by floor, for views in both directions.
  const total=list.reduce((sum,e)=>sum+e.w,0)
  const cadence=max(2,round(total/27))
  let count=0,glazed=0
  for(const e of list){
    const id='face.'+k+'.'+e.key+'.'
    const cuts=k?[]:[...b.doors,...b.authored,...b.closed||[]].filter(p=>p.edge===e.key).sort((a,b)=>a.u-b.u)
    const common={exterior:true,nx:e.nx,nz:e.nz,bottom:y,height:h-.07,material:b.kind}
    const row=e.loop===0&&b.windowRow?.(Number(e.key.split('.')[1]),k)
    const {deformation,thickness}=b.construction||{}
    function add(spec){
      const p=panels.add({...common,...spec,edge:e.key})
      parts.push(p)
      portals.push(p)
      return p
    }
    function bays(left,right){
      const span=right-left
      if(span<.009)return
      // The façade renderer, street checker and room-side lining share
      // the submitted window centres, in the original ring's winding.
      if(row){
        const panes=row.panes.filter(q=>q.u-q.w*.5>=left-.001&&q.u+q.w*.5<=right+.001)
        let start=left
        const side=e.dx*e.nz-e.dz*e.nx
        for(let i=0;i<max(1,panes.length);i++){
          const q=panes[i],end=panes[i+1]?(q.u+panes[i+1].u)/2:right
          const u=(start+end)/2,x=e.a[0]+e.dx*u,z=e.a[1]+e.dz*u
          const locked=!b.clear(x+e.nx*.6,z+e.nz*.6,y,.29)
          const pane=q&&!locked?{u:(q.u-u)*side,w:q.w,h:q.h,sill:q.sill}:null
          add({id:id+count++,kind:pane?'window':'wall',x,z,width:end-start,locked,
            pane,measured:!!pane,thickness,deformation})
          start=end
        }
        return
      }
      const n=max(1,round(span/2.46)),w=span/n
      for(let j=0;j<n;j++){
        const u=left+w*(j+.5),x=e.a[0]+e.dx*u,z=e.a[1]+e.dz*u
        // No apertures into party walls or outside the playable envelope.
        const eligible=w>.08&&b.clear(x+e.nx*.6,z+e.nz*.6,y,.29)
        const window=eligible&&w>=1.14&&h>2.46&&glazed<8&&(count%cadence===1||n>=4&&j===n-2&&glazed<3)
        if(window)glazed++
        add({id:id+count++,kind:window?'window':'wall',x,z,width:w,locked:!eligible,thickness,deformation})
      }
    }
    let left=0
    for(const d of cuts){
      bays(left,d.u-d.width/2)
      const height=min(h-.16,max(2.09,d.height))
      const authored=!b.doors.includes(d)
      if(!authored){
        const p=add({id:'door.'+d.slot,kind:'door',slot:d.slot,x:d.x,z:d.z,
          height,width:d.width,synthetic:!!d.synthetic,cutDepth:d.cutDepth})
        p.anchor=d.anchor
      }
      if(authored||h-height>.09)add({id:'lintel.'+d.slot,kind:'wall',x:d.x,z:d.z,width:d.width,
        bottom:y+(authored?0:height),height:authored?h-.07:h-height-.07,locked:true})
      left=max(left,d.u+d.width/2)
    }
    bays(left,e.w)
  }
  return {list,parts,portals}
}

export function passage(floor,x,z,y,r,height){
  // Test corners against *each* touching face, even behind an open door.
  for(const e of floor.list){
    if(x<e.lo-r||x>e.hi+r||z<e.t-r||z>e.d+r||distance2(e,x,z)>r*r)continue
    // Only the chord of a round actor actually touching this façade
    // needs to fit the break. Requiring its full width before it reaches
    // the wall catches diagonal approaches on empty air beside the lip.
    const normal=(x-e.a[0])*e.nx+(z-e.a[1])*e.nz
    const chord=Math.sqrt(max(0,r*r-normal*normal))
    if(!floor.portals.some(p=>p.edge===e.key&&(throughPane(p,x,y,z,p.gaps?chord:r,height)||!p.gaps&&p.open&&
      y>=p.bottom-.19&&y+height<=p.bottom+p.height+.025&&
      abs((x-p.x)*p.nz-(z-p.z)*p.nx)+r<=p.width*.5-.035)))return false
  }
  return true
}
