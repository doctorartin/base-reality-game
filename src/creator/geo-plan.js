// One local planar subdivision for the map and authoritative Worker.
// No random seed, view bounds, zoom, player identity or live vector-tile
// order enters a unit. Published geometry is always the last, exact cut.
import {project,siteFor,selectionKey} from './site.js'
import {mapNames} from './geo-labels.js'
import {areaOf,edgeDistance} from './contract.js'
import {boxOf,disjoint,inBox,ordered,onSheet,nearLon,worldLon,measures,lift,
  geographic,geographicSelection,workLimit,commonLength,interiorsOverlap,lex} from './geo-ring.js'
import {mergeRings,freeFaces,divideFace} from './geo-cut.js'

const {max,min,abs,round,ceil}=Math
const order=(a,b)=>lex(a.id,b.id)
const span=r=>boxOf(onSheet(r,r[0][0]))
const hits=(ring,p)=>edgeDistance(lift(ring,p),0,0)>=-2e-7
const adjacent=(r,s)=>commonLength(r,s)>.00001
const keyOf=ring=>{
  // A local face discriminator, not a validation signature. Never accept
  // an abbreviated identity without comparing the actual assembled ring.
  let hash=2166136261
  for(const s of JSON.stringify(ring)){hash^=s.charCodeAt(0);hash=Math.imul(hash,16777619)}
  return (hash>>>0).toString(36)
}
// The earlier controlled Allansgatan kit took 12 min 20 s through first
// return. One observation supplies a lower planning bound only. Keep the
// survey's street, frontage and corner weights and reserve work for terrain.
const firstPass=12+20/60
export function unitWork(g,shape,fraction=1){
  const {area,perimeter}=shape
  const factor=({water:.91,park:1.04,sports:1.06,street:1.18,shore:1.35,
    river:1.22,island:1.26,forest:1.05,path:1.06,beach:1.1,mountain:1.32,square:1.09})[g.terrain]||1
  const survey=g.streets*.05+g.houses*1.6+g.corners*.19
  const irregularity=max(0,perimeter-4*Math.sqrt(area))*.046
  return ceil(firstPass+area*.00272*factor+survey*fraction+irregularity)
}
const minWork=13
const tiny=u=>u.area<1520||u.area/u.perimeter<7
const compact=u=>u.perimeter**2/u.area
const expired='That selection has changed. Reopen this point on the Build map. Your original kit is safe.'
const reject=()=>{throw Error(expired)}
const containsBox=(a,b)=>!disjoint(a,b,1e-12)

