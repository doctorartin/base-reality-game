// Optional, additive play/1 layer for checked place/3 streets. This module
// is the only package placement authority. It is bundled into contract.mjs,
// reused at publication, and rerun when loading legacy streets in the game.
import {PLAY_VERSION,EQUIPMENT,PROPS,ACTIVITY,SHOPS,vehicleSizes} from './catalog.js'
import {coastalBerth,watercraft,automaticBerth,berthHint} from './coast.js'
import {creatorRoutes} from './creator-routes.js'
import {edgeDistance,laneBox,laneFinish,houseBox,areaOf,touches,conflict,threshold,
  localDoorSlot,glazedWidth} from '../creator/contract.js'
import {floorPlan} from '../rooms/level-plan.js'
import {fitCounter,shopAccess} from './counter-plan.js'

const {abs,cos,sin,hypot,min,max,atan2,PI}=Math
const fleets={vehicles:vehicleSizes,props:PROPS,items:EQUIPMENT,shops:SHOPS,activities:ACTIVITY}
export const playLimits={vehicles:3,props:12,items:6,shops:3,activities:4}
const own=(o,k)=>Object.hasOwn(o,k)
const need=(ok,text)=>{if(!ok)throw Error(text)}
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,29}$/.test(s)
const point=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)
const shape=(o,fields)=>o&&Object.getPrototypeOf(Object(o))===Object.prototype&&Object.keys(o).every(k=>fields.includes(k))
const round=x=>+x.toFixed(5)
const key=s=>{let h=0;for(const c of s)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;return h}
export function readPlay(pkg){
  if(!own(pkg,'play'))return {}
  const play=pkg.play
  need(shape(play,['version','autoActivities',...Object.keys(playLimits)])&&play.version===PLAY_VERSION,
    'Use play.version 1 and only the documented fields in PLAY.json.')
  if(own(play,'autoActivities'))need(play.autoActivities===false,'Keep autoActivities set to false in this kit.')
  const names=new Set(pkg.objects.map(o=>o.id))
  for(const [type,cap] of Object.entries(playLimits))if(own(play,type)){
    const list=play[type]
    need(Array.isArray(list)&&list.length<=cap,'play.'+type+' needs an array of up to '+cap+' entries.')
    const keys=type==='shops'?['house','entrance']:type==='activities'?['points']:type==='items'?['x','z']:['x','z','turn']
    for(const [i,row] of list.entries()){
      const n='play.'+type+'['+i+']'
      need(shape(row,['id','kind',...keys])&&valid(row.id)&&!row.id.startsWith('auto-')&&!names.has(row.id),n+' needs a unique lowercase id outside the auto- prefix and only the documented fields.')
      names.add(row.id)
      need(typeof row.kind==='string'&&own(fleets[type],row.kind),n+' needs a supported '+type+' kind. Use PLAY.json.')
      if(type==='activities'&&play.autoActivities===false)
        need(['race','delivery'].includes(row.kind),n+' is optional. Only add a race or delivery when the real route supports it.')
      if(type==='activities')need(Array.isArray(row.points)&&row.points.length>=2&&row.points.length<=12&&row.points.every(point),n+' needs 2–12 [x,z] points.')
      else if(type==='shops')need(valid(row.house)&&Number.isInteger(row.entrance)&&row.entrance>=0,n+' needs the house id and zero-based entrance number.')
      else need(point([row.x,row.z])&&(type==='items'||Number.isFinite(row.turn)&&abs(row.turn)<=360),n+' needs local metres and a turn in degrees, within ±360.')
    }
  }
  return play
}
function shopAt(pkg,site,i,k,kind,blocks){
  const street=pkg.street,h=street.houses[i],o=h?.occupancy
  if(!h||o?.rooms?.length||h.terrace&&(h.connect||street.decks?.some(q=>q.from===h.id)||
     street.houses.some(q=>q.connect===h.id)||street.roofDetails?.some(q=>q.on===h.id)))return
  const doors=(h.doors||[h.entry].filter(Boolean)).map((row,j)=>({...threshold(h.ring,row),
    slot:localDoorSlot(site,i,j),width:min(glazedWidth(h,row)+.19||1.47,2.46)}))
  if(!doors[k])return
  for(const d of doors)if(d.width<1.19)d.width=1.47
  const {ring,holes=[],levels=1}=h,box=houseBox(h,i)
  const area=abs(areaOf(ring))-holes.reduce((n,r)=>n+abs(areaOf(r)),0)
  const roof=h.roof==='flat'&&!h.rise&&o?.roof!==false,plant=[]
  if(roof&&!h.skin&&!h.terrace&&levels>=3)for(let j=0;j<min(3,h.front?.length||ring.length);j++){
    const x=box.x+j*3.1,z=box.z-j*2.7
    if(edgeDistance(ring,x,z)>0&&!holes.some(r=>edgeDistance(r,x,z)>0))plant.push({x,z,w:2.57,d:2.03})
  }
  const b={ring,holes,base:0,top:h.height||3.65+(levels-1)*3.15,floors:levels,doors,roof,plant,
    lift:(o?.lift??(levels>=3&&area>=80))&&(levels>1||roof),
    clear:(x,z,y,pad)=>!blocks.some(o=>o.id!==box.id&&touches(o,x,z,pad))}
  const d=doors[k],plan=floorPlan(b)
  if(!shopAccess(b,plan,d)||!fitCounter(b,plan,kind))return
  return {house:i,kind,entrance:k,slot:d.slot,x:d.x+d.nx*1.15,z:d.z+d.nz*1.15,door:{x:d.x,z:d.z}}
}
const quad=(o,l,w,c,s)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[o.x+(c*l*i+s*w*j)/2,o.z+(-s*l*i+c*w*j)/2])

