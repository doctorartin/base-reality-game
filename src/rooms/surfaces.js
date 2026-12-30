// Native panels are session objects. Only compact changes survive a floor
// or neighbourhood unload. Never edit the building descriptor or package.
import * as T from 'three'
import {openings} from './surface-cuts.js'
import {fragments} from './fragments.js'
import {slabBreak,throughSlab,plate} from './slab-breaks.js'
import {profile,loops,paneLoop,shapeCut,dent,connectGaps,fitsGap} from './fracture.js'
import {palette,clear,pane,hang,unhang,doorBack,drawPanels} from './surface-art.js'

const {abs,min,max,sin,cos,PI}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
function overlap(x,z,r,u,v,nx,nz,w,d){
  const a=x-u,b=z-v
  const dx=max(0,abs(a*nz-b*nx)-w*.5),dz=max(0,abs(a*nx+b*nz)-d*.5)
  return dx*dx+dz*dz<=r*r
}
function pose(p){
  const rot=p.turn*p.turn*(3-2*p.turn)*PI*.5*p.swing
  for(const a of p.leaves){
    a.angle=p.angle+a.side*rot
    a.nx=sin(a.angle);a.nz=cos(a.angle)
    a.u=a.x+a.nz*a.w*.5*a.side;a.v=a.z-a.nx*a.w*.5*a.side
    if(a.group)a.group.rotation.y=a.angle
  }
  p.open=p.broken||p.turn===1
}
function doorContact(p,x,z,r){
  return p.leaves.some(a=>overlap(x,z,r,a.u,a.v,a.nx,a.nz,a.w-.017,.086))
}
function occupied(p,actor,people){
  const touching=a=>a&&(a.level??0)<p.bottom+p.height&&(a.level??0)+1.8>p.bottom&&doorContact(p,a.x,a.z,.323)
  if(touching(actor))return true
  return people?.some(a=>a.g?.visible&&Math.abs(a.x-p.x)<3&&Math.abs(a.z-p.z)<3&&touching(a))
}
function blocked(p,x,z,y,r,h,stepOver){
  const q=p.rubble
  if(q&&!(stepOver&&q.y+q.h<=y+.226)&&y<q.y+q.h&&y+h>q.y&&(x-q.x)**2+(z-q.z)**2<(r+q.r)**2)return true
  if(y>=p.bottom+p.height||y+h<=p.bottom)return false
  if(p.kind==='door')return !p.broken&&doorContact(p,x,z,r)
  // The world owns the exterior ring. The same p.open passages feed its
  // player, sight and NPC queries. Do not layer another solid wall over it.
  if(p.exterior||!p.gaps&&p.open)return false
  if(p.gaps&&fitsGap(p,x,y,z,r,h))return false
  if(p.broken&&p.pane&&y>=p.bottom+p.pane.sill&&y+h<=p.bottom+p.pane.sill+p.pane.h&&
    abs((x-p.x)*p.nz-(z-p.z)*p.nx)+r<p.pane.w*.5)return false
  return overlap(x,z,r,p.x,p.z,p.nx,p.nz,p.width,p.depth)
}
function pile(p){
  // Keep the crossing clear even on a narrow single leaf. The same pile
  // coordinates drive rendering and the solid query after a stream reload.
  const bounds=p.fracture?.limits
  const u=bounds?p.pileSide<0?bounds.l+.082:bounds.r-.082:p.pileSide*max(.76,p.width*.5-.028)
  const v=p.exterior&&(p.ground||p.backed)?.41:-.43
  return {x:p.x+p.nz*u+p.nx*v,z:p.z-p.nx*u+p.nz*v,y:p.floor,r:.152,h:.219}
}
export function throughPane(p,x,y,z,r=0,h=0){
  if(p.backed)return false
  if(p.gaps)return fitsGap(p,x,y,z,r,h)
  if(!p.broken||p.kind!=='window')return false
  const {sill,w,h:height,u=0}=p.pane
  return y>=p.bottom+sill&&y+h<=p.bottom+sill+height&&abs((x-p.x)*p.nz-(z-p.z)*p.nx-u)+r<w*.5
}
function aperture(p){
  const window=p.kind==='window',w=window?p.pane.w:p.width
  const low=p.bottom+(window?p.pane.sill:.028),high=p.bottom+(window?p.pane.sill+p.pane.h:p.height)
  // Keep the face of an adjoining wall when a strip ends exactly at a
  // corner. The small inset lies within the rim or window seal.
  const offset=window?p.pane.u||0:0
  const cut={x:p.x+p.nz*offset,z:p.z-p.nx*offset,y:(low+high)*.5,w:max(.002,w-.009),h:high-low,d:2*(p.cutDepth||.8),angle:p.angle,foot:p.bottom}
  return cut
}

