import {openStudio,prepareBrowse,drawBrowse,studioLandings,landmarkPoint} from './creator/studio.js'
import {classic} from './creator/store.js'
import {southMap} from './malmo/cartography.js'
import {stops as southStops} from './malmo/places.js'
import {fitCity,outlineMap} from './playable.js'
import {stops,lonLat,inStockholm} from './stockholm/places.js'
import {getMap} from './stockholm/model.js'
import {paintStops} from './stockholm/cartography.js'
import {credit,station as stationCredit,junction as postCredit} from './blocks.js'
import {active as enabled,localCandidates,candidates,generate} from './generation.js'
import {cityExtracts,proposedPin} from './creator/chart.js'
import {regionalMatches,exactCoordinates} from './creator/reference.js'
import {precision,mDist} from './creator/site.js'
import {pinPlan} from './creator/kit.js'
import infill from './infill.gz'
import {share,shared,listShared,event,postal,track} from './community.js'
import capitals from './capitals.json' with {type:'json'}
import stockholm from './stockholm.gz'
import guide from './view-checklist.md'
import {designFor,readDistrict,makeDistrict} from './world-kits.js'
import {localZone,cityPlan,paintCity} from './world-atlas.js'
import {StreetRepair} from './street-repair.js'
import {streetSurfaceTextures} from './world.js'
import malmoAreas from './malmo-areas.gz'
import {zones,addMalmoAreas,districtAt,paintDistricts} from './districts.js'
import { handoff } from './handoff.js'
import { corridors,corridorAt,station as stationPlan,stationAt,stationPart,nextPaving,inventory, contains, mapContains, mapRings, reserved, pilot, builtAt, streets, unavailable } from './areas.js'
import { visit } from './playtest.js'
import {mapShortcut} from './input-context.js'
import packed from './atlas.gz'
import { addition, footprint, geographic } from './exterior.js'
import roads from './streets.gz'
import cities from './places.gz'
import { Viewport, maxLat, toScene } from './viewport.js'
import { renderAtlas, streetStatus } from './map-layers.js'

const el = (id) => document.getElementById(id)
const { min, max, abs, hypot } = Math
const clamp = (x, a, b) => max(a, min(b, x))
const searchKey = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function greenAreas(c,k){
  for(const area of zones)if(area.spawn||area.unit?.loaded||shared(area.id)||area.id==='post'&&streets.some(a=>a.loaded&&a.cityReach&&!a.world))
    for(const ring of area.rings)overlay(c,k,ring)
  for(const s of streets)if(s.loaded&&s.corners?.length)overlay(c,k,s.corners)
}
export function overlay(c, k, shape = footprint) {
  c.save()
  c.beginPath()
  for (const [x, z] of shape) c.lineTo(x, z)
  c.closePath()
  c.fillStyle = '#009e5575'
  c.strokeStyle = '#006139'
  c.fill()
  c.lineWidth = 2.5 / k
  c.stroke()
  c.restore()
}

