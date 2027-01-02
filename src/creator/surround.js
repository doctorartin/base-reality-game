// Build an ordered visual inventory. The game owns the renderer and all
// protected boundaries. Only off-city vector references need a portable
// copy. Regional data stays installed and can improve across releases.
import {backdropCost,checkSupplement,laneBox,laneFinish,maxExteriorHeight} from './contract.js'
import {isGroundWay} from './geo-terrain.js'
import {clipContours,rectLoop,bounds2,apart,signed,featureKey} from './contours.js'
import {identify} from './survey.js'
import {local} from './site.js'
import {clipped,roundMetric} from './reference.js'
import {planWidth,footStreet} from './street-plan.js'
const {abs,min,max,hypot}=Math
const outer=[-526,-526,526,526],frame=rectLoop(outer)
import {edgeDistance} from './contract.js'
const inClaim=(p,site)=>site.outline?edgeDistance(site.outline,...p)>=0:within(p,site.bounds)
const within=(p,rect)=>p[0]>=rect[0]&&p[0]<=rect[2]&&p[1]>=rect[1]&&p[1]<=rect[3]
const radial=([x,z,u,v])=>hypot(max(x,0,-u),max(z,0,-v))
const areaOf=p=>abs(signed(p.ring))
const describe=p=>{
  const box=bounds2(p.ring),distance=radial(box),span=max(box[2]-box[0],box[3]-box[1])
  return {...p,box,distance,span,score:distance-min(185,span*1.1)-(p.height||0)}
}
function shape(points){
  const ring=[]
  for(const [x,z] of points){
    const p=ring.at(-1)
    if(!p||hypot(p[0]-x,p[1]-z)>.5)ring.push([roundMetric(x),roundMetric(z)])
  }
  if(ring.length>1&&hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.51)ring.pop()
  return ring
}
function simplify(path,limit){
  if(path.length<=limit)return path
  // Keep the dominant silhouette on unusually detailed distant outlines.
  const a=path.slice()
  while(a.length>limit){
    let best=Infinity,index=0
    for(let i=0;i<a.length;i++){
      const [x,z]=a[(i+a.length-1)%a.length],[u,v]=a[i],[p,q]=a[(i+1)%a.length]
      const area=abs((x-u)*(v-q)-(z-v)*(u-p))
      if(area<best){best=area;index=i}
    }
    a.splice(index,1)
  }
  return a
}
export function localShapes(site,data,pkg={}){
  const out=[],rejected=[]
  function add(row,item,id,raw,holes=[]){
    // Filter never-visible centre patches before spending the context budget.
    if(raw.length<3||raw.every(p=>inClaim(p,site))||apart(bounds2(raw),outer))return
    const reject=reason=>rejected.push({id,reason})
    const ring=shape(raw)
    if(ring.length<3||abs(signed(ring))<.5)return reject('degenerate')
    const loops=[ring,...holes.map(shape).filter(r=>r.length>=3)]
    const parts=ring.every(p=>within(p,outer))?[loops]:clipContours(loops,frame)
    if(!parts.length)return reject('outside or ambiguous clip')
    let index=0
    for(const [major,...holes] of parts){
      const simple=simplify(shape(major),96)
      if(simple.length<3||simple.every(p=>inClaim(p,site)))continue
      const feature={id:index?id+'-p'+index:id,...item,ring:simple}
      if(holes.length)feature.holes=holes.map(h=>simplify(h,32))
      const h=row.height??row.tags?.render_height
      if(item.kind==='roof'&&Number.isFinite(h)&&h>=2.4&&h<=maxExteriorHeight)feature.height=h
      if(simple.length<major.length)feature.reduced=true
      index++
      out.push(describe(feature))
    }
  }
  for(const row of data?.vectors||[]){
    const convert=p=>p.map(q=>local(site.geo,q))
    const path=row.points||convert(row.lonLat)
    if(!path?.length)continue
    const id=identify(site,row,path),kind=row.geometry
    if(site.units&&kind==='street centreline'&&!isGroundWay(row))continue
    if(kind==='street centreline'||kind==='waterway'){
      const channel=kind==='waterway',width=channel?row.width||9:planWidth(row)
      if(width<1||width>34||row.tags?.brunnel==='tunnel')continue
      for(let j=1;j<path.length;j++){
        const pair=clipped(path[j-1],path[j],outer)
        if(!pair)continue
        const [[x,z],[u,v]]=pair,L=hypot(u-x,v-z)
        if(L<.52)continue
        const connect=pkg.street?.lanes?.findIndex(([a,b,c,d])=>{
          const len=hypot(c-a,d-b)
          const line=abs((u-x)*(d-b)-(v-z)*(c-a))
          return line<.04*len*L&&abs((u-x)*(b-z)-(v-z)*(a-x))<.38*L
        })??-1
        const w=connect<0?width:pkg.street.lanes[connect][4]
        const item=channel?{kind:'canal'}:{kind:'street',finish:connect<0?footStreet(row)?'pavement':'road':laneFinish(pkg,connect)}
        add(row,item,id+'-s'+j,laneBox([x,z,u,v,w]).ring)
      }
    }else{
      const k=kind==='building outline'?'roof':kind==='water edge'?'water':kind==='park'?'park':kind==='street area'&&!row.tags?.brunnel&&footStreet(row)?'square':
        kind==='land use'&&['grass','farmland','meadow','farms','farm','forest','wood'].includes(row.tags?.class)?'field':null
      if(k)add(row,{kind:k},id,path,row.holes||row.innerLonLat?.map(convert))
    }
  }
  return {out,rejected}
}