export function surfaces(scene,observeDamage){
  const state=new Map(),plates=new Map(),mounted=new Set(),shells=openings(scene)
  const materials=palette(),fx=fragments(scene)
  function mount(b,group,people){
    const list=[],breaches=[],moving=new Set(),solids=new Set(),root=new T.Group()
    root.name='Rooms · surfaces'
    group.add(root)
    const release=b.shell&&shells.include(b.shell)
    const step=(b.top-b.base)/b.floors
    let dirty=true,cutsDirty=true,windows=false,upper=0,roof=[],player
    const slabs=plates.get(b.id)||[],draws=new Map()
    let extras=null
    // Refresh only the floors exposed by recent hits, never every storey
    // of a tower. A returning floor recovers the same session-local cuts.
    function viewLevels(){
      if(extras)return extras
      const keep=k=>{
        if(k>=1&&k<b.floors&&extras.length<3&&!extras.includes(k))extras.push(k)
      }
      extras=[]
      for(let i=slabs.length-1;i>=0&&extras.length<3;i--){
        keep(slabs[i].level-1);keep(slabs[i].level)
      }
      if(extras.length<3)for(const e of [...state.get(b.id)?.values()||[]].reverse())
        if(e.spec&&e.damage===1)keep(e.facade)
      return extras
    }
    function track(faces){
      for(const {mesh,k,fixture} of faces||[]){
        mesh.userData.roomSlab={id:b.id,k,fixture}
        if(!k||draws.has(mesh))continue
        draws.set(mesh,shells.include(mesh,'slab'))
      }
    }
    function untrack(faces){
      for(const {mesh} of faces||[]){
        draws.get(mesh)?.()
        draws.delete(mesh)
      }
    }
    function breakSlab(k,point,r,source,quiet=false){
      const cut=slabBreak(b,k,point,r,source)
      if(!cut)return
      if(b.plates?.some(h=>abs(h-cut.y)<.22))cut.volume.native=true
      if(throughSlab(slabs,k,point.x,point.z,r*.82))return
      // Coalesce small marks instead of replacing existing traversable holes.
      if(slabs.length>=40){
        const index=slabs.findIndex(h=>h.radius<.42)
        if(index<0)return
        slabs.splice(index,1)
      }
      slabs.push(cut);plates.set(b.id,slabs);cutsDirty=true;extras=null
      if(!quiet)fx.burst(api,{x:cut.x,z:cut.z,nx:0,nz:1,bottom:cut.top,
        u:0,v:0,kind:'wall',broken:true,slab:true,
        fracture:{rim:cut.volume.outline,front:0,u:0,v:0}},1,source,plate(b,k-1))
      if(!quiet&&!b.asset)observeDamage?.('slab',source,true)
      return cut
    }
    function remember(p){
      extras=null
      let edits=state.get(b.id)
      if(!edits)state.set(b.id,edits=new Map())
      if(!p.damage&&!p.opening)edits.delete(p.id)
      else edits.set(p.id,{damage:p.damage,opening:p.opening,swing:p.swing,u:p.u,v:p.v,pileSide:p.pileSide,facade:p.exterior&&p.storey||0,
        skin:p.skin,scars:p.scars,chips:p.chips,extra:p.extra,spec:p.exterior&&p.damage?p.spec:null})
      if(!edits.size)state.delete(b.id)
    }
    function leaves(p){
      unhang(p)
      if(!p.broken&&(p.synthetic||!p.exterior||p.opening||p.turn||p.damage))hang(p,group,materials)
      doorBack(p)
    }
    // A printed street pane can differ from a generated bay. Keep the
    // observed material and aperture with the edit across LOD / floor swaps.
    function dress(p,skin){
      p.skin=skin
      p.kind=skin?.kind||p.spec.kind
      p.pane=p.kind==='window'?skin?.pane||p.spec.pane||pane(p):null
      if(p.exterior)p.cut=aperture(p)
    }
    function restore(p){
      const edit=state.get(b.id)?.get(p.id)
      dress(p,edit?.skin)
      p.damage=edit?.damage||0
      p.opening=!!edit?.opening
      p.broken=p.damage>=1
      p.u=edit?.u||0;p.v=edit?.v??p.height*.5
      p.pileSide=edit?.pileSide||1
      p.scars=edit?.scars;p.chips=edit?.chips;p.extra=edit?.extra||0;sync(p)
      p.rubble=p.broken?pile(p):null
      if(!p.exterior||p.kind==='door'||p.rubble)solids.add(p)
      p.open=p.broken&&!p.backed&&(p.kind!=='window'||!!p.scars?.some(s=>!s.glass))
      if(p.kind==='door'){
        p.turn=p.opening?1:0;p.swing=edit?.swing||1
        pose(p);leaves(p)
      }
      if(p.open&&p.exterior&&p.kind==='door')windows=true
    }
    function add(spec){
      const p={...spec,spec,depth:spec.depth||.135,angle:Math.atan2(spec.nx,spec.nz)}
      p.storey=step>0?Math.floor((p.bottom-b.base+.05)/step):0
      p.floor=spec.pileY??(step>0?b.base+p.storey*step:p.bottom)
      p.ground=p.backed?p.bottom<1.6:p.storey===0
      p.lintel??=p.bottom>p.floor+.51
      if(p.kind==='door'){
        const n=p.width>1.55?2:1
        p.leaves=Array.from({length:n},(_,i)=>{
          const side=i?-1:1,k=side*p.width*.5
          return {side,w:p.width/n,x:p.x-p.nz*k,z:p.z+p.nx*k}
        })
      }
      restore(p)
      list.push(p);dirty=true
      return p
    }
    function remove(p){
      const i=list.indexOf(p)
      if(i<0)return
      unhang(p);p.backing=null;moving.delete(p);solids.delete(p)
      list.splice(i,1)
      dirty=true
    }
    function toggle(p,actor=player){
      if(p.kind!=='door'||p.locked||p.broken||!list.includes(p))return false
      if(p.opening&&actor&&overlap(actor.x,actor.z,.34,p.x,p.z,p.nx,p.nz,p.width,.12))return false
      if(p.opening){
        // Predict the return swing for a useful hint. Test again on each
        // animation frame in case someone walks into the moving leaf.
        const turn=p.turn
        for(let i=1;i<=8;i++){
          p.turn=turn*(1-i/8);pose(p)
          if(occupied(p,actor,people)){p.turn=turn;pose(p);return false}
        }
        p.turn=turn;pose(p)
      }
      if(p.turn===0)p.swing=actor&&(actor.x-p.x)*p.nx+(actor.z-p.z)*p.nz<0?-1:1
      p.opening=!p.opening
      if(!p.leaves[0].group)leaves(p)
      if(p.exterior&&!windows){windows=true;dirty=true}
      moving.add(p);remember(p);cutsDirty=true
      return true
    }
    // Each contact keeps its own outline. A later shot can still chip away
    // the surround, but can never restore or re-shatter a missing pane.
    function sync(p){
      p.fracture=p.scars?.at(-1)
      p.gaps=p.fracture?p.scars.flatMap(loops):null
      p.cuts=p.exterior&&p.scars?.flatMap(s=>s.pieces?[shapeCut(p,s.rim,s)]:loops(s).map((poly,i)=>shapeCut(p,poly,s,i)))
      // A damaged door carries its own chips on the hinged leaf. Keep
      // the full cut behind it, including after the leaf breaks off.
      if(p.exterior&&p.kind!=='door'&&p.chips?.length&&(p.kind!=='window'||p.backed))
        p.cuts=[...p.cuts||[],...p.chips.map(s=>shapeCut(p,s.rim,s))]
    }
    function hit(p,power,point,skin,detail={}){
      if(p.locked||!Number.isFinite(power)||power<=0||!list.includes(p)||p.kind==='door'&&b.doorDamage===false)return false
      const {source='hand'}=detail
      const extra=p.broken
      if(extra){
        if(!point||p.kind==='door'||p.backed||throughPane(p,point.x,point.y,point.z))return false
        if(!p.scars){
          if(p.kind!=='window'||skin?.kind!=='wall')return false
          const a=p.pane
          p.scars=[{rim:paneLoop({...a,v:a.sill+a.h/2}),panes:[],glass:true}]
          sync(p)
        }
        // Keep the old pane opening while chipping the wall around it.
        if(!skin?.measured)skin={...skin,kind:'wall'}
      }
      if(skin&&p.kind!=='door'&&p.exterior)dress(p,skin)
      const x=(point?.x??p.x)-p.x,z=(point?.z??p.z)-p.z
      const w=p.pane?.w??p.width,h=p.pane?.h??p.height,lo=p.pane?.sill||0
      p.u=clamp(x*p.nz-z*p.nx-(p.pane?.u||0),-w*.499,w*.499)
      const v=point?.y!=null?point.y-p.bottom:p.pane?lo+h*.5:min(1.12,h*.5)
      p.v=clamp(v,lo+.005,lo+h-.005)
      const damage=min(1,(extra?p.extra||0:p.damage)+power)
      if(extra)p.extra=damage
      else p.damage=damage
      const broken=damage>1-1e-6
      if(broken){
        p.chips=null
        if(p.kind==='window'&&(skin?.measured||p.backed)){
          const a=p.pane
          ;(p.scars??=[]).push({rim:paneLoop({...a,v:a.sill+a.h/2}),panes:[],glass:true,front:skin?.front,depth:skin?.depth})
          sync(p)
        }else if(p.kind!=='door'&&p.kind!=='window'){
          const shape=profile(p,source,detail)
          if(!shape)return false
          shape.depth=skin?.depth??0
          ;(p.scars??=[]).push(shape)
          sync(p)
        }
        p.damage=1;p.extra=0;p.broken=true;p.opening=false
        p.open=!p.backed&&(p.kind!=='window'||!!p.scars?.some(s=>!s.glass))
        if(p.open&&p.exterior&&p.kind==='door')windows=true
        const side=player?(player.x-p.x)*p.nz-(player.z-p.z)*p.nx:p.u
        p.pileSide=side>0?-1:1
        p.rubble=pile(p)
        solids.add(p)
        moving.delete(p)
      }else{
        // Partial impacts cut a small pocket first. A completed opening
        // replaces those pockets, including after a floor streams back in.
        const chip=dent(p,damage,point,skin,detail)
        p.chips=[...p.chips||[],chip].slice(-4)
        sync(p)
      }
      if(p.kind==='door')leaves(p)
      const from=player?(player.x-p.x)*p.nx+(player.z-p.z)*p.nz:x*p.nx+z*p.nz
      // Shed fragments on the side where the impact was visible.
      const side=from<0?-1:1
      const floor=p.exterior&&side>0?b.base??p.floor:p.floor
      if(!detail.quiet)fx.burst(api,extra&&!broken?{...p,broken:false,fracture:null}:p,side,source,floor)
      remember(p);dirty=true
      if(!detail.quiet&&!b.asset)observeDamage?.(p.kind,source,broken)
      return true
    }
    function flush(){
      if(dirty||cutsDirty){
        if(dirty){
          connectGaps(list)
          breaches.length=0
          for(const p of list)if((p.gaps||p.broken&&p.kind==='window')&&!p.backed&&!p.locked)breaches.push(p)
        }
        const cuts=roof.concat(slabs)
        for(const p of list){
          p.glazed=p.kind==='window'&&!p.gaps&&!!(p.damage||!p.exterior||windows&&(p.ground||p.storey===upper))
          if(p.cuts?.length)cuts.push(...p.cuts)
          else if(p.exterior&&(p.broken||p.glazed&&!p.backed&&!p.gaps||p.kind==='door'&&p.leaves[0].group))cuts.push(p.cut)
        }
        shells.update(root,cuts)
        if(dirty)drawPanels(root,materials,list)
        dirty=cutsDirty=false
      }
      shells.flush()
    }
    function update(dt,actor,inBuilding=false){
      player=actor
      if(inBuilding&&!windows){windows=true;dirty=true}
      // Ground glazing survives both directions of the doorway crossing.
      // Upper panes follow the occupied storey with a little stair hysteresis.
      const progress=inBuilding&&step>0?(actor.level-b.base)/step:0
      if(abs(progress-upper)>.62){
        const next=Math.round(progress)
        // An express lift can pass many floors with no mounted panels.
        if(list.some(p=>p.pane&&!p.ground&&(p.storey===upper||p.storey===next)))dirty=true
        upper=next
      }
      for(const p of moving){
        const old=p.turn
        p.turn=clamp(old+(p.opening?dt:-dt)*2.65,0,1)
        pose(p)
        // The input can change during a closing animation. Reopen, never
        // relocate the player or leave them inside a closing door.
        if(!p.opening&&occupied(p,actor,people)){
          p.turn=old;p.opening=true;pose(p);remember(p)
        }
        if(p.turn===Number(p.opening)){
          moving.delete(p)
          if(!p.opening&&p.exterior&&!p.synthetic&&!p.damage){leaves(p);cutsDirty=true}
        }
      }
      flush()
      fx.update(api,dt)
    }
    function reset(){
      moving.clear();solids.clear();windows=false;upper=0;slabs.length=0;extras=null
      fx.remove(api)
      for(const p of list)restore(p)
      dirty=true;flush()
    }
    function dispose(){
      if(!mounted.delete(api))return
      for(const stop of draws.values())stop()
      draws.clear()
      for(const p of list){unhang(p);p.backing=null}
      list.length=0;moving.clear();solids.clear()
      fx.remove(api);clear(root);root.removeFromParent()
      shells.update(root,[]);shells.flush()
      release?.()
    }
    const api={b,list,breaches,add,remove,toggle,hit,flush,update,reset,dispose,viewLevels,breakSlab,track,untrack,slabs,
      hole:(k,x,z,r)=>throughSlab(slabs,k,x,z,r),
      transfer:next=>fx.transfer(api,next),
      roofCuts(cuts){roof=cuts;cutsDirty=true},
      blocked(x,z,y,r=.31,h=1.8,stepOver=false){
        for(const p of solids)if(blocked(p,x,z,y,r,h,stepOver))return true
        return false
      }}
    mounted.add(api)
    return api
  }
  return {mount,include:shells.include,cast:shells.cast,
    saved(id){
      const parts=[]
      for(const row of state.get(id)?.values()||[])if(row.spec)parts.push(row.spec)
      return parts
    },
    editedLevels(id){
      const floors=new Set()
      for(const row of state.get(id)?.values()||[])if(row.facade)floors.add(row.facade)
      return floors
    },
    damage(id){
      let total=plates.get(id)?.length||0,broken=total
      for(const edit of state.get(id)?.values()||[]){
        total+=edit.damage
        if(edit.damage===1)broken++
      }
      return {total,broken}
    },
    reset(){state.clear();plates.clear();for(const m of mounted)m.reset()},
    dispose(){
      for(const m of mounted)m.dispose()
      state.clear();plates.clear();shells.dispose();fx.dispose();materials.dispose()
    }}
}