function protectedAreas(atlas,places){
  const all=Object.values(atlas.cities).map(c=>({ring:c.outline.map(p=>project(c.geo,p))}))
    .concat(places.filter(p=>p.kind!=='interior'&&p.ring?.length))
  return all.map(item=>{
    const ring=item.ring
    return {ring,box:span(ring),whole:geographic(item.selection)||!!item.units,reserved:!!item.reserved}
  }).sort((a,b)=>a.box[0]-b.box[0]||a.box[1]-b.box[1]||lex(JSON.stringify(a.ring),JSON.stringify(b.ring)))
}
function localMask(list,ring){
  const bounds=span(ring)
  return list.filter(({box:[l,b,r,t]})=>{
    const x=nearLon(l,bounds[0])
    return containsBox([x,b,x+r-l,t],bounds)
  })
}
export function partition(atlas,guides,places=[]){
  const protectedList=protectedAreas(atlas,places)
  const faces=new Map(),chains=new Map(),made=new Map(),connections=new Map()
  function pieces(base){
    if(faces.has(base))return faces.get(base)
    const ref=guides.cell(base)
    if(!ref)reject()
    const out=[],basis=measures(ref.ring)
    const areaLabel=mapNames.find(v=>inBox(v.ll,span(ref.ring))&&hits(ref.ring,v.ll))
    if(areaLabel){ref.terrain=areaLabel.terrain;ref.name=areaLabel.label;ref.anchor=areaLabel.ll}
    const masks=localMask(protectedList,ref.ring)
    const claims=masks.filter(p=>p.whole)
    function add(r,depth=0,resolveClaims=true){
      const shape=measures(r)
      const minutes=unitWork(ref,shape,shape.area/basis.area)
      if((minutes>workLimit||shape.area>175000||shape.size>850||r.length>280)&&depth<10){
        const split=divideFace(r,shape.width>shape.depth)
        if(split.length<2)reject()
        for(const part of split)add(part,depth+1,resolveClaims)
        return
      }
      // A new claim usually removes a whole unit. After a temporary
      // *legacy* centre hold expires, it can also cover part of the old
      // face. Remove just its occupied area so the reclaimed side becomes
      // available. Do this after fixed work splits to keep their IDs stable.
      const cuts=resolveClaims?claims.filter(p=>interiorsOverlap(p.ring,r)):[]
      if(cuts.length){
        for(const part of freeFaces(r,cuts.map(c=>c.ring)))add(part,depth,false)
        return
      }
      out.push({...shape,ref,minutes,id:base+'_'+keyOf(r),ring:r})
    }
    for(const ring of freeFaces(ref.ring,masks.filter(p=>!p.whole).map(p=>p.ring)))add(ring)
    out.sort(order)
    faces.set(base,out)
    return out
  }
  function neighbours(piece){
    if(connections.has(piece))return connections.get(piece)
    const rows=[]
    for(const base of guides.search(span(piece.ring)))for(const other of pieces(base)){
      if(piece===other)continue
      const length=commonLength(piece.ring,other.ring)
      if(length>.00001)rows.push({other,length})
    }
    rows.sort((a,b)=>order(a.other,b.other))
    connections.set(piece,rows)
    return rows
  }
  // Resolve a whole connected group of offcuts together so requesting it
  // from either side yields one assignment. Never discard an island or a
  // thin strip. A completely isolated remainder has no eligible neighbour.
  function assign(seed){
    if(chains.has(seed)||!tiny(seed))return
    const small=new Set([seed]),roots=new Set()
    // Two scraps can touch opposite sides of the same receiving face
    // without touching each other. Decide these together so a different
    // first tap cannot spend the same root's remaining minutes twice.
    for(const s of small)for(const {other} of neighbours(s)){
      if(tiny(other))small.add(other)
      else if(!roots.has(other)){
        roots.add(other)
        for(const link of neighbours(other))if(tiny(link.other))small.add(link.other)
      }
    }
    if(!roots.size){
      const winner=[...small].sort((a,b)=>b.area-a.area||order(a,b))[0]
      roots.add(winner);small.delete(winner)
      chains.set(winner,winner)
    }
    const owners=new Map([...roots].map(p=>[p,p]))
    const groups=new Map([...roots].map(p=>[p,{...p}]))
    while(small.size){
      const options=[]
      for(const s of small)for(const {other,length} of neighbours(s)){
        const root=owners.get(other)
        if(!root)continue
        const current=groups.get(root)
        if(current.minutes+s.minutes>workLimit)continue
        const joined=mergeRings(current.ring,s.ring)
        if(!joined)continue
        const shape=measures(joined)
        if(shape.size>900||shape.area>180000||joined.length>512)continue
        const score=length/max(1,s.perimeter)-.004*compact(shape)
        options.push({root,s,score,ring:joined})
      }
      options.sort((a,b)=>b.score-a.score||order(a.s,b.s)||order(a.root,b.root))
      if(!options.length){
        const s=[...small].sort((a,b)=>b.area-a.area||order(a,b))[0]
        owners.set(s,s);groups.set(s,{...s});chains.set(s,s);small.delete(s)
        continue
      }
      const {s,root,ring}=options[0],entry=groups.get(root)
      entry.ring=ring;entry.minutes+=s.minutes
      owners.set(s,root);chains.set(s,root)
      ;(root.tails??=[]).push(s)
      small.delete(s)
    }
  }
  function unit(piece){
    if(made.has(piece))return made.get(piece)
    if(tiny(piece))assign(piece)
    const root=chains.get(piece)||piece
    if(root!==piece)return unit(root)
    for(const {other} of neighbours(root))if(tiny(other))assign(other)
    // Replay the deterministic assignment order. A different order can
    // temporarily enclose a hole even when the final union is simple.
    const children=[root],extras=[...(root.tails||[])]
    let ring=root.ring,minutes=root.minutes
    while(extras.length){
      let merged=false
      for(let i=0;i<extras.length;i++){
        const part=extras[i],r=mergeRings(ring,part.ring)
        if(!r)continue
        ring=r;minutes+=part.minutes;children.push(part);extras.splice(i,1)
        merged=true;break
      }
      if(!merged)reject()
    }
    const masks=localMask(protectedList,ring)
    const taken=masks.find(p=>p.whole&&interiorsOverlap(p.ring,ring))
    const result={...measures(ring),id:root.ref.base+'_'+keyOf(ring),ring,children,
      terrain:root.ref.terrain,ref:root.ref,minutes,taken,connected:masks.some(p=>!p.reserved&&adjacent(p.ring,ring))}
    for(const child of children)made.set(child,result)
    return result
  }
  function get(id){
    const base=id.split('_')[0]
    for(const row of pieces(base)){
      const u=unit(row)
      if(u.id===id)return u
    }
    reject()
  }
  function at(point){
    if(!Array.isArray(point)||point.length!==2||point.some(n=>!Number.isFinite(n))||abs(point[1])>90||abs(point[0])>180)reject()
    const [x,y]=point
    const options=[]
    for(const key of guides.search([x,y,x,y])){
      for(const face of pieces(key)){
        if(!hits(face.ring,point))continue
        const u=unit(face)
        if(!u.taken)options.push(u)
      }
    }
    return options.sort(order)[0]
  }
  function around(units){
    const list=new Set()
    for(const u of units)for(const child of u.children){
      for(const {other} of neighbours(child)){
        const n=unit(other)
        if(!n.taken&&!units.includes(n))list.add(n)
      }
    }
    return [...list].sort(order)
  }
  return {at,around,get,pieces,unit}
}