export function playPlan({pkg,site,box,entries,active,walkers,auto=true}){
  const spec=readPlay(pkg),seed=key(site.mark.join(',')),street=pkg.street
  const out={version:PLAY_VERSION,shops:[],items:[],props:[],vehicles:[],routes:[],diagnostics:[]}
  const blocks=box.slice(),targets=active.slice(),claimed=[],avoid=[],corridors=[]
  const [l,t,r,b]=site.bounds,automatic=auto&&street.version>=2
  const reserves=site.reserve.map(([x,z,a,d])=>({x:(x+a)/2,z:(z+d)/2,w:a-x,d:d-z}))
  const lanes=street.lanes.map(laneBox)
  const inbounds=(x,z,e)=>x>=l+e&&z>=t+e&&x<=r-e&&z<=b-e&&(!site.joins.length||z<=-8-e)&&(!site.outline||edgeDistance(site.outline,x,z)>=e)
  const dry=(x,z,e)=>inbounds(x,z,e)&&!blocks.some(a=>touches(a,x,z,e))&&!reserves.some(a=>touches(a,x,z,e))
  const say=(name,text)=>out.diagnostics.push(name+' · '+text)
  const unique=pos=>!claimed.some(q=>conflict(pos,q,.28))
  const unblocked=(q,e,wet=false)=>q.ring.every(p=>inbounds(...p,e))&&
    !reserves.some(a=>conflict(q,a,e))&&!touches(q,site.spawn[0],site.spawn[1],1.28)&&
    !blocks.some(a=>!(wet&&a.id?.startsWith('water '))&&conflict(q,a,e))&&unique(q)&&
    !entries.some(d=>touches(q,d.x+d.nx*1.16,d.z+d.nz*1.16,1.3))&&
    !avoid.some(a=>touches(q,a.x,a.z,.5))
  for(const o of walkers)if(o.to){
    const steps=Math.ceil(hypot(o.x-o.to[0],o.z-o.to[1])/.38)
    for(let i=0;i<=steps;i++)avoid.push({x:o.x+(o.to[0]-o.x)*i/steps,z:o.z+(o.to[1]-o.z)*i/steps})
  }
  for(const a of active)if(a.probe)avoid.push(a)
  function add(row,type){
    const {id,kind,x,z,turn=0}=row
    const motor=type==='vehicles',wet=motor&&watercraft(kind)
    const [length,beam]=motor?vehicleSizes[kind]:type==='props'?[PROPS[kind].w,PROPS[kind].d]:[.5,.5]
    const c=cos(turn*PI/180),s=sin(turn*PI/180)
    const body=(x,z)=>({...houseBox({ring:quad({x,z},length,beam,c,s)},0),id})
    const q=body(x,z)
    if(row.auto&&corridors.some(s=>conflict(q,s.corridor,s.pad)))return 'Leave space for the course.'
    // Keep an approach to every destructible wall. A loose item can take
    // focus from 3 m away even if it has no collider. Leave that radius
    // plus the player's approach. Authored placements retain priority.
    if(row.auto&&!motor&&(box.some(a=>a.id?.startsWith('house ')&&touches(a,x,z,4.88))||
      active.some(a=>hypot(a.x-x,a.z-z)<4.88)||lanes.some(a=>conflict(q,a,.14))))return 'Keep the pavement approach open.'
    if(!unblocked(q,row.auto?.7:.22,wet))return 'Move clear of the boundary, reserved join, arrival, entrance, walker or nearby solid.'
    let access
    if(motor){
      if(wet){
        access=coastalBerth(pkg,site,row,blocks)
        if(!access||site.joins.length&&access.z> -8.45)return 'Choose a navigable shoreline, 1–2.6 m off a dry landing, facing into clear water.'
      }else{
        const run=length>9?19:length<2.8?5:10
        const fits=street.lanes.some(([a,d,u,v,width],i)=>{
          const dx=u-a,dz=v-d,size=hypot(dx,dz),dot=(dx*c-dz*s)/size
          const at=((x-a)*dx+(z-d)*dz)/size
          return (laneFinish(pkg,i)==='road'||['bicycle','scooter'].includes(kind))&&abs(dot)>.986&&
            abs(dx*(z-d)-dz*(x-a))/size<=width/2-beam/2+.06&&
            min(at,size-at)>length/2&&max(at,size-at)>=run+length/2
        })
        if(!fits)return 'Align the vehicle with a drivable lane. Leave at least '+run+' m to move.'
        if(![1,-1].some(sign=>{
          for(let d=.5;d<=run;d+=.5){
            const q=body(x+c*d*sign,z-s*d*sign)
            if(!q.ring.every(p=>inbounds(...p,.21))||[...blocks,...reserves].some(a=>conflict(q,a,.2)))return false
          }
          return true
        }))return 'Leave an unobstructed drive of '+run+' m in at least one direction.'
        const offset=beam/2+.84
        access=[1,-1].map(f=>({x:x+f*offset*s,z:z+f*offset*c})).find(a=>dry(a.x,a.z,.5))
        if(!access)return 'Leave a safe boarding and exit side.'
      }
    }else if(type==='props'&&lanes.some(a=>conflict(q,a,.14)))return 'Place street furniture clear of the lane.'
    if(access){targets.push({...access,id:'Board '+id,door:true,probe:true});avoid.push(access)}
    else targets.push(q)
    if(!wet&&type!=='items')blocks.push(q)
    claimed.push(q)
    out[type].push({...row,...(access?{access}:{})})
  }
  for(const type of ['vehicles','props','items'])for(const row of spec[type]||[]){
    const message=add(row,type)
    if(message)throw Error(row.id+' · '+message)
  }
  // Reject an authored shop if it would replace an existing interior, use
  // an unsupported roof route or consume the only approach to a lift.
  for(const row of spec.shops||[]){
    const i=street.houses.findIndex(h=>h.id===row.house)
    const shop=shopAt(pkg,site,i,row.entrance,row.kind,blocks)
    need(shop&&!out.shops.some(s=>s.house===i),row.id+' needs an unused door and a clear ground-floor counter and aisle. Preserve existing rooms and stairs.')
    out.shops.push({...shop,id:row.id})
  }
  if(automatic&&!out.shops.length){
    const kinds=Object.keys(SHOPS)
    for(const [i,h] of street.houses.slice(0,12).entries()){
      if(h.style==='house'||!h.doors?.length&&!h.entry)continue
      const shop=shopAt(pkg,site,i,0,kinds[(i+seed)%kinds.length],blocks)||shopAt(pkg,site,i,0,'cafe',blocks)
      if(shop){out.shops.push({...shop,id:'auto-shop',auto:true});break}
    }
    if(!out.shops.length)say('auto-shop','No clear generated lobby. Keep an unclaimed entrance with room beside its stair.')
  }
  // Resolve actual swept routes before parking anything. A suggested
  // vehicle must never break the only two-lane run through a new area.
  const problem=(id,text)=>{
    if(spec.activities?.some(q=>q.id===id))throw Error(id+' · '+text)
    say(id,text)
  }
  out.routes=creatorRoutes({id:'checked',site,pkg,blocks,diagnose:problem})
  for(const {kind,points} of out.routes){
    const swept=kind==='race'?2.78:kind==='delivery'||kind==='stunt'?1.42:.58
    for(let i=1;i<points.length;i++){
      const a=points[i-1],v=points[i]
      corridors.push({corridor:laneBox([a.x,a.z,v.x,v.z,2*swept]),pad:.16})
    }
  }
  if(automatic){
    const drop=['toolkit','brick','paintball','bottle','grapple','bat','crowbar','extinguisher'][seed%8]
    const shape=['cart','football','chair','crate','bin','vending','bench','barrier'][seed%8]
    const positions=[]
    for(const d of entries.slice(0,5))for(const k of [-3.45,3.45])for(const offset of [5.1,6.65])
      positions.push([d.x+offset*d.nx+k*d.nz,d.z+offset*d.nz-k*d.nx,atan2(d.nx,d.nz)])
    for(const [x,z,u,v,width] of street.lanes.slice(0,3)){
      const L=hypot(u-x,v-z),nx=(z-v)/L,nz=(u-x)/L
      for(const k of [.41,.69,.27])for(const dir of [1,-1])positions.push([x+(u-x)*k+dir*nx*(width/2+1.35),z+(v-z)*k+dir*nz*(width/2+1.35),atan2(nx,nz)])
    }
    for(const [type,kind] of [['props',shape],['items',drop]])if(!out[type].length){
      for(const [x,z,a] of positions){
        if(!add({id:'auto-'+type,kind,x:round(x),z:round(z),turn:round(a*180/PI),auto:true},type))break
      }
    }
    const roadChoices=street.lanes.map((lane,i)=>({lane,i})).filter(({lane:[x,z,u,v,w],i})=>
      laneFinish(pkg,i)==='road'&&w>=6.8&&hypot(u-x,v-z)>=33).sort((a,b)=>b.lane[4]-a.lane[4])
    const hasLand=out.vehicles.some(o=>!watercraft(o.kind))
    const shouldPark=street.version===3&&roadChoices.length&&!out.vehicles.some(o=>!watercraft(o.kind)&&vehicleSizes[o.kind][0]>=3)
    if((!hasLand||shouldPark)&&out.vehicles.length<playLimits.vehicles&&!pkg.objects.some(o=>o.mesh==='br/car@1')){
      const lanes=shouldPark?roadChoices.slice(0,6).map(a=>a.lane):street.lanes.slice(0,5)
      for(const [x,z,u,v,w] of lanes){
        const d=hypot(u-x,v-z)
        if(d<15)continue
        const turn=round(atan2(z-v,u-x)*180/PI),a=turn*PI/180
        const kind=shouldPark||w>6.8&&d>36?['compact','estate','ev','petrol','van','sport'][seed%6]:['scooter','bicycle','motorcycle'][seed%3]
        const side=w*.5-vehicleSizes[kind][1]*.5-.36
        for(const at of [.82,.2,.65])if(!add({id:'auto-vehicle',kind,turn,x:round(x+(u-x)*at+sin(a)*side),
          z:round(z+(v-z)*at+cos(a)*side),auto:true},'vehicles'))break
        if(out.vehicles.some(o=>o.id==='auto-vehicle'))break
      }
    }
  }
  // Reuse the full connected walk flood already performed by the contract.
  // Never run independent full-area path searches for each shoreline.
  if(automatic&&out.vehicles.length<playLimits.vehicles&&street.patches?.some(q=>q.surface==='water')&&
     !out.vehicles.some(q=>watercraft(q.kind))){
    const q=automaticBerth(pkg,site,out.vehicles,blocks,site.spawn,
      d=>inbounds(d.x,d.z,.45)&&!avoid.some(o=>hypot(d.x-o.x,d.z-o.z)<1.25),true)
    if(q){
      q.id='auto-'+q.id
      q.auto=true
      out.vehicles.push(q)
      targets.push({...q.access,id:q.id,door:true,probe:true,automatic:q})
    }else say('auto-berth',berthHint)
  }
  for(const route of out.routes)targets.push({id:'Activity '+(route.source||route.id),
    x:route.x,z:route.z,door:true,probe:true,automatic:route.auto?route:null})
  return {out,blocks,targets}
}