async function unpack(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).json()
}
const station = geographic([18, 1])
export function planner(scene,spawnHere) {
  const canvas = el('plan'),
    picker = el('picker'),
    draft = el('draft'),
    search = el('searchMap')
  const inventoryState=inventory(),unit=handoff()
  const exterior=streets.find(a=>a.wholeBlock)
  const reach=streets.find(a=>a.cityReach)
  const pilotMode=corridors.length>0
  const districts=pilotMode&&reach&&!corridors.some(r=>r.catalog)
  const home=districts?geographic([-60,-57]):station
  let badges=[],selected=''
  const proposed={point:null,size:pinPlan.side}
  const landings=[
    ...southStops.map(s=>({...s,cityKey:'malmo'})),
    ...stops.map(s=>({...s,cityKey:'stockholm'})),
    {...zones[0],ll:geographic(zones[0].spawn),cityKey:'malmo',aliases:['Malmö Central','Centralstation']},
    // The bundled museum is installed after planner() registers callbacks.
    ...(exterior?.bundled||exterior?.loaded?[{id:'ebba',label:'Ebbas hus',ll:geographic(exterior.center),spawn:exterior.center,cityKey:'malmo'}]:[])
  ]
  studioLandings(landings,async (stop,near)=>{
    if(stop&&!landings.includes(stop))return false
    const location=stop?.spawn||near?.spots[0]||near?.goal
    if(!location)return false
    const result=await spawnHere(...location,near?.mapPick?{...near,stop}:stop?undefined:near)
    if(result!==true)return result
    if(stop)event('spawn',stop.id)
    track('spawn',{city:stop?.cityKey||near?.city||'malmo'})
    if(!picker.hidden)el('resume').click()
    return true
  })
  function mark(ll,frame=false){
    const point=ll.map(precision)
    if(frame){touring=null;cancel();edit();view.go(point,Math.max(.23,proposed.size*1.65/280))}
    proposed.point=point
    refresh()
  }
  function visiblePin(){
    if(!proposed.point)return
    const [x,y]=view.project(proposed.point)
    if(x>=0&&x<=view.w&&y>=0&&y<=view.h)return proposed
  }
  function expand(){
    return openStudio({viewport:view,pin:proposed,onReturn:()=>{
      if(picker.hidden)return
      view.size(innerWidth,innerHeight)
      const center=view.center
      if(touring&&hypot(center[0]-touring.center[0],center[1]-touring.center[1])>.09)touring=null
      refresh()
    }})
  }
  el('expandHere').onclick=()=>{
    const here=unit.area
    if(!here?.spawn||picker.hidden)return
    const target=landings.find(s=>s.id===here.id)
    mark(target?landmarkPoint(target):here.ll||geographic(here.spawn),true)
    expand()
  }
  const generateButton=el('generateAreas')
  const expandButton=el('expandMap'),plots=el('plots')
  expandButton.hidden=!districts
  plots.hidden=true
  let maps={},directory=capitals.filter(r=>r[0]==='SE0')
  const detail=el('builderCredit')
  let touring,stock,south
  const plans=new Map()
  function plan(row){
    if(!plans.has(row[0]))plans.set(row[0],cityPlan(row,stock,maps))
    return plans.get(row[0])
  }
  function option(target,label,action,style=''){
    const b=document.createElement('button')
    b.type='button';b.textContent=label;b.className=style;b.onclick=action;target.append(b)
    return b
  }
  // Show real atlas projects only. Creating a unit (and its kit) still happens
  // via the same openZone path as selecting a project on the map.
  function showPlots(){
    const list=el('plotList'),city=touring?.name||'Malmö'
    list.replaceChildren()
    const choices=[]
    for(const z of touring?.areas||zones){
      if(!enabled(z)||z.legacy||z.spawn||z.review||z.id==='post'||z.unit?.loaded||shared(z.id))continue
      const [x,y]=z.geo?view.project(z.ll):view.scene(z.pin)
      choices.push({z,distance:hypot(x-view.w/2,y-view.h/2)})
    }
    const labels=new Set()
    for(const {z} of choices.sort((a,b)=>a.distance-b.distance)){
      if(labels.has(z.label))continue
      labels.add(z.label)
      option(list,z.label,()=>{
        cancel()
        openZone(z)
        el('unitClose').focus({preventScroll:true})
      })
      if(labels.size===3)break
    }
    el('plotIntro').textContent=labels.size?'Pick a plot in '+city+' to get its Build Kit.':'No open plots in '+city+'. Try generating areas or choose another city.'
    plots.hidden=false
    expandButton.setAttribute('aria-expanded','true')
    refresh()
  }
  function closePlots(){
    plots.hidden=true
    expandButton.setAttribute('aria-expanded','false')
  }
  expandButton.onclick=()=>{
    if(!view||!stock||unit.area||picker.hidden)return
    cancel();message=''
    if(!classic)return expand()
    showPlots()
    el('closePlots').focus({preventScroll:true})
    plots.scrollTop=0
    event('expand')
  }
  el('closePlots').onclick=()=>{
    closePlots()
    expandButton.focus({preventScroll:true})
  }
  function tour(next){
    touring=next
    if(!next)return go(home)
    if(classic&&next.code==='SE0'&&!next.stockholmMap){
      getMap().then(({map})=>{
        next.stockholmMap=map
        if(touring===next&&!picker.hidden)refresh()
      }).catch(()=>{}) // The existing builder atlas is also usable on its own.
    }
    const span=maps[next.code]?770:next.stock?1550:540
    go(next.center,max(span/view.w,span/(view.h*.68)))
  }
  generateButton.onclick=()=>{
    if(!view||unit.area)return
    const picking=!plots.hidden
    const projects=touring?.areas||zones
    if(view.metres>2.5)view.go(view.center,1.15)
    const n=generate(projects,view)
    if(!n){
      let closest=null,best=Infinity
      for(const z of projects){
        if(z.legacy||enabled(z))continue
        const ll=z.geo?z.ll:geographic(z.pin)
        const [x,y]=view.project(ll)
        const score=Math.hypot(x-view.w/2,y-view.h/2)
        if(score<best){best=score;closest=ll}
      }
      if(closest)go(closest,Math.min(1,view.metres))
      message=closest?'Nearest available plot · Select Generate Areas again':'All mapped plots here are shown'
      refresh()
    }
    if(n)message='Added '+n+' buildable '+(n===1?'area':'areas')
    if(picking)showPlots()
    else refresh()
    clearTimeout(generateButton.timer)
    generateButton.timer=setTimeout(()=>{if(!picker.hidden){message='';refresh()}},2100)
  }
  if(districts){
    el('legend').classList.add('worldLegend')

  }
  if(pilotMode){
    const legend=el('legend')
    legend.firstElementChild.textContent=districts?'Play here':'Ready'
    legend.children[1].textContent=districts?'Build here':'Missing'
    const installed=document.createElement('span')
    installed.textContent=districts?'Preview':'Locked'
    installed.className='installed'
    if(!districts)legend.insertBefore(installed,el('source'))
  }
  const reachPin=[-133,-34]
  const shortcut=document.createElement('button')
  if(exterior){
    shortcut.id='snapperupsgatan'
    shortcut.onclick=()=>{cancel();choose(exterior.loaded?builtAt(exterior.center):exterior)}
    el('availability').after(shortcut)
  }
  const layers={scene,footprint,regions:[],places:[],samples:[]}
  let view,focus,ready,scheduled=false,gesture,down,lastTap,prior,message=''
  const points=new Map()
  const homeScale=()=>districts?max(375/innerWidth,365/innerHeight):190/min(innerWidth,innerHeight)
  const pin=()=>view.metres>(districts&&addition?28:2.4)
  function badge(c,x,y,text,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x-51,y-13,102,26,9);c.fill()
    c.font='bold 12px system-ui';c.fillStyle='white';c.textAlign='center';c.fillText(text,x,y+4)
  }
  function paint(c){
    if(touring){
      badges=paintCity(c,view,touring,selected,!plots.hidden,!classic)
      if(touring.code==='SE0')outlineMap(c,view,'stockholm')
      if(touring.code==='SE0')paintStops(c,view,badges,selected,layers.player)
      return
    }
    badges=[]
    const [mx,my]=view.scene(pilot.center)
    if(pin()){
      if(mx>=-60&&mx<view.w+60)badge(c,mx,my-23,'Malmö','#342c68')
      return
    }
    if(districts&&addition){
      if(classic)south?.atlas(c,view)
      outlineMap(c,view,'malmo')
      const places=[{...zones[0],until:24}]
      if(exterior?.loaded)places.push({id:'ebba',label:'Ebbas hus',spawn:exterior.center,until:24,malmo:true})
      for(const row of southStops)places.push({...row,malmo:true,
        until:row.id.endsWith('TORSO')||row.id==='MMA-TRIANGELN'?24:row.id.endsWith('MARKNAD')?1.22:4.7})
      badges=paintDistricts(c,view,reach,selected,layers.player,places,!plots.hidden)
    }else if(streets.length){
      c.save()
      c.lineWidth=1
      for(const reserve of reserved){
        c.beginPath()
        for(const line of reserve.rings){
          c.moveTo(...view.scene(line[0]))
          for(const p of line)c.lineTo(...view.scene(p))
          c.closePath()
        }
        c.fillStyle=reserve.reason.startsWith('Canal')?'#3377a81a':'#64758d38'
        c.fill('evenodd')
        c.strokeStyle='#596b8259'
        c.stroke()
      }
      // Single Centralplan selection. Only the currently exportable
      // surface gets a solid purple fill. Green always denotes actual play.
      c.beginPath()
      for(const pt of stationPlan.selectionXZ)c.lineTo(...view.scene(pt))
      c.closePath()
      c.fillStyle='#7651b72b'
      c.fill()
      c.setLineDash([6,4])
      c.strokeStyle='#55348b'
      c.lineWidth=stationPart(unit.area)?2.5:1.5
      c.stroke()
      c.setLineDash([])
      c.strokeStyle='#165e86'
      c.lineWidth=3
      c.beginPath()
      for(const pt of stationPlan.canal.sampleXZ)c.lineTo(...view.scene(pt))
      c.stroke()
      c.restore()
    }
    for(const area of [...inventoryState.list(),...streets.filter(a=>a.loaded&&!a.subset)]){
      if(area.wholeBlock&&zones.some(z=>z.id==='MMA-RUNDELEN'&&z.unit?.loaded))continue
      if(districts&&addition&&!area.wholeBlock&&area!==unit.area)continue
      if(districts&&addition&&area.cityReach)continue
      if(area.catalog||area.corridorLegacy||pilotMode&&area.id==='MMA-RING-177_-211')continue
      if(stationPart(area)&&!area.loaded&&area!==nextPaving()&&area!==unit.area)continue
      const live=area===pilot||area.contract||(!pilotMode&&area.frontageDraft)||area.shellScope||area.cityReach
      const [x,y]=view.scene(area.center)
      if(abs(x-view.w/2)>view.w/2+250/view.metres)continue
      c.save()
      c.beginPath()
      for(const ring of mapRings(area)){
        c.moveTo(...view.scene(ring[0]))
        for(const corner of ring.slice(1))c.lineTo(...view.scene(corner))
        c.closePath()
      }
      for(const hole of area.contract?.holesXZ||[]){
        c.moveTo(...view.scene(hole[0]))
        for(const p of hole)c.lineTo(...view.scene(p))
        c.closePath()
      }
      const partial=!districts&&area.loaded&&(area.bundled||pilotMode&&(area.contract||area.wholeBlock))
      c.fillStyle=partial?'#17729562':area.loaded?'#009e5575':!live?'#365e7635':area===unit.area?'#783ae197':'#8b55da59'
      if(!live)c.setLineDash([5,3])
      c.strokeStyle=partial?'#145475':area.loaded?'#006139':live?'#4d2993':'#365e76';c.lineWidth=area===unit.area?3:2;c.fill('evenodd');c.stroke()
      if(area.cityReach){
        c.save();c.clip('evenodd');c.fillStyle='#13345838';c.lineWidth=.85;c.strokeStyle='#22314599'
        for(const roof of area.roofs){
          c.beginPath()
          for(const p of roof)c.lineTo(...view.scene(p))
          c.closePath();c.fill();c.stroke()
        }
        c.restore()
      }
      if(view.metres<.7&&area===pilot)badge(c,x,y,'Börshuset · A','#42257d')
      c.restore()
    }
    // Unselected reaches have road-only hit targets. An overlapping
    // frontage is never a second selectable parcel.
    if(pilotMode&&(!districts||!addition)){
      c.save()
      const draw=(rings,color,outline,width)=>{
        c.beginPath()
        for(const ring of rings){
          c.moveTo(...view.scene(ring[0]))
          for(const p of ring.slice(1))c.lineTo(...view.scene(p))
          c.closePath()
        }
        c.fillStyle=color;c.fill('evenodd')
        c.lineWidth=width;c.strokeStyle=outline;c.stroke()
      }
      for(const r of corridors)if(!districts||!addition||r===unit.area)draw([r.corners],r.review?'#54637990':r.loaded?'#009e55ac':'#7b46d9c9',
        r.review?'#31465c':r.loaded?'#075839':'#451c85',1.6)
      const area=unit.area
      if(area?.features)for(const f of area.features){
        const color=area.review?'#485b7666':area.loaded?'#009e5566':f.locked?'#137ca795':'#8650d59e'
        draw(f.rings,color,area.review?'#33465a':area.loaded?'#08634a':f.locked?'#145475':'#502686',f.shared?3:1.3)
      }
      c.restore()
    }
    if(districts&&addition)return
    if(reach&&view.metres<1.35)badge(c,...view.scene(reachPin),reach.label,reach.loaded?'#08634a':'#48228a')
    if(view.metres<.85){
      if(addition)badge(c,mx,my,'Börshuset · A','#08634a')
      const cp=streets[0]
      if(cp){
        const [x,y]=view.scene([52,-57])
        badge(c,x,y,'Centralplan',nextPaving()?'#42257d':'#50445f')
      }
    }
  }
  async function prepare() {
    if(!classic&&districts)prepareBrowse().then(()=>{if(!picker.hidden)refresh()})
    if(districts&&classic)southMap().then(chart=>{south=chart;if(!picker.hidden)refresh()})
    const [[regions], places, samples, data, areas, abroad,extra] = await Promise.all([unpack(packed), unpack(cities), unpack(roads), districts&&unpack(stockholm),districts&&unpack(malmoAreas),cityExtracts(),unpack(infill)])
    if(areas)addMalmoAreas(areas)
    maps=abroad
    directory=[...directory,...Object.values(maps).map(c=>c.row)]
    if(!zones.some(z=>z.id.startsWith('M17-')))zones.push(...localCandidates(extra))
    stock=data
    for (const row of regions) {
      const xs = row[3].map((p) => p[0]),
        ys = row[3].map((p) => p[1])
      row.push([min(...xs), min(...ys), max(...xs), max(...ys)])
    }
    Object.assign(layers, { regions, places, samples })
    for (const { city, year, center } of samples) choice(el('examples'), city + ' · ' + year, center)
    if (!picker.hidden) refresh()
    if (search.open) suggest()
  }
  function render() {
    scheduled = false
    if (picker.hidden||canvas.parentElement!==picker) return
    const k = min(2, devicePixelRatio, 2048 / max(view.w, view.h))
    const w = Math.round(view.w * k),
      h = Math.round(view.h * k)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const c = canvas.getContext('2d')
    c.setTransform(w / view.w, 0, 0, h / view.h, 0, 0)
    if(!classic&&districts&&addition)drawBrowse(c,view,()=>{if(!picker.hidden&&canvas.parentElement===picker)refresh()},!points.size)
    else renderAtlas(c, view, districts&&addition?{...layers,footprint:[]}:layers)
    paint(c)
    if(!unit.area&&visiblePin())proposedPin(c,view,proposed.point,proposed.size)
  }
  function refresh(){
    const m=view.metres
    const current=visiblePin()
    const note=el('selectedPoint')
    note.hidden=!current||!!unit.area||!plots.hidden
    if(current)note.textContent=current.point[1].toFixed(7)+', '+current.point[0].toFixed(7)+' · '+current.size+' × '+current.size+' m'
    // Panning and exact-coordinate search can both leave a city without
    // going through the city buttons. Never label an arbitrary pin Malmö.
    const anywhere=!classic&&districts&&addition
    const malmo=anywhere?m<64&&mDist(view.center,home)<4800:!touring
    const north=anywhere?m<64&&mDist(view.center,stops[0].ll)<4800:touring?.code==='SE0'
    if(anywhere&&stock&&!unit.area){
      if(north&&touring?.code!=='SE0')touring=plan(capitals.find(([code])=>code==='SE0'))
      if(!north&&touring?.code==='SE0')touring=null
    }
    el('homeMap').setAttribute('aria-pressed',String(malmo))
    el('stockholmMap').setAttribute('aria-pressed',String(north))
    el('cityLimits').hidden=!districts||!!unit.area||!plots.hidden||!(malmo||north)
    if(!anywhere)el('source').textContent=m>24?'Overview':streetStatus(view.center,layers.samples)
    el('availability').textContent=message || (pin()?'Tap Malmö to explore its blocks.':
      addition?'Choose a colored area.':'Choose a colored area.')
    if(pilotMode&&!message&&!pin())el('availability').textContent='Tap a road to see both sides. Grey is reference only. Find lists the pilot streets.'
    if(districts){
      expandButton.disabled=!stock
      generateButton.hidden=!classic||!!unit.area
      generateButton.textContent='Generate Areas'
      generateButton.title=m>2.5?'Zoom in to generate areas':'Generate up to 40 nearby areas'
      el('availability').textContent=message
      el('plotStatus').textContent=message
      draft.classList.toggle('mapNote',!!message&&plots.hidden)
    }
    if(exterior){
      shortcut.hidden=districts||!!unit.area
      shortcut.textContent=(exterior.loaded?'Visit':'Build')+' · Snapperupsgatan · Ebbas hus'
      shortcut.classList.toggle('loaded',!!exterior.loaded)
    }
    const raw=m*75,step=10**Math.floor(Math.log10(raw))
    const scale=step*(raw/step>=5?5:raw/step>=2?2:1)
    el('ruler').textContent=scale>=1000?scale/1000+' km':+scale.toPrecision(2)+' m'
    el('ruler').style.width=scale/m+'px'
    if(!scheduled){scheduled=true;requestAnimationFrame(render)}
  }
  function cancel(){points.clear();gesture=down=lastTap=null}
  function edit(){
    closePlots()
    message='';selected=''
    if(unit.area)unit.close()
    prior=null
  }
  function go(point,scale=homeScale()){
    proposed.point=null;proposed.size=pinPlan.side;cancel();edit();view.go(point,scale);refresh()
  }
  function frameArea(area){
    const bounds=area.geo?area.geo.map(p=>view.project(p)):(area.features?area.features.flatMap(f=>f.rings.flat()):stationPart(area)?[...stationPlan.selectionXZ,...stationPlan.canal.sampleXZ]:mapRings(area).flat()).map(p=>view.scene(p))
    const xs=bounds.map(p=>p[0]),ys=bounds.map(p=>p[1])
    const l=min(...xs),r=max(...xs),t=min(...ys),b=max(...ys)
    const landscape=view.h<=500
    const width=landscape?view.w*.51:view.w
    const height=max(90,view.h-110-(landscape?40:el('draft').offsetHeight+50))
    const scale=max((r-l)/max(80,width-70),(b-t)/height,.14/view.metres)
    view.move(scale,[width/2,104+height/2],[(l+r)/2,(t+b)/2])
  }
  function openZone(z,point){
    if(z.malmo&&z.id==='ebba')return choose(builtAt(exterior.center))
    if(z.stock||z.malmo)return choose(z)
    if(z.id==='post')return choose(reach.loaded?builtAt(reach.center):reach,z)
    if(z.id==='core'){
      const hit=point&&builtAt(point)
      const spawn=hit&&!hit.surfaceTest?hit.spawn:z.spawn
      return choose({label:hit?.label||'Malmö C',spawn},z)
    }
    if(shared(z.id)&&!z.unit?.loaded)return choose({label:z.label,id:z.id,remote:true,ll:z.ll||localZone(z).ll,spawn:z.pin||[0,0]},z)
    if(!classic&&districts&&!z.unit?.loaded&&!location.hash?.startsWith('#return/')){
      const ll=point?geographic(point):z.ll||geographic(z.pin)
      return mark(ll,!point)
    }
    const u=unitFor(z)
    return choose(u.loaded?{...u,spawn:u.center}:u,z)
  }
  function unitFor(z){
    if(!z.unit){
      const spec=z.geo?{...z,cityIndex:directory.findIndex(([code])=>z.id.startsWith('W-'+code+'-'))}:localZone(z)
      const u={id:z.id,city:spec.city,world:true,cityReach:true,label:z.label,ll:spec.ll,
        ...designFor(spec,guide.trim()),geo:z.geo,center:[0,0],corners:[],lines:[],
        async loadReach(bytes){
          const pkg=await readDistrict(spec,bytes)
          const index=streets.filter(a=>a.world&&a.loaded).length
          if(index>=8)throw new StreetRepair('Eight local areas are open. Reload to clear them.')
          const {scene,barriers,center,corners,viewYaw,attached}=makeDistrict(pkg,index,streetSurfaceTextures,spec)
          Object.assign(u,{center,corners,viewYaw,attached})
          return {scene,barriers}
        }}
      z.unit=u
      streets.push(u)
    }
    return z.unit
  }
  function choose(area,zone){
    if(!area)return
    if(!classic&&districts&&!area.spawn&&!location.hash?.startsWith('#return/')){
      return mark(area.ll||zone?.ll||view.center,true)
    }
    closePlots()
    if(pilotMode&&area.frontageDraft){
      area=corridorAt(area.center)||{...area,review:true,summary:'This mapped lot needs a verified street and both frontages before it can be built.'}
    }
    prior=[view.center,view.metres]
    if(districts&&addition&&!zone&&area.cityReach)zone=zones.find(z=>z.id===area.id)||zones[1]
    selected=area.stock||area.malmo?area.id:zone?.id||''
    unit.select(area)
    el('expandHere').hidden=classic||!area.spawn
    const destination=area.stock||area.malmo?area.id:zone?.id==='post'?postal:zone?.id||(area.wholeBlock?'ebba':area.cityReach?area.id||postal:'core')
    const invite=el('invite')
    invite.hidden=!area.spawn||!area.stock&&!area.malmo&&!shared(destination)&&!['core','ebba'].includes(destination)
    invite.onclick=()=>share(destination,invite)
    const owner=shared(destination)
    detail.hidden=!area.spawn
    if(area.spawn){
      const builtIn=area.stock||area.malmo||destination==='core'||destination==='ebba'||destination===postal&&!owner?.handle
      const name=owner?.handle?'@'+owner.handle:area.by?'@'+area.by:
        destination==='core'?credit(stationCredit):destination===postal&&owner?credit(postCredit):
        destination==='ebba'||area.stock||area.malmo?'Base Reality':'you in this tab'
      const status=owner?.status==='unverified'?'Unverified':owner?'Verified':builtIn?'Built in':'Local preview'
      el('areaType').textContent=(area.stock?'Stockholm':'Playable area')+' · '+status
      detail.textContent='Built by '+name
    }else if(zone&&!area.review){
      el('areaType').textContent='Buildable area · '+(area.city||'Malmö')
    }
    if(zone)frameArea(zone.geo?zone:{features:zone.rings.map(r=>({rings:[r]}))})
    else if(!area.spawn||area.catalog)frameArea(area)
    else if(area.wholeBlock)frameArea(exterior)
    refresh()
  }
  el('unitClose').onclick=()=>{
    if(prior)view.go(...prior)
    edit();cancel();refresh()
  }
  el('spawn').onclick=async()=>{
    const current=unit.area
    if(!current?.spawn)return
    if(current.remote){location.href='/?area='+encodeURIComponent(current.id);return}
    const result=spawnHere(...current.spawn)
    let landed=result
    if(result?.then){
      const button=el('spawn'),text=button.textContent
      button.disabled=true
      button.textContent=current.stock?'Opening Stockholm…':'Opening Malmö…'
      picker.setAttribute('aria-busy','true')
      try{landed=await result}finally{
        button.disabled=false;button.textContent=text;picker.removeAttribute('aria-busy')
      }
    }
    if(!landed){
      el('unitClose').click();message='Landing busy. Try again from the street.';refresh()
    }else {event('spawn',current.id||'core');el('resume').click()}
  }
  function selectAt(p){
    if(touring){
      const zone=badges.find(b=>abs(p[0]-b.x)<=b.w/2&&abs(p[1]-b.y)<18)?.z||
        touring.areas.find(z=>(classic||z.unit?.loaded||shared(z.id))&&enabled(z)&&contains(z.geo,view.at(p)))
      if(zone)return openZone(zone,toScene(view.at(p)))
      if(!classic)return mark(view.at(p))
      message=gapHint();return refresh()
    }
    const pos=toScene(view.at(p))
    if(pin()){
      const [x,y]=view.scene(pilot.center)
      if(abs(p[0]-x)<55&&abs(p[1]-y+23)<24)return go(home)
      if(!classic&&districts)return mark(view.at(p))
    }else{
      if(districts&&addition){
        const tag=badges.find(b=>abs(p[0]-b.x)<=b.w/2&&abs(p[1]-b.y)<20)
        if(tag)return openZone(tag.z)
        const zone=districtAt(pos)
        if(zone?.id==='MMA-RUNDELEN'&&builtAt(pos)?.wholeBlock&&!zone.unit?.loaded)return choose(builtAt(pos))
        if(zone)return openZone(zone,pos)
        const built=builtAt(pos)
        if(built)return choose(built)
        return selectGeography(pos)
      }
      if(view.metres<.85){
        if(addition){
          const [x,y]=view.scene(pilot.center)
          if(abs(x-p[0])<=51&&abs(y-p[1])<=13)return choose(builtAt([-46,54]))
        }
        if(streets.length){
          const [x,y]=view.scene([52,-57])
          if(abs(x-p[0])<=51&&abs(y-p[1])<=13)return choose(builtAt(pos)||nextPaving()||builtAt(streets[0].center))
        }
      }
      const road=corridorAt(pos)
      if(road)return choose(road)
      const built=builtAt(pos)
      if(built)return choose(built)
      if(reach&&view.metres<1.35){
        const [x,y]=view.scene(reachPin)
        if(abs(x-p[0])<=51&&abs(y-p[1])<=13)return choose(reach.loaded?builtAt(reach.center):reach)
      }
    }
    selectGeography(pos)
  }
  function gapHint(){
    if(view.metres>2.5)return 'Zoom in to generate areas'
    if(candidates(touring?.areas||zones,view).length)return 'Use Expand the map to generate areas here'
    return 'No more mapped plots here. Try a nearby street.'
  }
  function selectGeography(pos){
    if(districts&&addition){
      const zone=districtAt(pos)
      if(zone)return openZone(zone,pos)
      if(!classic)return mark(geographic(pos))
      message=gapHint()
      refresh();return
    }
    const road=corridorAt(pos)
    if(road)return choose(road)
    if(stationAt(pos)){
      const profile=nextPaving()
      if(profile)return choose(profile)
      message='Both paving previews are loaded. Station roofs and water are references only.'
      refresh()
      return
    }
    const candidate=inventoryState.list().find(area=>mapContains(area,pos))
    if(candidate&&districts&&addition&&candidate.contract){
      message='This is a street edge. Choose a larger area with a walkable landmark.'
      refresh();return
    }
    if(candidate)return choose(candidate)
    const exact=inventoryState.propose(pos).find(area=>mapContains(area,pos))
    if(exact)return choose(exact)
    message=unavailable(...pos)||'Map detail is insufficient to bound a block here.'
    refresh()
  }
  const coords=e=>[e.clientX,e.clientY]
  function measure(){
    const [[x,y],[u,v]]=points.values()
    return {mid:[(x+u)/2,(y+v)/2],gap:max(2,hypot(x-u,y-v))}
  }
  canvas.onpointerdown=e=>{
    if(points.size>=2||e.button||draft.inert)return
    canvas.setPointerCapture(e.pointerId)
    const start=coords(e)
    points.set(e.pointerId,start)
    if(points.size===2){
      gesture=measure();down=lastTap=null
    }else down={start,last:start,time:performance.now()}
  }
  canvas.onpointermove=e=>{
    if(!points.has(e.pointerId))return
    const p=coords(e)
    points.set(e.pointerId,p)
    if(gesture){
      const next=measure()
      if(!unit.returned)edit()
      view.move(gesture.gap/next.gap,next.mid,gesture.mid)
      gesture=next
    }else if(down){
      if(!down.drag&&hypot(p[0]-down.start[0],p[1]-down.start[1])<7)return
      down.drag=true;lastTap=null
      if(!unit.returned)edit()
      view.move(1,p,down.last);down.last=p
    }
    refresh()
  }
  canvas.onpointerup=e=>{
    if(!points.has(e.pointerId))return
    canvas.onpointermove(e)
    const p=coords(e),now=performance.now()
    points.delete(e.pointerId)
    if(down&&!down.drag&&now-down.time<650&&!unit.returned){
      if(lastTap&&now-lastTap.time<340&&hypot(p[0]-lastTap.x,p[1]-lastTap.y)<25){
        if(prior)view.go(...prior)
        edit();view.move(.5,p);lastTap=null;refresh()
      }else{
        edit();selectAt(p)
        lastTap={x:p[0],y:p[1],time:now}
      }
    }
    gesture=down=null
    if(!points.size&&!classic&&districts&&addition)refresh()
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(points.has(e.pointerId)){cancel();if(!classic&&districts&&addition)refresh()}
  }
  function zoom(scale,p=view.mid){
    if(points.size)return
    if(!unit.returned)edit()
    view.move(scale,p);refresh()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.h:1),-360,360)*.004),coords(e))
  }
  el('plus').onclick=()=>zoom(.5)
  el('minus').onclick=()=>zoom(2)
  el('homeMap').onclick=()=>tour(null)
  el('cityLimits').onclick=()=>{
    if(!view||picker.hidden||unit.area||!plots.hidden)return
    cancel();edit()
    fitCity(view,touring?.code==='SE0'?'stockholm':'malmo')
    refresh()
  }
  const stockholmButton=el('stockholmMap')
  stockholmButton.hidden=!districts
  function stockholmView(point,select=false){
    ready??=prepare()
    ready.then(()=>{
      if(picker.hidden||!stock)return
      tour(plan(capitals.find(([code])=>code==='SE0')))
      go(point,Math.max(470/view.w,540/view.h))
      if(select)choose(stops[0])
    })
  }
  stockholmButton.onclick=()=>stockholmView(stops[0].ll,true)
  el('worldMap').onclick=()=>go([0,0],Infinity)
  el('resume').onclick=()=>{
    cancel();edit();picker.hidden=true
    el('globe').setAttribute('aria-expanded','false')
    focus?.focus({preventScroll:true})
  }
  window.addEventListener('keydown',e=>{
    if(el('creatorMap').open||el('buildPanel').open||picker.hidden||search.open||draft.inert||picker.getAttribute('aria-busy')==='true')return
    if(e.key==='Escape')el(unit.area?'unitClose':!plots.hidden?'closePlots':'resume').click()
    else if(mapShortcut(e)&&!unit.area){e.preventDefault();el('resume').click()}
  })
  window.addEventListener('resize',()=>{
    if(picker.hidden||canvas.parentElement!==picker)return
    cancel();view.size(innerWidth,innerHeight)
    if(unit.area&&!unit.area.spawn&&!unit.returned){
      const z=zones.find(z=>z.id===selected)
      frameArea(z?{features:z.rings.map(r=>({rings:[r]}))}:unit.area)
    }
    refresh()
  })
  const query = el('query')
  function choice(target, label, point) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.onclick = () => {
      search.close()
      go(point)
    }
    target.append(button)
  }
  function suggest() {
    el('findError').textContent = ''
    const term = searchKey(query.value).replace('ulaanbaatar','ulan bator'),
      target = el('suggestions')
    target.replaceChildren()
    if(districts&&addition){
      if(!classic){
        const ll=exactCoordinates(term)
        const choices=ll?[{label:'Coordinates · '+term,ll}]:regionalMatches(term)
        for(const row of choices)option(target,row.label,()=>{search.close();mark(row.ll,true)})
        if(ll)return
      }
      const matches=str=>searchKey(str).includes(term)
      const title=text=>{const h=document.createElement('strong');h.textContent=text;target.append(h)}
      const spawn=(name,act)=>{
        if(!matches(name))return
        if(!target.children.length)title('Playable areas')
        const btn=option(target,'Spawn · '+name,()=>{search.close();tour(null);act();el('spawn').click()},'available')
        if(name.includes('Ebbas'))btn.id='spawnEbbas'
      }
      spawn('Malmö C · Börshuset',()=>openZone(zones[0]))
      for(const row of term||touring?.code==='SE0'?stops:[stops[0]])spawn('Stockholm · '+row.label,()=>choose(row))
      if(exterior?.loaded)spawn('Malmö · Ebbas hus · Snapperupsgatan',()=>choose(builtAt(exterior.center)))
      for(const row of southStops)spawn('Malmö · '+row.label,()=>choose({...row,malmo:true}))
      if(reach.loaded)spawn('Malmö · Neptunigatan',()=>openZone(zones[1]))
      for(const p of listShared())if(!streets.some(u=>u.id===p.id&&u.loaded))spawn(p.label+(p.status==='verified'?' · Verified':' · Community'),()=>{location.href='/?area='+encodeURIComponent(p.id)})
      for(const u of streets)if(u.world&&u.loaded)spawn(u.city+' · '+u.label,()=>choose({...u,spawn:u.center},{id:u.id,geo:u.geo,rings:zones.find(z=>z.id===u.id)?.rings}))
      const rows=directory.filter(([code,city,country])=>matches(city+' '+country)||code==='SE0'&&stock?.areas.some(([name])=>matches(name)))
      rows.sort((a,b)=>Number(b[0]==='SE0')-Number(a[0]==='SE0')||Number(searchKey(b[1]).startsWith(term))-Number(searchKey(a[1]).startsWith(term)))
      const malmo=matches('Malmö Sweden Centralplan')||zones.some(z=>matches(z.label+' '+z.anchor))
      if(rows.length||malmo)title('Browse cities')
      if(malmo)option(target,'Malmö · Sweden',()=>{search.close();tour(null)})
      if(term&&malmo)for(const z of zones.slice(1).filter(z=>(classic||z.unit?.loaded||z.id==='post'||shared(z.id))&&enabled(z)&&(matches(z.label)||matches(z.anchor))).slice(0,36)){
        option(target,'Malmö · '+z.label,()=>{search.close();tour(null);openZone(z)})
      }
      if(term&&stock)for(const z of plan(capitals.find(([code])=>code==='SE0')).areas)if((classic||z.unit?.loaded||shared(z.id)||z.spawn)&&enabled(z)&&matches(z.label)){
        option(target,'Stockholm · '+z.label,()=>{search.close();tour(plans.get('SE0'));openZone(z)})
      }
      for(const row of rows){
        if(row[0]==='SE0'&&!stock)continue
        option(target,row[1]+' · '+row[2],()=>{
          search.close()
          if(classic||row[0]==='SE0'||listShared().some(u=>u.id.startsWith('W-'+row[0]+'-')))return tour(plan(row))
          touring=null;go(row.slice(3,5),max(700/view.w,700/view.h))
        })
      }
      if(term.length>=3&&!classic){
        const seen=new Set(rows.map(row=>searchKey(row[1])))
        let count=0
        for(const [name,x,y,,country] of layers.places){
          if(seen.has(searchKey(name))||!searchKey(name).startsWith(term))continue
          option(target,name+' · '+country,()=>{search.close();touring=null;go([x,y],max(700/view.w,700/view.h))})
          if(++count===6)break
        }
      }
      if(!target.children.length)el('findError').textContent='Try a city, latitude and longitude, or position a pin on the map.'
      target.scrollTop=0
      return
    }
    if(exterior&&['snapperupsgatan','ebbas hus'].some(s=>s.startsWith(term))){
      const button=document.createElement('button')
      button.type='button'
      button.textContent='Snapperupsgatan 10 · Ebbas hus'
      button.onclick=()=>{search.close();shortcut.click()}
      target.append(button)
    }
    for(const r of corridors)if(searchKey(r.label).startsWith(term)){
      const button=document.createElement('button')
      button.type='button'
      button.textContent=r.label+(r.review?' · Reference':' · Fixture')
      button.onclick=()=>{search.close();go(geographic(r.center),r.review ? .55 : .24)}
      target.append(button)
    }
    if(districts&&addition)for(const z of zones.slice(0,2)){
      if(![z.label,z.anchor,'Centralplan'].slice(0,z.spawn?3:2).some(n=>searchKey(n).startsWith(term)))continue
      const btn=document.createElement('button')
      btn.textContent=z.label+' · '+z.anchor
      btn.onclick=()=>{search.close();go(home);openZone(z)}
      target.append(btn)
    }
    if (!term) return
    if (searchKey('Malmö').startsWith(term)) choice(target, 'Malmö · Central', station)
    for (const s of layers.samples)
      if (searchKey(s.city).startsWith(term)) choice(target, s.city + ' · ' + s.year + ' streets', s.center)
    for (const [name, x, y, , country] of layers.places) {
      if (abs(y) <= maxLat && searchKey(name).startsWith(term)) choice(target, name + ' · ' + country, [x, y])
      if (target.childElementCount >= 6) break
    }
  }
  query.oninput = suggest
  el('findMap').onclick = () => {
    closePlots()
    query.value = ''
    suggest()
    search.showModal()
    search.scrollTop=0
    if(!districts)query.focus()
  }
  el('findForm').onsubmit = (e) => {
    e.preventDefault()
    if(el('suggestions').querySelector('button'))return el('suggestions').querySelector('button').click()
    el('findError').textContent='Choose a listed place.'
  }
  window.addEventListener('quaychange',()=>{
    if(picker.hidden)return
    cancel();edit();refresh()
  })
  const showMap=(x,z,fromGlobe=false,edge=false,atPlayer=false)=>{
    visit.add('atlas_opened')
    touring=null
    proposed.point=null;proposed.size=pinPlan.side
    layers.player=[x,z]
    focus=el(edge?'edgeBuild':fromGlobe?'globe':'here')
    picker.hidden=false
    el('globe').setAttribute('aria-expanded','true')
    el('resume').focus({preventScroll:true})
    const fixture=fromGlobe&&streets.find(area=>area.shellScope&&!area.wholeBlock)
    view=new Viewport(innerWidth,innerHeight,fixture?geographic(fixture.center):fromGlobe&&hypot(x+60,z+57)<125?home:geographic([x,z]),fixture ? .12 : homeScale())
    const match=location.hash.match(/^#return\/([A-Za-z0-9_-]+)\/(chatgpt|claude)$/)
    const remote=streets.find(a=>a.world&&a.loaded&&contains(a.corners,[x,z]))
    if(edge?.zone){
      ready??=prepare()
      ready.then(()=>{if(!picker.hidden){tour(null);openZone(edge.zone,[x,z])}})
    }else if(match&&districts&&(match[1].startsWith('W-')||/^M(14|17)-/.test(match[1])||zones.slice(2).some(z=>z.id===match[1]))){
      ready??=prepare()
      ready.then(()=>{
        if(picker.hidden||location.hash!==match[0])return
        const row=[...directory,...capitals].find(([code])=>match[1].startsWith('W-'+code+'-'))
        tour(row?plan(row):null)
        const z=(touring?.areas||zones).find(a=>a.id===match[1])
        if(z){
          openZone(z)
          if(!unit.area.spawn&&!z.unit?.loaded){detail.hidden=true;unit.backToGame(match[2])}
        }
      })
    }else if(match){
      // Old upload links can only revisit the installed street.
      const published=streets.find(s=>s.id===match[1]&&s.bundled&&s.loaded)
      if(published){
        history.replaceState(null,'',location.pathname+location.search)
        choose(builtAt(published.center))
      }
      const unitAtReturn=inventoryState.restore(match[1])
      if(unitAtReturn){
        choose(unitAtReturn)
        if(!unit.area.review)unit.backToGame(match[2])
        else history.replaceState(null,'',location.pathname+location.search)
      }
    }else if(districts&&inStockholm(x,z)){
      stockholmView(lonLat(x,z))
    }else if(remote){
      const owner=[...plans.values()].find(c=>c.areas.some(z=>z.unit===remote))
      tour(owner)
    }else if(districts&&addition&&atPlayer){
      tour(null)
    }else if(edge&&districts&&addition&&edge.contract&&!stationPart(edge)){
      const zone=districtAt(edge.center)
      if(zone)openZone(zone)
      else selectGeography(edge.center)
    }else if(edge)choose(edge===true?pilot:stationPart(edge)?nextPaving():edge)
    else if(atPlayer)selectGeography([x,z])
    ready??=prepare()
    refresh()
  }

  function byId(id){
    const row=[...directory,...capitals].find(([code])=>id.startsWith('W-'+code+'-'))
    return (row?plan(row).areas:zones).find(z=>z.id===id)
  }
  showMap.resolve=async id=>{
    ready??=prepare()
    await ready
    const zone=byId(id)
    if(!zone||zone.id==='core')return null
    return zone.id==='post'?reach:unitFor(zone)
  }
  // Resolve only the closest available packages. Building every ZIP just
  // to calculate distances would make Atlas scale with all submissions.
  showMap.resolve.neighbors=(unit,places)=>{
    const anchor=unit?.ll||station
    const city=unit?.city||'Malmö'
    return places.flatMap(p=>{
      if(p.status==='removed'||p.id===unit?.id||p.id==='core'||p.id===reach?.id)return []
      const z=byId(p.id)
      if(!z||z.unit?.loaded||(z.city||'Malmö')!==city)return []
      const ll=z.ll||geographic(z.pin)
      const d=Math.hypot((ll[0]-anchor[0])*(z.mx||63000),(ll[1]-anchor[1])*111320)
      return d<275?[{id:p.id,d}]:[]
    }).sort((a,b)=>a.d-b.d)
  }
  if(districts)ready??=prepare()
  return showMap
}