function cost(parts,shape){
  return max(ceil(shape.area/296),parts.reduce((sum,p)=>sum+p.minutes,0))
}
function buildChoice(atlas,units,ring){
  const shape=measures(ring),minutes=cost(units,shape)
  const terrain=units.every(u=>u.terrain===units[0].terrain)?units[0].terrain:'mixed'
  if(minutes>workLimit||ring.length>512||shape.size>1800||shape.area>180000)reject()
  const selection=geographicSelection(units.map(u=>u.id),ring,minutes,terrain)
  const site=siteFor(atlas,selection)
  return {site,key:selectionKey(selection),area:shape.area,minutes,terrain,units,
    connected:units.some(u=>u.connected),footprints:[]}
}
// A stored sequence must still be a connected set of complete, unoccupied
// cells. Never trust a client estimate, centroid, count, ring or unit ID.
// Alternative connected orders remain valid if a different side was built.
export function checkGeography(atlas,guides,places,selection){
  const site=siteFor(atlas,selection)
  if(!site.units)reject()
  const grid=partition(atlas,guides,places)
  const units=[]
  let ring
  for(const id of site.units.ids){
    const u=grid.get(id)
    if(u.taken||units.includes(u)||ring&&!adjacent(ring,u.ring))reject()
    ring=ring?mergeRings(ring,u.ring):u.ring
    if(!ring)reject()
    units.push(u)
  }
  const exact=buildChoice(atlas,units,ring)
  if(exact.key!==selectionKey(selection))reject()
  return exact
}
// Rank once. The compact + and the map's individual + buttons share this
// frontier, including the exact same joins, exclusions and work limit.
function neighboursOf(grid,previous){
  const units=previous.units,open=grid.around(units),fits=[]
  let over=false
  for(const u of open){
    const next=[...units,u]
    if(cost(next,{area:previous.area+u.area})>workLimit){over=true;continue}
    const ring=mergeRings(previous.site.ring,u.ring)
    if(!ring)continue // cannot surround a reserved island or fill a court
    const shape=measures(ring)
    if(cost(next,shape)>workLimit||shape.area>180000){over=true;continue}
    if(ring.length>512||shape.size>1800)continue
    const touch=commonLength(u.ring,previous.site.ring)/u.perimeter
    const score=compact(shape)+10*(shape.width*shape.depth/shape.area-1)-9*touch-
      (!previous.connected&&u.connected?11:0)
    fits.push({score,u,ring})
  }
  fits.sort((a,b)=>a.score-b.score||order(a.u,b.u))
  if(!fits.length)previous.stop=over?'The next whole unit would exceed ~10 h.':
    'No adjoining unit fits without crossing a claim or enclosing a gap.'
  return fits
}
export function geographicPlan(atlas,guides,places,ll){
  const grid=partition(atlas,guides,places)
  const first=grid.at(ll)
  if(!first)return
  const choices=[buildChoice(atlas,[first],first.ring)]
  const frontier=new WeakMap()
  function extend(base,{u,ring}){
    return buildChoice(atlas,[...base.units,u],ring)
  }
  const plan={mode:'geographic',index:0,choices,here:ll,city:first.ref.city,name:first.ref.name,
    get options(){return frontier.get(choices[plan.index]).units},
    show(index,unitId){
      let active=choices[index]
      if(!active)return
      if(unitId!==undefined){
        if(index!==plan.index+1)return
        const base=choices[plan.index],fit=frontier.get(base).fits.find(f=>f.u.id===unitId)
        if(!fit)return
        if(active.units.at(-1)!==fit.u)active=extend(base,fit)
      }
      if(!frontier.has(active)){
        const fits=neighboursOf(grid,active)
        frontier.set(active,{fits,units:fits.map(f=>f.u),compact:fits.length?extend(active,fits[0]):null})
      }
      // Keep the exact path we took. After an undo, the main + is the
      // compact default again and each alternative remains selectable.
      const {compact}=frontier.get(active)
      choices.splice(index,choices.length-index,active)
      if(compact)choices.push(compact)
      plan.index=index
      return active
    }}
  plan.show(0)
  return plan
}