export function portableContext(site,map,pkg,coverage){
  if((site.kind!=='area'&&!site.outline)||!['openfreemap','helsinki'].includes(map.lookup))return
  const {out,rejected}=localShapes(site,map,pkg)
  const features=[],ids=new Set()
  let cost=0,points=0
  for(const p of out.sort(order)){
    if(ids.has(p.id))continue
    const {box,distance,span,score,reduced,...row}=p
    const n=p.ring.length+(p.holes||[]).reduce((s,r)=>s+r.length,0),d=backdropCost(p)
    if(cost+d>20800||points+n>2150||features.length>=210){rejected.push({id:p.id,reason:'portable budget'});continue}
    try{checkSupplement([row])}catch(e){rejected.push({id:p.id,reason:e.message});continue}
    ids.add(p.id);features.push(row);points+=n;cost+=d
  }
  coverage.surround={sources:map.lookup,retained:features.length,skipped:rejected}
  return {roads:[],roofs:[],features}
}

const order=(a,b)=>a.score-b.score||a.id.localeCompare(b.id)
const groupKey=p=>p.kind+':'+featureKey('k',p.ring.map(row=>row.map(q=>Math.round(q*5)/5)))
export function mergeSurvey(site,pkg,sources){
  const items=[],notes=[],index=new Map(),ids=new Set()
  function consume(row,source){
    const key=groupKey(row),prior=index.get(key)
    if(prior||ids.has(row.id)){
      notes.push({id:row.id,source,reason:'duplicate, using '+(prior?.id||row.id)})
      return
    }
    const p=describe({...row,source})
    if(p.distance>570||p.ring.every(q=>inClaim(q,site))){notes.push({id:p.id,source,reason:'outside sightline or inside playable area'});return}
    items.push(p);ids.add(p.id);index.set(key,p)
  }
  const context=pkg.street.context
  for(const row of context?.features||[])consume(row,'supplement')
  for(const data of sources)if(data){
    const {out,rejected}=localShapes(site,data,pkg)
    notes.push(...rejected)
    for(const row of out)consume(row,data.lookup||'installed')
  }
  // Old authored hints still work if supplied alongside a supplement.
  for(const [j,ring] of (context?.roofs||[]).entries())consume({id:'roof-'+j,kind:'roof',ring,height:context.heights?.[j]},'footprint hint')
  for(const [j,line] of (context?.roads||[]).entries())consume({id:'road-'+j,kind:'street',ring:laneBox(line).ring},'centreline hint')
  return {items:items.sort(order),notes}
}

// Clip exactly to the current footprint and the latest neighboring claims.
// The order is deterministic. A neighbor removes only its overlap.
export function carveBackdrop(p,masks){
  let fragments=[[p.ring,...p.holes||[]]]
  for(const {ring,box} of masks){
    if(apart(box,p.box||bounds2(p.ring)))continue
    if(!fragments.length)break
    fragments=fragments.flatMap(q=>clipContours(q,ring,true))
    if(fragments.length>48)return []
  }
  return fragments.filter(([ring])=>ring.length>=3&&areaOf({ring})>.08)
}
